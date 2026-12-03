begin;

-- Retain historical rows and references. Never promote a retired scope to church-wide.
update public.user_church_access
set status = 'INACTIVE', deleted_at = now(), updated_at = now()
where deleted_at is null and (role in ('LEADER', 'MINISTRY_LEADER') or access_scope in ('REGION', 'MINISTRY'));

update public.church_invitations
set status = 'CANCELLED', cancelled_at = now(), updated_at = now()
where status = 'PENDING' and deleted_at is null
  and (role in ('LEADER', 'MINISTRY_LEADER') or access_scope in ('REGION', 'MINISTRY'));

alter table public.user_church_access add constraint current_access_role_scope
check (deleted_at is not null or (
  role in ('ADMIN', 'SECRETARY', 'TREASURER', 'VIEWER', 'ACCOUNTANT')
  and access_scope in ('CHURCH', 'CONGREGATION')
));
alter table public.church_invitations add constraint current_invitation_role_scope
check (deleted_at is not null or status <> 'PENDING' or (
  role in ('ADMIN', 'SECRETARY', 'TREASURER', 'VIEWER', 'ACCOUNTANT')
  and access_scope in ('CHURCH', 'CONGREGATION')
));

create function private.role_allows_permission(p_role text, p_key text)
returns boolean language sql immutable strict security invoker set search_path = '' as $$
  select case p_role
    when 'VIEWER' then p_key ~ '[.]view(_|$)'
    when 'TREASURER' then p_key not like 'events.%'
    when 'LEADER' then false
    when 'MINISTRY_LEADER' then false
    else true
  end;
$$;
revoke all on function private.role_allows_permission(text,text) from public, anon, authenticated;

update public.role_permissions rp set status = 'INACTIVE', deleted_at = now(), updated_at = now()
from public.permissions p where rp.permission_id = p.id and rp.deleted_at is null
  and not private.role_allows_permission(rp.role, p.key);

update public.user_permission_overrides o set deleted_at = now(), updated_at = now()
from public.user_church_access a, public.permissions p
where o.access_id = a.id and o.permission_id = p.id and o.effect = 'ALLOW' and o.deleted_at is null
  and not private.role_allows_permission(a.role, p.key);

-- Match the treasurer's operational defaults in the linked installation.
insert into public.role_permissions(role, permission_id, status)
select 'TREASURER', id, 'ACTIVE' from public.permissions
where status = 'ACTIVE' and deleted_at is null and key in (
  'finance.view', 'finance.manage', 'finance.transactions.create', 'finance.transactions.update',
  'finance.transactions.cancel', 'finance.transfers.manage', 'finance.statements.generate',
  'finance.contributors.lookup'
) on conflict do nothing;

create function private.guard_role_permission_limit() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  target_role text;
  target_key text;
begin
  if new.deleted_at is not null then return new; end if;
  if tg_table_name = 'role_permissions' then
    if new.status <> 'ACTIVE' then return new; end if;
    target_role := new.role;
  else
    if new.effect <> 'ALLOW' then return new; end if;
    select role into strict target_role from public.user_church_access where id = new.access_id for share;
  end if;
  select key into strict target_key from public.permissions where id = new.permission_id;
  if not private.role_allows_permission(target_role, target_key) then
    raise exception 'Permissão incompatível com o papel de acesso' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_role_permission_limit() from public, anon, authenticated;
create trigger check_role_permission_limit before insert or update on public.role_permissions
for each row execute function private.guard_role_permission_limit();
create trigger check_access_override_limit before insert or update on public.user_permission_overrides
for each row execute function private.guard_role_permission_limit();

create function private.retire_incompatible_overrides() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.user_permission_overrides o set deleted_at = now(), updated_at = now()
  from public.permissions p where o.permission_id = p.id and o.access_id = new.id
    and o.deleted_at is null and o.effect = 'ALLOW' and not private.role_allows_permission(new.role,p.key);
  return new;
end;
$$;
revoke all on function private.retire_incompatible_overrides() from public, anon, authenticated;
create trigger retire_incompatible_overrides after update of role on public.user_church_access
for each row when (old.role is distinct from new.role) execute function private.retire_incompatible_overrides();

-- The helper handles only public permission names. Invoker triggers also run on direct authorized writes.
grant execute on function private.role_allows_permission(text,text) to authenticated, service_role;

-- Profiles are global to an identity. An independently writable membership still grants
-- personal profile editing. The application also checks the selected membership.
alter policy profiles_update_self on public.profiles using (
  id = (select auth.uid()) and deleted_at is null and exists (
    select from public.user_church_access a join public.churches c on c.id = a.church_id
    where a.profile_id = (select auth.uid()) and a.status = 'ACTIVE' and a.deleted_at is null
      and c.status = 'ACTIVE' and c.deleted_at is null and a.role in ('ADMIN','SECRETARY','TREASURER')
  )
);

CREATE OR REPLACE FUNCTION public.get_my_permissions(p_church_id uuid)
 RETURNS TABLE(permission_key text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with active_access as (
    select a.id, a.role
    from public.user_church_access a
    join public.profiles pr on pr.id = a.profile_id
    join public.churches ch on ch.id = a.church_id
    where a.profile_id = auth.uid() and a.church_id = p_church_id
      and a.status = 'ACTIVE' and a.deleted_at is null
      and pr.status = 'ACTIVE' and pr.deleted_at is null
      and ch.status = 'ACTIVE' and ch.deleted_at is null
  ), inherited as (
    select aa.id as access_id, p.id as permission_id, p.key
    from active_access aa
    join public.role_permissions rp on rp.role = aa.role and rp.status = 'ACTIVE' and rp.deleted_at is null
    join public.permissions p on p.id = rp.permission_id and p.status = 'ACTIVE' and p.deleted_at is null
    where private.role_allows_permission(aa.role, p.key) and (aa.role <> 'ACCOUNTANT' or p.key in ('finance.view','finance.accounting.export')) and not exists (
      select 1 from public.user_permission_overrides o
      where o.access_id = aa.id and o.permission_id = p.id
        and o.effect = 'DENY' and o.deleted_at is null
    )
  ), allowed as (
    select aa.id as access_id, p.id as permission_id, p.key
    from active_access aa
    join public.user_permission_overrides o on o.access_id = aa.id and o.effect = 'ALLOW' and o.deleted_at is null
    join public.permissions p on p.id = o.permission_id and p.status = 'ACTIVE' and p.deleted_at is null
    where private.role_allows_permission(aa.role, p.key) and aa.role <> 'ACCOUNTANT'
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
    where private.role_allows_permission(access.role, p_permission_key) and (access.role <> 'ACCOUNTANT' or (p_permission_key in ('finance.view','finance.accounting.export')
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

commit;
