begin;
set local lock_timeout = '3s';

-- Events permissions require church-wide access. Evaluate the selected access,
-- profile and overrides once per church, instead of once per registration.
create function private.readable_event_ids(p_permission text)
returns table(church_id uuid, event_id uuid)
language sql stable security definer set search_path = '' rows 64 as $$
  with authorized as materialized (
    select a.church_id
    from public.user_church_access a
    where a.profile_id = (select auth.uid())
      and a.status = 'ACTIVE' and a.deleted_at is null and a.access_scope = 'CHURCH'
      and p_permission in ('events.groups.view', 'events.registrations.view')
      and private.access_has_permission(a.id, p_permission)
  )
  select e.church_id, e.id
  from authorized a join public.events e on e.church_id = a.church_id
  where e.deleted_at is null;
$$;

revoke all on function private.readable_event_ids(text) from public, anon, authenticated, service_role;
grant execute on function private.readable_event_ids(text) to authenticated;

alter policy event_groups_select_scoped on public.event_groups using (
  deleted_at is null and (church_id, event_id) in (
    select s.church_id, s.event_id from private.readable_event_ids('events.groups.view') s
  )
);
alter policy event_registrations_select_scoped on public.event_registrations using (
  deleted_at is null and (church_id, event_id) in (
    select s.church_id, s.event_id from private.readable_event_ids('events.registrations.view') s
  )
);

-- Each source is independently protected by its own RLS policy. Caravan
-- participants are already included in the group's total.
create function public.get_event_occupancy(p_church_id uuid, p_event_ids uuid[])
returns table(event_id uuid, occupied bigint)
language sql stable security invoker set search_path = '' as $$
  with visible as materialized (
    select e.id
    from public.events e
    where cardinality(p_event_ids) between 1 and 100
      and e.church_id = p_church_id and e.id = any(p_event_ids) and e.deleted_at is null
      and (select public.has_permission(p_church_id, 'events.view'))
  ), individuals as (
    select r.event_id, count(*) as quantity
    from public.event_registrations r join visible v on v.id = r.event_id
    where r.church_id = p_church_id and r.deleted_at is null and r.event_group_id is null
      and r.status in ('PENDING', 'CONFIRMED', 'CHECKED_IN')
    group by r.event_id
  ), caravans as (
    select g.event_id, sum(g.total_registrations)::bigint as quantity
    from public.event_groups g join visible v on v.id = g.event_id
    where g.church_id = p_church_id and g.deleted_at is null and g.status = 'CONFIRMED'
    group by g.event_id
  )
  select v.id, coalesce(i.quantity, 0) + coalesce(c.quantity, 0)
  from visible v
  left join individuals i on i.event_id = v.id
  left join caravans c on c.event_id = v.id;
$$;

revoke all on function public.get_event_occupancy(uuid, uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.get_event_occupancy(uuid, uuid[]) to authenticated;
commit;
