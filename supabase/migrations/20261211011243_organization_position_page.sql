begin;

-- The same snapshot supplies the filtered total and a bounded, deterministic page.
create function public.get_organization_position_page(
  p_church_id uuid, p_search text, p_status text, p_sort text, p_page integer
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  needle text := lower(extensions.unaccent(btrim(left(coalesce(p_search,''), 300))));
  result jsonb;
begin
  if not public.has_permission(p_church_id, 'organization.view') then return null; end if;
  with filtered as materialized (
    select r.id, r.name, r.female_name as "femaleName", r.abbreviation, r.female_abbreviation as "femaleAbbreviation",
      r.description, r.display_order as "displayOrder", r.status, r.created_at as "createdAt", r.updated_at as "updatedAt"
    from public.roles r
    where r.church_id=p_church_id and r.deleted_at is null
      and (p_status='ALL' or r.status=p_status)
      and (needle='' or strpos(lower(extensions.unaccent(concat_ws(' ',r.name,r.female_name,r.abbreviation,r.female_abbreviation))),needle)>0)
  ), totals as (
    select count(*) as total, least(greatest(p_page,1), greatest(1,(count(*)+19)/20)) as page from filtered
  )
  select jsonb_build_object('total', t.total, 'page', t.page, 'items', array(
    select to_jsonb(f) from filtered f
    order by case when p_sort='CREATED' then f."createdAt" end desc,
      case when p_sort='ORDER' then f."displayOrder" end,
      f.name collate pg_catalog."pt-BR-x-icu", f.id
    limit 20 offset ((t.page-1)*20)
  )) into result from totals t;
  return result;
end;
$$;
revoke all on function public.get_organization_position_page(uuid,text,text,text,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.get_organization_position_page(uuid,text,text,text,integer) to authenticated;
commit;
