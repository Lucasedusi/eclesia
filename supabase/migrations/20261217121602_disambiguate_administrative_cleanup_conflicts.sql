-- Keep the original RPC signature and keys. storage_path is also an OUT
-- parameter, so a column list in ON CONFLICT is ambiguous in PL/pgSQL.
begin;

create or replace function public.claim_stale_administrative_document_cleanups(
  p_cutoff timestamptz,
  p_limit integer default 250
)
returns table (
  queue_id uuid,
  storage_bucket text,
  storage_path text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_document record;
  v_limit integer := least(greatest(coalesce(p_limit, 250), 1), 500);
  v_previous_subject text := current_setting('request.jwt.claim.sub', true);
begin
  if not (select private.is_service_request()) then
    raise exception 'CLEANUP_ACCESS_DENIED' using errcode = '42501';
  end if;
  if p_cutoff is null or p_cutoff >= now() then
    raise exception 'INVALID_CLEANUP_CUTOFF' using errcode = '22023';
  end if;

  -- Release abandoned leases. Repeating a Storage remove is safe and lets a
  -- later invocation finish an attempt whose HTTP process was interrupted.
  update private.administrative_document_cleanup_queue
  set status = 'PENDING', locked_at = null, updated_at = now()
  where status = 'PROCESSING'
    and locked_at < now() - interval '15 minutes';

  -- Persist the path before removing its metadata reference. The existing
  -- mutation trigger still runs with the original uploader as audit actor.
  for v_document in
    select document.id, document.church_id, document.uploaded_by as actor_id,
      document.storage_bucket, document.storage_path
    from public.administrative_documents document
    where document.upload_status = 'PENDING'
      and document.deleted_at is null
      and document.uploaded_at < p_cutoff
    order by document.uploaded_at, document.id
    limit v_limit
    for update skip locked
  loop
    insert into private.administrative_document_cleanup_queue (
      document_id, cleanup_kind, storage_bucket, storage_path
    ) values (
      v_document.id, 'UPLOAD', v_document.storage_bucket, v_document.storage_path
    ) on conflict on constraint administrative_document_cleanup_unique do nothing;

    perform pg_catalog.set_config(
      'request.jwt.claim.sub', v_document.actor_id::text, true
    );
    update public.administrative_documents
    set deleted_at = now(), deleted_by = v_document.actor_id,
      updated_by = v_document.actor_id
    where id = v_document.id
      and church_id = v_document.church_id
      and administrative_documents.storage_path = v_document.storage_path
      and upload_status = 'PENDING'
      and deleted_at is null
      and uploaded_at < p_cutoff;
  end loop;

  for v_document in
    select document.id, document.church_id,
      coalesce(document.pending_by, document.uploaded_by) as actor_id,
      document.storage_bucket,
      document.pending_storage_path as storage_path
    from public.administrative_documents document
    where document.upload_status = 'ACTIVE'
      and document.pending_storage_path is not null
      and document.pending_storage_path <> document.storage_path
      and document.deleted_at is null
      and document.pending_started_at < p_cutoff
    order by document.pending_started_at, document.id
    limit v_limit
    for update skip locked
  loop
    insert into private.administrative_document_cleanup_queue (
      document_id, cleanup_kind, storage_bucket, storage_path
    ) values (
      v_document.id, 'REPLACEMENT', v_document.storage_bucket, v_document.storage_path
    ) on conflict on constraint administrative_document_cleanup_unique do nothing;

    perform pg_catalog.set_config(
      'request.jwt.claim.sub', v_document.actor_id::text, true
    );
    update public.administrative_documents
    set pending_storage_path = null,
      pending_original_file_name = null,
      pending_mime_type = null,
      pending_file_extension = null,
      pending_file_size = null,
      pending_started_at = null,
      pending_by = null,
      updated_by = v_document.actor_id
    where id = v_document.id
      and church_id = v_document.church_id
      and upload_status = 'ACTIVE'
      and deleted_at is null
      and pending_storage_path = v_document.storage_path
      and pending_started_at < p_cutoff;
  end loop;

  perform pg_catalog.set_config(
    'request.jwt.claim.sub', coalesce(v_previous_subject, ''), true
  );

  return query
  with candidates as (
    select queue.id
    from private.administrative_document_cleanup_queue queue
    where queue.status = 'PENDING'
    order by queue.created_at, queue.id
    limit v_limit
    for update skip locked
  ), claimed as (
    update private.administrative_document_cleanup_queue queue
    set status = 'PROCESSING', locked_at = now(), updated_at = now()
    from candidates
    where queue.id = candidates.id
    returning queue.id, queue.storage_bucket, queue.storage_path
  )
  select claimed.id, claimed.storage_bucket, claimed.storage_path
  from claimed;
end;
$$;

revoke all on function public.claim_stale_administrative_document_cleanups(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.claim_stale_administrative_document_cleanups(timestamptz, integer)
  to service_role;

commit;
