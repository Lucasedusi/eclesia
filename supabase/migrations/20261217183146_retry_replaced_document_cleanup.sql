-- Commit the cleanup reference in the same transaction as the file change.
-- Reuse the existing service-only leases. Repeating a successful remove is safe.
begin;
set local lock_timeout = '3s';

alter table private.administrative_document_cleanup_queue
  drop constraint administrative_document_cleanup_bucket_check,
  add constraint administrative_document_cleanup_bucket_check check (
    storage_bucket = 'administrative-documents'
    or (storage_bucket = 'member-documents' and cleanup_kind = 'REPLACEMENT')
    or (storage_bucket = 'congregation-documents' and cleanup_kind = 'UPLOAD')
    or (storage_bucket = 'event-documents' and cleanup_kind = 'REPLACEMENT')
  ) not valid;
alter table private.administrative_document_cleanup_queue
  validate constraint administrative_document_cleanup_bucket_check;

-- AFTER triggers observe writes already authorized by each table's RLS.
-- Only an old row can nominate a path, never an RPC argument.
create function private.queue_retired_document_file()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  retired text;
  kind text := 'REPLACEMENT';
  pending text;
  prefix text;
begin
  if tg_table_schema <> 'public' then
    raise exception 'INVALID_DOCUMENT_SOURCE';
  end if;
  if tg_table_name = 'administrative_documents' then
    pending := new.pending_storage_path;
  end if;

  -- A delayed confirmation must never reattach a path already being retired.
  if new.deleted_at is null and exists (
    select 1 from private.administrative_document_cleanup_queue q
    where q.cleanup_kind in ('REPLACEMENT', 'UPLOAD')
      and q.storage_bucket = new.storage_bucket
      and q.storage_path in (new.storage_path, pending)
  ) then
    raise exception 'DOCUMENT_FILE_RETIRED';
  end if;
  if tg_op = 'INSERT' or old.deleted_at is not null then return new; end if;

  if tg_table_name = 'member_documents' then
    if new.storage_path is distinct from old.storage_path and old.storage_bucket = 'member-documents' then
      retired := old.storage_path;
      prefix := old.church_id::text || '/' || old.member_id::text || '/';
    end if;
  elsif tg_table_name = 'administrative_documents' then
    if old.upload_status = 'PENDING' and new.deleted_at is not null then
      retired := old.storage_path;
      kind := 'UPLOAD';
    elsif new.storage_path is distinct from old.storage_path then
      retired := old.storage_path;
    elsif old.pending_storage_path is not null and pending is null
      and old.pending_storage_path <> new.storage_path then
      retired := old.pending_storage_path;
    end if;
    if retired is not null and (old.storage_bucket <> 'administrative-documents'
        or pg_catalog.split_part(retired, '/', 3) <> old.folder_id::text
        or pg_catalog.split_part(retired, '/', 4) <> old.id::text) then
      raise exception 'INVALID_DOCUMENT_PATH';
    end if;
    prefix := old.church_id::text || '/';
  elsif tg_table_name = 'congregation_documents' then
    if old.upload_status = 'PENDING' and new.deleted_at is not null and old.storage_bucket = 'congregation-documents' then
      kind := 'UPLOAD';
      retired := old.storage_path;
      prefix := old.church_id::text || '/' || old.congregation_id::text || '/' || old.id::text || '/';
    end if;
  elsif tg_table_name = 'event_documents' then
    if old.document_type = 'CARAVAN_PARTICIPANT_LIST' and old.upload_status = 'ACTIVE'
       and new.deleted_at is not null and old.storage_bucket = 'event-documents'
       and exists (
         select 1 from public.event_documents d where d.church_id = old.church_id
           and d.event_id = old.event_id and d.event_group_id = old.event_group_id
           and d.document_type = old.document_type and d.id <> old.id and d.upload_status = 'ACTIVE'
           and d.deleted_at is null and d.storage_path <> old.storage_path
       ) then
      prefix := old.church_id::text || '/events/' || old.event_id::text || '/caravans/'
        || old.event_group_id::text || '/participant-list/' || old.id::text || '/';
      -- Public imports have a separate path and lifecycle.
      if pg_catalog.starts_with(old.storage_path, prefix) then retired := old.storage_path; end if;
    end if;
  end if;
  if retired is null then return new; end if;
  if ((select auth.uid()) is null and not private.is_service_request())
     or new.church_id is distinct from old.church_id or new.id is distinct from old.id
     or prefix is null or not pg_catalog.starts_with(retired, prefix)
     or retired ~ '(^|/)[.]{1,2}(/|$)' then
    raise exception 'INVALID_DOCUMENT_PATH';
  end if;
  insert into private.administrative_document_cleanup_queue
    (document_id, cleanup_kind, storage_bucket, storage_path)
  values (old.id, kind, old.storage_bucket, retired)
  on conflict on constraint administrative_document_cleanup_unique do nothing;
  return new;
end;
$$;

revoke all on function private.queue_retired_document_file() from public, anon, authenticated, service_role;

create trigger queue_retired_member_document
after insert or update of storage_path, deleted_at on public.member_documents
for each row execute function private.queue_retired_document_file();
create trigger queue_retired_administrative_document
after insert or update of storage_path, pending_storage_path, deleted_at on public.administrative_documents
for each row execute function private.queue_retired_document_file();
create trigger queue_cancelled_congregation_document
after insert or update of deleted_at on public.congregation_documents
for each row execute function private.queue_retired_document_file();
create trigger queue_retired_caravan_list
after insert or update of storage_path, deleted_at on public.event_documents
for each row execute function private.queue_retired_document_file();

commit;
