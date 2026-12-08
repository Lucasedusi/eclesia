begin;
set local lock_timeout = '5s';

create or replace function private.resolve_member_import_mapping(
  p_batch_id uuid, p_kind text, p_raw_value text, p_value text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_batch public.member_import_batches%rowtype;
  v_role public.roles%rowtype;
  v_codes text[];
begin
  -- Checks permission and congregation scope and locks the batch against confirmation.
  v_batch := private.assert_member_import_access(p_batch_id);
  if v_batch.status not in ('DRAFT', 'REVIEW', 'READY', 'FAILED') then
    raise exception 'IMPORT_BATCH_INVALID_STATUS';
  end if;

  if p_kind = 'ROLE' then
    select * into v_role from public.roles r
    where r.id = p_value::uuid and r.church_id = v_batch.church_id
      and r.status = 'ACTIVE' and r.deleted_at is null;
    if not found then raise exception 'IMPORT_ROLE_INVALID'; end if;
    v_codes := array['ROLE_UNKNOWN', 'ROLE_INACTIVE'];
  elsif p_kind = 'MARITAL_STATUS' then
    if p_value is null or p_value not in ('SINGLE', 'MARRIED', 'DIVORCED', 'SEPARATED', 'WIDOWED', 'STABLE_UNION', 'OTHER') then
      raise exception 'IMPORT_MARITAL_STATUS_INVALID';
    end if;
    v_codes := array['MARITAL_STATUS_UNKNOWN'];
  else
    raise exception 'IMPORT_MAPPING_INVALID';
  end if;

  -- Updating issues runs normalize_member_import_review on this same row version.
  with mapped as materialized (
    select i.id,
      case when p_kind = 'ROLE' then v_role.id else i.role_id end as role_id,
      case
        when p_kind <> 'ROLE' then i.role_title_variant
        when i.gender = 'MALE' then 'DEFAULT'
        when i.gender = 'FEMALE' then 'FEMALE'
        when v_role.female_abbreviation is not null and public.normalize_member_import_name(i.role_raw)
          = public.normalize_member_import_name(v_role.female_abbreviation) then 'FEMALE'
        else 'DEFAULT'
      end as variant,
      case when p_kind = 'MARITAL_STATUS' then p_value else i.marital_status end as marital_status,
      private.member_import_mark_issues(i.issues, v_codes, 'MAPPED_TO:' || case when p_kind = 'ROLE' then v_role.id::text else p_value end) as issues
    from public.member_import_items i
    where i.church_id = v_batch.church_id and i.batch_id = p_batch_id and i.classification <> 'IMPORTED'
      and ((p_kind = 'ROLE' and i.role_raw = p_raw_value)
        or (p_kind = 'MARITAL_STATUS' and i.marital_status_raw = p_raw_value))
  )
  update public.member_import_items i
  set role_id = m.role_id, role_title_variant = m.variant, marital_status = m.marital_status, issues = m.issues
  from mapped m
  where i.id = m.id and i.church_id = v_batch.church_id and i.batch_id = p_batch_id
    and (i.role_id, i.role_title_variant, i.marital_status, i.issues)
      is distinct from (m.role_id, m.variant, m.marital_status, m.issues);

  if found or v_batch.status = 'FAILED' then
    perform private.recalculate_member_import_batch(p_batch_id);
  end if;
  return jsonb_build_object('batch_id', p_batch_id, 'updated', true);
end;
$$;
revoke all on function private.resolve_member_import_mapping(uuid,text,text,text) from public, anon;
grant execute on function private.resolve_member_import_mapping(uuid,text,text,text) to authenticated;

create function public.get_member_import_mapping_summary(p_church_id uuid, p_batch_id uuid)
returns table(kind text, raw_value text, row_count integer, mapped_value text, role_name text)
language sql stable security invoker set search_path = ''
as $$
  with items as materialized (
    select i.row_number, i.role_raw, i.role_id, i.marital_status_raw, i.marital_status
    from public.member_import_items i
    where i.church_id = p_church_id and i.batch_id = p_batch_id
  ), roles_grouped as (
    -- Existing workspaces use the last sheet row as the representative for mixed historical groups.
    select i.role_raw, count(*)::integer as row_count, (array_agg(i.role_id order by i.row_number desc))[1] as role_id
    from items i where i.role_raw ~ '[^[:space:]]' group by i.role_raw
  )
  select 'ROLE', g.role_raw, g.row_count, g.role_id::text, r.name
  from roles_grouped g left join public.roles r on r.id = g.role_id and r.church_id = p_church_id and r.deleted_at is null
  union all
  select 'MARITAL_STATUS', i.marital_status_raw, count(*)::integer,
    (array_agg(i.marital_status order by i.row_number desc))[1], null::text
  from items i where i.marital_status_raw <> '' group by i.marital_status_raw;
$$;
revoke all on function public.get_member_import_mapping_summary(uuid,uuid) from public, anon;
grant execute on function public.get_member_import_mapping_summary(uuid,uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
