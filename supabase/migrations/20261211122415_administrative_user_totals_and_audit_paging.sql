begin;
set local lock_timeout = '3s';

create index audit_logs_church_created_id_idx
on public.audit_logs (church_id, created_at desc, id desc);

-- Match the directory: one row per access, except for the accountant's units
-- which share a row when both the profile and the status match.
create function public.get_user_access_totals(p_church_id uuid)
returns table(total bigint, active bigint)
language sql stable security invoker set search_path = '' as $$
  with directory as (
    select a.status
    from public.user_church_access a
    join public.profiles p on p.id = a.profile_id and p.deleted_at is null
    where a.church_id = p_church_id and a.deleted_at is null
      and a.role in ('ADMIN', 'SECRETARY', 'TREASURER', 'VIEWER', 'ACCOUNTANT')
      and a.access_scope in ('CHURCH', 'CONGREGATION')
    group by a.role, a.status, case when a.role = 'ACCOUNTANT' then a.profile_id else a.id end
  )
  select count(*), count(*) filter (where status = 'ACTIVE')
  from directory
  having (select public.has_permission(p_church_id, 'users.view'));
$$;

revoke all on function public.get_user_access_totals(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_user_access_totals(uuid) to authenticated;
commit;
