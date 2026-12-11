-- Resolve the selected access once and read its effective permission set together.
-- Existing summary and older clients keep the same invoker interface.
create or replace function public.get_dashboard_member_scope(p_access_id uuid)
returns table (
  church_id uuid, congregation_id uuid, is_field boolean, congregation_name text,
  view_organization boolean, view_contact boolean
)
language sql stable security invoker set search_path = '' as $$
  with selected as materialized (
    select a.church_id, a.congregation_id, a.access_scope = 'CHURCH' as is_field
    from public.user_church_access a
    join public.churches ch on ch.id = a.church_id and ch.status = 'ACTIVE' and ch.deleted_at is null
    where a.id = p_access_id and a.profile_id = (select auth.uid())
      and a.status = 'ACTIVE' and a.deleted_at is null
      and a.id = private.selected_church_access_id(a.church_id)
      and ((a.role = 'ADMIN' and a.access_scope = 'CHURCH') or
        (a.role in ('SECRETARY', 'TREASURER', 'VIEWER') and a.access_scope = 'CONGREGATION'
          and a.congregation_id is not null))
  ), permitted as materialized (
    select s.*, p.keys @> array['organization.view'] as view_organization,
      p.keys @> array['members.view_full'] as view_contact
    from selected s
    cross join lateral (
      select array_agg(g.permission_key) as keys from public.get_my_permissions(s.church_id) g
    ) p
    where p.keys @> array['dashboard.view', 'members.view_basic']
  )
  select p.church_id, p.congregation_id, p.is_field, c.name, p.view_organization, p.view_contact
  from permitted p
  left join public.congregations c on not p.is_field and p.view_organization
    and c.id = p.congregation_id and c.church_id = p.church_id and c.deleted_at is null
  where p.is_field or not p.view_organization or c.id is not null;
$$;

-- Days are in calendar order, including split weeks at the turn of the year.
-- Check scope and read the page from one RLS-protected snapshot.
create function public.get_dashboard_birthday_page(
  p_access_id uuid, p_church_id uuid, p_days integer[], p_page integer
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  scope record;
  result jsonb;
begin
  if p_page is null or p_page not between 1 and 1000000
    or p_days is null or cardinality(p_days) not between 1 and 31 or array_ndims(p_days) <> 1
    or exists (select from unnest(p_days) d where d is null or d not between 101 and 1231 or d % 100 not between 1 and 31)
  then return null; end if;

  select * into scope from public.get_dashboard_member_scope(p_access_id) s where s.church_id = p_church_id;
  if not found then return null; end if;

  with eligible as materialized (
    select m.id, m.full_name, m.birthday_mmdd, m.congregation_id,
      case when scope.view_contact then m.whatsapp end as whatsapp,
      array_position(p_days,m.birthday_mmdd::integer) as day_order
    from public.members m
    where m.church_id = scope.church_id and (scope.is_field or m.congregation_id = scope.congregation_id)
      and m.deleted_at is null and m.member_status = 'ACTIVE' and m.member_type in ('MEMBER','CHILD')
      and m.birthday_mmdd = any(p_days)
  ), page as (
    select * from eligible order by day_order, full_name, id limit 20 offset ((p_page - 1) * 20)
  )
  select jsonb_build_object(
    'church_id', scope.church_id, 'congregation_id', scope.congregation_id, 'is_field', scope.is_field,
    'view_organization', scope.view_organization, 'view_contact', scope.view_contact,
    'count', (select count(*) from eligible),
    'data', coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'birthday_mmdd', p.birthday_mmdd,
      'whatsapp', p.whatsapp, 'congregation', c.name
    ) order by p.day_order, p.full_name, p.id), '[]'::jsonb)
  ) into result
  from page p
  left join public.congregations c on scope.is_field and scope.view_organization
    and c.church_id = scope.church_id and c.id = p.congregation_id and c.deleted_at is null;
  return result;
end;
$$;

revoke all on function public.get_dashboard_birthday_page(uuid,uuid,integer[],integer) from public, anon, authenticated, service_role;
grant execute on function public.get_dashboard_birthday_page(uuid,uuid,integer[],integer) to authenticated;
