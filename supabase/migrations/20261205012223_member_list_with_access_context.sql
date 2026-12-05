begin;

-- Return the list under the same permission snapshot as its access context.
-- The optional count uses the identical predicate in a separate request so it can stream independently.
create function public.get_member_list_with_access_context(
  p_preferred_church_id uuid, p_expected_access_id uuid, p_params jsonb, p_count_only boolean
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  ctx jsonb := public.get_my_access_context(p_preferred_church_id);
  perms jsonb := ctx->'permissions';
  access_row jsonb;
  church uuid;
  unit_id uuid := nullif(p_params->>'congregationId', '')::uuid;
  region_id_filter uuid := nullif(p_params->>'regionId', '')::uuid;
  role_id_filter uuid := nullif(p_params->>'roleId', '')::uuid;
  batch_id uuid := nullif(p_params->>'importBatchId', '')::uuid;
  archived boolean := coalesce((p_params->>'archived')::boolean, false);
  term text := btrim(replace(left(p_params->>'search', 80), '*', ''));
  digits text := regexp_replace(term, '[^0-9]', '', 'g');
  pattern text;
  sort_key text := coalesce(p_params->>'sort', 'name_asc');
  page_size int := coalesce((p_params->>'pageSize')::int, 20);
  page_number int := greatest(1, (p_params->>'page')::int);
  result jsonb := case when p_count_only then '0'::jsonb end;
begin
  if page_size not in (20,50,100) then page_size := 20; end if;
  select a into access_row from jsonb_array_elements(ctx->'accesses') a
    where a->>'id' = ctx->>'selected_access_id';
  church := (access_row->>'church_id')::uuid;
  if p_expected_access_id = (access_row->>'id')::uuid
     and perms ? 'members.view_basic' and access_row->>'role' <> 'ACCOUNTANT'
     and (not archived or perms ? 'members.restore') then
    if length(term) >= 2 then
      pattern := '%' || replace(replace(replace(term, chr(92), chr(92)||chr(92)), '%', chr(92)||'%'), '_', chr(92)||'_') || '%';
    end if;
    with eligible as not materialized (
      select m.*, c.name as congregation_name, c.region_id
      from public.members m
      join public.congregations c on c.church_id = m.church_id and c.id = m.congregation_id
      where m.church_id = church and (m.deleted_at is not null) = archived
        and (access_row->>'access_scope' = 'CHURCH' or
          (access_row->>'access_scope' = 'CONGREGATION' and m.congregation_id = (access_row->>'congregation_id')::uuid))
        and (unit_id is null or m.congregation_id = unit_id)
        and (region_id_filter is null or c.region_id = region_id_filter)
        and (batch_id is null or m.source_import_batch_id = batch_id)
        and (nullif(p_params->>'status', '') is null or m.member_status = p_params->>'status')
        and (nullif(p_params->>'memberType', '') is null or m.member_type = p_params->>'memberType')
        and (role_id_filter is null or exists (
          select from public.member_roles mr where mr.church_id = church and mr.member_id = m.id
            and mr.role_id = role_id_filter and mr.status = 'ACTIVE' and mr.deleted_at is null))
        and (pattern is null or m.full_name ilike pattern or m.member_code ilike pattern or
          (perms ? 'members.view_sensitive_identity' and length(digits) >= 2 and exists (
            select from public.member_sensitive_identity si where si.church_id = church and si.member_id = m.id
              and si.deleted_at is null and si.cpf like '%' || digits || '%')))
    )
    select case when p_count_only then (select to_jsonb(count(*)) from eligible)
    else to_jsonb(array(
      select jsonb_build_object(
        'id', m.id, 'memberCode', m.member_code, 'fullName', m.full_name, 'gender', m.gender,
        'memberStatus', m.member_status, 'memberType', m.member_type,
        'whatsapp', case when perms ? 'members.view_full' then m.whatsapp end,
        'congregationId', m.congregation_id, 'congregationName', m.congregation_name,
        'regionName', r.name, 'createdAt', m.created_at, 'updatedAt', m.updated_at,
        'archived', archived, 'role', (
          select coalesce(case when mr.title_variant = 'FEMALE' or (mr.title_variant = 'AUTO' and m.gender = 'FEMALE')
                             then nullif(role.female_name, '') end, role.name)
          from public.member_roles mr left join public.roles role on role.church_id = mr.church_id and role.id = mr.role_id
          where mr.church_id = church and mr.member_id = m.id and mr.deleted_at is null and mr.status = 'ACTIVE'
          order by mr.id limit 1))
      from eligible m left join public.regions r on r.church_id = church and r.id = m.region_id
      order by case when sort_key = 'recent' then m.created_at end desc,
        case when sort_key = 'oldest' then m.created_at end,
        case when sort_key = 'code' then m.member_code end asc nulls last,
        case when sort_key = 'name_desc' then m.full_name end desc,
        case when sort_key in ('code','name_asc') then m.full_name end, m.id
      limit page_size + 1 offset ((page_number::bigint - 1) * page_size)
    )) end into result;
  end if;

  if p_count_only then return result; end if;
  return jsonb_build_object('access_context', ctx, 'rows', coalesce(result, '[]'::jsonb));
end;
$$;

revoke all on function public.get_member_list_with_access_context(uuid,uuid,jsonb,boolean) from public, anon, authenticated, service_role;
grant execute on function public.get_member_list_with_access_context(uuid,uuid,jsonb,boolean) to authenticated;
commit;
