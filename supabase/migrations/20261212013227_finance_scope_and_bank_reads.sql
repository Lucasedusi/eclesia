-- Fail fast instead of delaying traffic behind another schema change.
set local lock_timeout = '2s';

-- Resolve permissions once per active access and requested key. No state survives
-- the statement. Only the existing definer functions below can invoke this helper.
-- Keep private.can_access_finance_unit as the reference for point checks and writes.
create function private.finance_unit_grants(p_church uuid, p_keys text[])
returns table(church_id uuid, congregation_id uuid, permission_key text)
language sql stable security invoker set search_path = '' as $$
  with memberships as materialized (
    select a.id, a.church_id, a.access_scope, a.congregation_id,
           coalesce(op.congregation_id, a.congregation_id) as operating_unit,
           a.role = 'ADMIN' and a.access_scope = 'CHURCH' as church_admin
    from public.user_church_access a
    join public.churches ch on ch.id = a.church_id
      and ch.deleted_at is null and ch.status = 'ACTIVE'
    left join public.financial_operational_assignments op
      on op.church_id = a.church_id and op.access_id = a.id and op.deleted_at is null
    where a.profile_id = (select auth.uid()) and a.status = 'ACTIVE' and a.deleted_at is null
      and (p_church is null or a.church_id = p_church)
      and a.access_scope in ('CHURCH', 'CONGREGATION')
  ), permitted as materialized (
    select a.*, k.key
    from memberships a cross join unnest(p_keys) k(key)
    where private.access_has_permission(a.id, k.key)
      and (k.key <> 'finance.settings.manage' or a.church_admin)
  )
  select distinct a.church_id, c.id, a.key
  from permitted a
  join public.congregations c on c.church_id = a.church_id and c.deleted_at is null
    and (a.access_scope = 'CHURCH' or a.congregation_id = c.id)
  where a.key not in ('finance.transactions.create', 'finance.transactions.update',
                      'finance.transactions.cancel', 'finance.transfers.manage')
     or a.church_admin or a.operating_unit = c.id;
$$;
revoke all on function private.finance_unit_grants(uuid,text[]) from public, anon, authenticated, service_role;

-- Inactive (but not deleted) units retain historical reads as in the original
-- predicates. Active-only filtering belongs to the user-facing selector below.
create or replace function private.readable_finance_units()
returns table(church_id uuid, congregation_id uuid)
language sql stable security definer set search_path = '' rows 16 as $$
  select g.church_id, g.congregation_id
  from private.finance_unit_grants(null, array['finance.view']) g;
$$;

create or replace function private.bank_import_units()
returns table(church_id uuid, congregation_id uuid)
language sql stable security definer set search_path = '' rows 16 as $$
  select g.church_id, g.congregation_id
  from private.finance_unit_grants(null, array['finance.view','finance.transactions.create']) g
  group by g.church_id, g.congregation_id
  having bool_or(g.permission_key = 'finance.view')
     and bool_or(g.permission_key = 'finance.transactions.create');
$$;

create or replace function public.list_finance_units(p_church_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with units as (
    select g.church_id, g.congregation_id, array_agg(g.permission_key) as keys
    from private.finance_unit_grants(p_church_id, array[
      'finance.view', 'finance.transactions.create', 'finance.transactions.update',
      'finance.transactions.cancel', 'finance.transfers.manage', 'finance.statements.generate',
      'finance.settings.manage', 'finance.contributors.lookup'
    ]) g
    where p_church_id is not null and g.church_id = p_church_id
    group by g.church_id, g.congregation_id
    having bool_or(g.permission_key = 'finance.view')
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'isHeadquarters', c.is_headquarters,
    'capabilities', jsonb_build_object(
      'view', true,
      'create', 'finance.transactions.create' = any(u.keys),
      'update', 'finance.transactions.update' = any(u.keys),
      'cancel', 'finance.transactions.cancel' = any(u.keys),
      'transfer', 'finance.transfers.manage' = any(u.keys),
      'generateStatement', 'finance.statements.generate' = any(u.keys),
      'manageSettings', 'finance.settings.manage' = any(u.keys),
      'lookupContributors', 'finance.contributors.lookup' = any(u.keys)
    )) order by c.is_headquarters desc, c.name, c.id), '[]'::jsonb)
  from units u join public.congregations c on c.church_id = u.church_id and c.id = u.congregation_id
  where c.status = 'ACTIVE' and c.deleted_at is null;
$$;

-- Keep the original grants on replacement. Explicitly exclude anonymous callers.
revoke all on function private.readable_finance_units(), private.bank_import_units(),
  public.list_finance_units(uuid) from public, anon;
grant execute on function private.readable_finance_units(), private.bank_import_units(),
  public.list_finance_units(uuid) to authenticated;

-- Replace correlated checks by membership in the same per-statement scope.
alter policy finance_scoped_read on public.financial_categories using (
  deleted_at is null and church_id in (select u.church_id from private.readable_finance_units() u)
);
alter policy finance_scoped_read on public.financial_payment_methods using (
  deleted_at is null and church_id in (select u.church_id from private.readable_finance_units() u)
);
alter policy finance_scoped_read on public.financial_tithe_classifications using (
  deleted_at is null and church_id in (select u.church_id from private.readable_finance_units() u)
);
alter policy finance_scoped_read on public.financial_department_base_versions using (
  deleted_at is null and church_id in (select u.church_id from private.readable_finance_units() u)
);
alter policy finance_scoped_read on public.financial_departments using (
  deleted_at is null and (
    (congregation_id is null and church_id in (select u.church_id from private.readable_finance_units() u))
    or (church_id, congregation_id) in (select u.church_id, u.congregation_id from private.readable_finance_units() u)
  )
);
alter policy finance_scoped_read on public.financial_cashboxes using (
  deleted_at is null and (church_id, congregation_id) in (
    select u.church_id, u.congregation_id from private.readable_finance_units() u
  )
);
-- The cashbox SELECT policy above still applies to this invoker subquery.
alter policy finance_scoped_read on public.financial_cashbox_payment_methods using (
  deleted_at is null and (church_id, cashbox_id) in (
    select b.church_id, b.id from public.financial_cashboxes b where b.deleted_at is null
  )
);

-- One authenticated, consistent snapshot for filters and the entry editor.
-- No bank details, live balances or historical department rules in this DTO.
create function public.get_finance_entry_catalogs(p_church_id uuid, p_unit uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.can_access_finance_unit(p_church_id, p_unit, 'finance.view') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  return (
    with boxes as materialized (
      select b.id, b.name, b.status, b.cashbox_type
      from public.financial_cashboxes b
      where b.church_id = p_church_id and b.congregation_id = p_unit and b.deleted_at is null
    ), methods as (
      select l.cashbox_id, jsonb_agg(l.payment_method_id order by l.payment_method_id) as ids
      from public.financial_cashbox_payment_methods l
      join boxes b on b.id = l.cashbox_id
      where l.church_id = p_church_id and l.deleted_at is null
      group by l.cashbox_id
    )
    select jsonb_build_object(
      'departments', coalesce((
        select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'status', d.status) order by d.name, d.id)
        from public.financial_departments d
        where d.church_id = p_church_id and d.congregation_id is null and d.deleted_at is null
      ), '[]'::jsonb),
      'categories', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', c.id, 'name', c.name, 'status', c.status, 'direction', c.category_type,
          'departmentId', c.department_id, 'isTithe', c.is_tithe, 'isOffering', c.is_offering,
          'requiresPerson', c.requires_member, 'informativeRole', c.informative_role
        ) order by c.name, c.id)
        from public.financial_categories c where c.church_id = p_church_id and c.deleted_at is null
      ), '[]'::jsonb),
      'classifications', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', t.id, 'name', t.name, 'status', t.status, 'roleId', t.role_id
        ) order by t.name, t.id)
        from public.financial_tithe_classifications t where t.church_id = p_church_id and t.deleted_at is null
      ), '[]'::jsonb),
      'paymentMethods', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', m.id, 'name', m.name, 'status', m.status, 'kind', m.method_type
        ) order by m.name, m.id)
        from public.financial_payment_methods m where m.church_id = p_church_id and m.deleted_at is null
      ), '[]'::jsonb),
      'cashboxes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', b.id, 'name', b.name, 'status', b.status, 'kind', b.cashbox_type,
          'paymentMethodIds', coalesce(m.ids, '[]'::jsonb)
        ) order by b.name, b.id)
        from boxes b left join methods m on m.cashbox_id = b.id
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.get_finance_entry_catalogs(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_finance_entry_catalogs(uuid,uuid) to authenticated;
