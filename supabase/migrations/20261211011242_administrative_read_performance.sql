begin;

-- Resolve the session's selected access once per church, not once per protected row.
-- This private helper reads the access and congregation tables behind their own RLS
-- to avoid recursion. It returns no member data and never combines different grants.
create function private.administrative_read_scopes()
returns table (church_id uuid, access_scope text, congregation_id uuid, region_id uuid, permission_key text)
language sql stable security definer set search_path = '' rows 16 as $$
  with selected as materialized (
    select a.church_id, a.access_scope, a.congregation_id
    from public.user_church_access a
    where a.profile_id = (select auth.uid()) and a.status = 'ACTIVE' and a.deleted_at is null
      and a.role <> 'ACCOUNTANT' and a.access_scope in ('CHURCH', 'CONGREGATION')
      and a.id = private.selected_church_access_id(a.church_id)
  )
  select a.church_id, a.access_scope, a.congregation_id,
    case when p.permission_key = 'organization.view' then c.region_id end,
    p.permission_key
  from selected a
  cross join lateral public.get_my_permissions(a.church_id) p
  left join public.congregations c on a.access_scope = 'CONGREGATION'
    and c.church_id = a.church_id and c.id = a.congregation_id and c.deleted_at is null
  where p.permission_key in ('organization.view', 'members.view_basic', 'member_roles.view',
    'members.view_sensitive_identity', 'members.credentials.issue', 'users.view', 'audit.view',
    'congregation_documents.view', 'congregation_documents.manage');
$$;
revoke all on function private.administrative_read_scopes() from public, anon, authenticated, service_role;
grant execute on function private.administrative_read_scopes() to authenticated;

-- The referenced member must itself be visible under members_select_scope.
-- That policy already checks the selected church/congregation and restoration rights.
alter policy member_roles_select_scope on public.member_roles using (
  deleted_at is null and church_id in (
    select s.church_id from private.administrative_read_scopes() s where s.permission_key='member_roles.view'
  ) and exists (
    select from public.members m where m.church_id=member_roles.church_id and m.id=member_roles.member_id
  )
);

alter policy member_sensitive_select on public.member_sensitive_identity using (
  deleted_at is null and church_id in (
    select s.church_id from private.administrative_read_scopes() s
    where s.permission_key in ('members.view_sensitive_identity','members.credentials.issue')
  ) and exists (
    select from public.members m where m.church_id=member_sensitive_identity.church_id
      and m.id=member_sensitive_identity.member_id and m.deleted_at is null
  )
);

alter policy roles_select_access on public.roles using (
  deleted_at is null and church_id in (
    select s.church_id from private.administrative_read_scopes() s
    where s.permission_key in ('organization.view','members.view_basic','member_roles.view')
  )
);

alter policy regions_select_scope on public.regions using (
  deleted_at is null and (
    church_id in (select s.church_id from private.administrative_read_scopes() s
      where s.permission_key='organization.view' and s.access_scope='CHURCH')
    or (church_id,id) in (select s.church_id,s.region_id from private.administrative_read_scopes() s
      where s.permission_key='organization.view' and s.access_scope='CONGREGATION')
  )
);

-- Keep the existing, independent accountant branch intact.
alter policy congregations_select_scope on public.congregations using (
  deleted_at is null and (
    church_id in (select s.church_id from private.administrative_read_scopes() s
      where s.permission_key='organization.view' and s.access_scope='CHURCH')
    or (church_id,id) in (select s.church_id,s.congregation_id from private.administrative_read_scopes() s
      where s.permission_key='organization.view' and s.access_scope='CONGREGATION')
    or private.accountant_reads(church_id,id)
  )
);
commit;
