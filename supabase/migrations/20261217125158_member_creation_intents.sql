begin;

-- Only the receipt is retained. The form and personal fields stay out of this table.
create table private.member_creation_receipts (
  church_id uuid not null,
  access_id uuid not null,
  request_id uuid not null,
  member_id uuid not null,
  payload_hash bytea not null,
  created_at timestamptz not null default now(),
  primary key (church_id, access_id, request_id),
  unique (church_id, member_id),
  foreign key (church_id, access_id) references public.user_church_access(church_id, id),
  foreign key (church_id, member_id) references public.members(church_id, id)
);
alter table private.member_creation_receipts enable row level security;
revoke all on private.member_creation_receipts from public, anon, authenticated, service_role;

create function private.save_member_creation(
  p_church_id uuid, p_access_id uuid, p_request_id uuid, p_payload jsonb
) returns table(member_id uuid, member_code text)
language plpgsql security definer set search_path = '' as $$
declare
  receipt private.member_creation_receipts%rowtype;
  fingerprint bytea;
begin
  if auth.uid() is null or p_church_id is null or p_access_id is null or p_request_id is null
     or p_access_id is distinct from private.selected_church_access_id(p_church_id)
     or public.has_permission(p_church_id, 'members.create') is not true then
    raise exception 'MEMBER_PERMISSION_DENIED' using errcode = '42501';
  end if;

  -- Serialize only this intent. Distinct homonyms still use the original numbering lock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    p_church_id::text || ':' || p_access_id::text || ':' || p_request_id::text, 0
  ));
  select r.* into receipt from private.member_creation_receipts r
    where r.church_id = p_church_id and r.access_id = p_access_id and r.request_id = p_request_id;

  if p_payload is not null then
    if pg_catalog.jsonb_typeof(p_payload) <> 'object' then raise invalid_parameter_value; end if;
    fingerprint := pg_catalog.sha256(pg_catalog.convert_to(p_request_id::text || p_payload::text, 'UTF8'));
  end if;

  if receipt.member_id is not null then
    if fingerprint is not null and receipt.payload_hash <> fingerprint then
      raise exception 'MEMBER_INTENT_CHANGED';
    end if;
    return query select m.id, m.member_code from public.members m
      where m.church_id = p_church_id and m.id = receipt.member_id and m.deleted_at is null
        and public.can_access_member(m.church_id, m.id, m.congregation_id);
    if not found then raise exception 'MEMBER_INTENT_UNAVAILABLE'; end if;
    return;
  end if;

  -- A lookup without a payload is read-only, even when no receipt exists.
  if p_payload is null then return; end if;

  select created.member_id, created.member_code into strict member_id, member_code
    from public.create_member_atomic(p_church_id, p_payload) created;
  insert into private.member_creation_receipts(church_id, access_id, request_id, member_id, payload_hash)
    values (p_church_id, p_access_id, p_request_id, member_id, fingerprint);
  return next;
end;
$$;

create function public.save_member_creation(
  p_church_id uuid, p_access_id uuid, p_request_id uuid, p_payload jsonb default null
) returns table(member_id uuid, member_code text)
language sql security invoker set search_path = '' as $$
  select * from private.save_member_creation(p_church_id, p_access_id, p_request_id, p_payload);
$$;

revoke all on function private.save_member_creation(uuid,uuid,uuid,jsonb) from public, anon, authenticated, service_role;
revoke all on function public.save_member_creation(uuid,uuid,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function private.save_member_creation(uuid,uuid,uuid,jsonb) to authenticated;
grant execute on function public.save_member_creation(uuid,uuid,uuid,jsonb) to authenticated;

commit;
