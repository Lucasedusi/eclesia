begin;

-- The preference belongs to a verified Auth session. Foreign keys remove it when
-- the session or membership is deleted. Every authorization read rechecks activity.
create table private.session_church_access (
  session_id uuid not null references auth.sessions(id) on delete cascade,
  church_id uuid not null references public.churches(id) on delete cascade,
  access_id uuid not null references public.user_church_access(id) on delete cascade,
  primary key(session_id, church_id)
);
create index session_church_access_access_idx on private.session_church_access(access_id);
create index session_church_access_church_idx on private.session_church_access(church_id);
revoke all on private.session_church_access from public, anon, authenticated, service_role;

create function private.selected_church_access_id(p_church uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.id from public.user_church_access a
  join public.profiles p on p.id=a.profile_id and p.status='ACTIVE' and p.deleted_at is null
  join public.churches c on c.id=a.church_id and c.status='ACTIVE' and c.deleted_at is null
  left join private.session_church_access pref on pref.church_id=a.church_id
    and pref.session_id=nullif((select auth.jwt())->>'session_id','')::uuid
  where a.church_id=p_church and a.profile_id=(select auth.uid())
    and a.status='ACTIVE' and a.deleted_at is null
  order by (a.id=pref.access_id) desc nulls last, a.accepted_at nulls last, a.id
  limit 1;
$$;
revoke all on function private.selected_church_access_id(uuid) from public, anon, authenticated, service_role;
grant execute on function private.selected_church_access_id(uuid) to authenticated;

create function public.select_my_church_access(p_access_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  selected_church uuid;
  session_key uuid := nullif((select auth.jwt())->>'session_id','')::uuid;
begin
  select a.church_id into selected_church from public.user_church_access a
  join public.profiles p on p.id=a.profile_id and p.status='ACTIVE' and p.deleted_at is null
  join public.churches c on c.id=a.church_id and c.status='ACTIVE' and c.deleted_at is null
  join auth.sessions s on s.id=session_key and s.user_id=p.id
  where a.id=p_access_id and a.profile_id=(select auth.uid()) and a.status='ACTIVE' and a.deleted_at is null;
  if selected_church is null then raise insufficient_privilege; end if;
  insert into private.session_church_access(session_id, church_id, access_id)
  values(session_key, selected_church, p_access_id)
  on conflict(session_id,church_id) do update set access_id=excluded.access_id;
  return selected_church;
end;
$$;
revoke all on function public.select_my_church_access(uuid) from public, anon, authenticated, service_role;
grant execute on function public.select_my_church_access(uuid) to authenticated;

-- Unscoped church administration cannot be delegated by a congregation grant.
create function private.scope_allows_permission(p_scope text, p_key text)
returns boolean language sql immutable strict security invoker set search_path = '' as $$
  select p_scope='CHURCH' or (p_key not like 'users.%' and p_key not in
    ('church.update','settings.update','audit.view','regions.manage','positions.manage','documents.manage','finance.settings.manage'));
$$;
revoke all on function private.scope_allows_permission(text,text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_permissions(p_church_id uuid)
 RETURNS TABLE(permission_key text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with active_access as (
    select a.id, a.role, a.access_scope
    from public.user_church_access a
    join public.profiles pr on pr.id = a.profile_id
    join public.churches ch on ch.id = a.church_id
    where a.id = private.selected_church_access_id(p_church_id) and a.profile_id = auth.uid() and a.church_id = p_church_id
      and a.status = 'ACTIVE' and a.deleted_at is null
      and pr.status = 'ACTIVE' and pr.deleted_at is null
      and ch.status = 'ACTIVE' and ch.deleted_at is null
  ), inherited as (
    select aa.id as access_id, p.id as permission_id, p.key
    from active_access aa
    join public.role_permissions rp on rp.role = aa.role and rp.status = 'ACTIVE' and rp.deleted_at is null
    join public.permissions p on p.id = rp.permission_id and p.status = 'ACTIVE' and p.deleted_at is null
    where private.scope_allows_permission(aa.access_scope,p.key) and private.role_allows_permission(aa.role, p.key) and (aa.role <> 'ACCOUNTANT' or p.key in ('finance.view','finance.accounting.export')) and not exists (
      select 1 from public.user_permission_overrides o
      where o.access_id = aa.id and o.permission_id = p.id
        and o.effect = 'DENY' and o.deleted_at is null
    )
  ), allowed as (
    select aa.id as access_id, p.id as permission_id, p.key
    from active_access aa
    join public.user_permission_overrides o on o.access_id = aa.id and o.effect = 'ALLOW' and o.deleted_at is null
    join public.permissions p on p.id = o.permission_id and p.status = 'ACTIVE' and p.deleted_at is null
    where private.scope_allows_permission(aa.access_scope,p.key) and private.role_allows_permission(aa.role, p.key) and aa.role <> 'ACCOUNTANT'
  )
  select distinct key from (select key from inherited union all select key from allowed) effective;
$function$;

CREATE OR REPLACE FUNCTION private.access_has_permission(p_access_id uuid, p_permission_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.user_church_access access
    join public.profiles profile on profile.id = access.profile_id
    join public.permissions permission on permission.key = p_permission_key
      and permission.status = 'ACTIVE' and permission.deleted_at is null
    where (access.role='ACCOUNTANT' or access.id=private.selected_church_access_id(access.church_id))
      and private.scope_allows_permission(access.access_scope,p_permission_key)
      and private.role_allows_permission(access.role, p_permission_key) and (access.role <> 'ACCOUNTANT' or (p_permission_key in ('finance.view','finance.accounting.export')
      and exists(select from public.congregations assigned where assigned.church_id=access.church_id
        and assigned.id=access.congregation_id and assigned.status='ACTIVE' and assigned.deleted_at is null)))
      and access.id = p_access_id
      and access.profile_id = (select auth.uid())
      and access.status = 'ACTIVE' and access.deleted_at is null
      and profile.status = 'ACTIVE' and profile.deleted_at is null
      and (
        exists (
          select 1
          from public.user_permission_overrides permission_override
          where access.role <> 'ACCOUNTANT' and permission_override.access_id = access.id
            and permission_override.permission_id = permission.id
            and permission_override.effect = 'ALLOW'
            and permission_override.deleted_at is null
        )
        or (
          exists (
            select 1
            from public.role_permissions role_permission
            where role_permission.role = access.role
              and role_permission.permission_id = permission.id
              and role_permission.status = 'ACTIVE'
              and role_permission.deleted_at is null
          )
          and not exists (
            select 1
            from public.user_permission_overrides permission_override
            where permission_override.access_id = access.id
              and permission_override.permission_id = permission.id
              and permission_override.effect = 'DENY'
              and permission_override.deleted_at is null
          )
        )
      )
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_church_admin(p_church_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.user_church_access access
    join public.profiles profile on profile.id = access.profile_id
    join public.churches church on church.id = access.church_id
    where access.id = private.selected_church_access_id(p_church_id) and access.profile_id = (select auth.uid())
      and access.church_id = p_church_id
      and access.role = 'ADMIN'
      and access.access_scope = 'CHURCH'
      and access.status = 'ACTIVE'
      and access.deleted_at is null
      and profile.status = 'ACTIVE'
      and profile.deleted_at is null
      and church.status = 'ACTIVE'
      and church.deleted_at is null
  );
$function$;


create or replace function public.can_access_congregation(p_church_id uuid,p_congregation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.user_church_access a join public.congregations c
    on c.church_id=a.church_id and c.id=p_congregation_id and c.deleted_at is null
    where a.id=private.selected_church_access_id(p_church_id) and a.role<>'ACCOUNTANT'
    and (a.access_scope='CHURCH' or a.congregation_id=c.id));
$$;
create or replace function public.can_access_member(p_church_id uuid,p_member_id uuid,p_congregation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.user_church_access a
    where a.id=private.selected_church_access_id(p_church_id) and a.role<>'ACCOUNTANT'
    and (a.access_scope='CHURCH' or a.congregation_id=p_congregation_id));
$$;
create or replace function public.can_access_region(p_church_id uuid,p_region_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.user_church_access a
    where a.id=private.selected_church_access_id(p_church_id) and a.role<>'ACCOUNTANT'
    and (a.access_scope='CHURCH' or exists (select from public.congregations c
      where c.church_id=a.church_id and c.id=a.congregation_id and c.region_id=p_region_id and c.deleted_at is null)));
$$;

create or replace function private.member_read_scopes(p_target text)
returns table(church_id uuid,target_id uuid,archived boolean)
language sql stable security definer set search_path = '' as $$
  with accesses as materialized (
    select a.id, a.church_id, a.congregation_id from public.user_church_access a
    where a.profile_id=(select auth.uid()) and a.status='ACTIVE' and a.deleted_at is null
      and a.role<>'ACCOUNTANT' and a.access_scope=p_target
      and a.id=private.selected_church_access_id(a.church_id)
  )
  select a.church_id, coalesce(a.congregation_id,a.church_id), p.permission_key='members.restore'
  from accesses a cross join lateral public.get_my_permissions(a.church_id) p
  where p.permission_key in ('members.view_basic','members.restore');
$$;

alter policy members_select_scope on public.members using (
  (church_id, deleted_at is not null) in (select s.church_id,s.archived from private.member_read_scopes('CHURCH') s)
  or (church_id, congregation_id, deleted_at is not null) in
    (select s.church_id,s.target_id,s.archived from private.member_read_scopes('CONGREGATION') s)
);

alter policy profiles_update_self on public.profiles using (
  id=(select auth.uid()) and deleted_at is null and exists (
    select from public.user_church_access a where a.profile_id=(select auth.uid()) and a.status='ACTIVE'
      and a.deleted_at is null and a.id=private.selected_church_access_id(a.church_id)
      and a.role in ('ADMIN','SECRETARY','TREASURER')
  )
);

-- Global ministries can be consulted across the church. Local ministry changes
-- and member assignments must belong to the active access.
alter policy ministries_select_access on public.ministries using (deleted_at is null and
  public.has_permission(church_id,'ministries.view') and (is_global or public.can_access_congregation(church_id,congregation_id)));
create policy ministry_insert_unit on public.ministries as restrictive for insert to authenticated
  with check (case when is_global then public.can_access_member(church_id,null,null) else public.can_access_congregation(church_id,congregation_id) end);
create policy ministry_update_unit on public.ministries as restrictive for update to authenticated
  using (case when is_global then public.can_access_member(church_id,null,null) else public.can_access_congregation(church_id,congregation_id) end)
  with check (case when is_global then public.can_access_member(church_id,null,null) else public.can_access_congregation(church_id,congregation_id) end);
create policy member_ministry_unit on public.member_ministries as restrictive for all to authenticated
  using (exists (select from public.members m where m.church_id=member_ministries.church_id and m.id=member_ministries.member_id)
    and exists (select from public.ministries mi where mi.church_id=member_ministries.church_id and mi.id=member_ministries.ministry_id))
  with check (exists (select from public.members m where m.church_id=member_ministries.church_id and m.id=member_ministries.member_id)
    and exists (select from public.ministries mi where mi.church_id=member_ministries.church_id and mi.id=member_ministries.ministry_id));

CREATE OR REPLACE FUNCTION public.get_my_access_context(p_preferred_church_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with my_profile as (
    select
      p.id,
      p.full_name,
      p.display_name,
      p.email,
      p.avatar_url,
      p.status,
      p.deleted_at
    from public.profiles p
    where p.id = (select auth.uid())
    limit 1
  ),
  active_accesses as (
    select
      a.id,
      a.church_id,
      a.role,
      a.access_scope,
      a.status,
      a.region_id,
      a.congregation_id,
      a.ministry_id,
      a.accepted_at,
      unit.name as congregation_name,
      ch.name as church_name,
      ch.logo_url as church_logo_url
    from public.user_church_access a
    join my_profile profile on profile.id=a.profile_id and profile.status='ACTIVE' and profile.deleted_at is null
    join public.churches ch on ch.id = a.church_id
    left join public.congregations unit on unit.id=a.congregation_id and unit.church_id=a.church_id and unit.deleted_at is null
    where a.profile_id = (select auth.uid())
      and a.status = 'ACTIVE'
      and a.deleted_at is null
      and ch.status = 'ACTIVE'
      and ch.deleted_at is null
  ),
  selected_access as (
    select a.*
    from active_accesses a
    where a.id=private.selected_church_access_id(a.church_id)
    order by
      case when a.church_id = p_preferred_church_id then 0 else 1 end,
      a.accepted_at asc nulls last,
      a.id
    limit 1
  )
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'id', p.id,
      'full_name', p.full_name,
      'display_name', p.display_name,
      'email', p.email,
      'avatar_url', p.avatar_url,
      'status', p.status,
      'deleted_at', p.deleted_at
    ),
    'accesses', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'church_id', a.church_id,
          'role', a.role,
          'access_scope', a.access_scope,
          'status', a.status,
          'region_id', a.region_id,
          'congregation_id', a.congregation_id,
          'congregation_name', a.congregation_name,
          'ministry_id', a.ministry_id,
          'church', jsonb_build_object(
            'id', a.church_id,
            'name', a.church_name,
            'logo_url', a.church_logo_url
          )
        )
        order by a.accepted_at asc nulls last, a.id
      )
      from active_accesses a
    ), '[]'::jsonb),
    'selected_access_id', (select s.id from selected_access s),
    'permissions', coalesce((
      select jsonb_agg(permission.permission_key order by permission.permission_key)
      from selected_access s
      cross join lateral public.get_my_permissions(s.church_id) permission
    ), '[]'::jsonb)
  )
  from my_profile p;
$function$;

revoke all on function public.get_my_access_context(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_my_access_context(uuid) to authenticated;
commit;
