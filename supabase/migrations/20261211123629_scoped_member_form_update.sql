begin;

-- The edit form does not own the name used for correspondence, the paper
-- file number or role assignments. Read the two legacy values under RLS
-- in the same transaction and keep the existing lock and version check.
create function public.update_member_form(
  p_church_id uuid, p_member_id uuid, p_expected_updated_at timestamptz, p_payload jsonb
) returns timestamptz
language plpgsql security invoker set search_path = '' as $$
declare
  preserved jsonb;
begin
  select jsonb_build_object('preferred_name', m.preferred_name, 'physical_file_number', m.physical_file_number)
  into preserved
  from public.members m
  where m.church_id = p_church_id and m.id = p_member_id and m.deleted_at is null;
  if not found then raise exception 'MEMBER_NOT_FOUND'; end if;

  return public.update_member_atomic(
    p_member_id, p_expected_updated_at,
    (p_payload - 'main_role_id' - 'role_start_date') || preserved
  );
end;
$$;

revoke all on function public.update_member_form(uuid, uuid, timestamptz, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.update_member_form(uuid, uuid, timestamptz, jsonb) to authenticated;
commit;
