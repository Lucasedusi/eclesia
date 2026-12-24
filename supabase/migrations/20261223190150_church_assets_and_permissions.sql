begin;
set local lock_timeout = '3s';

-- Apply the same limits to role grants, overrides and the selected session.
create or replace function private.role_allows_permission(p_role text, p_key text)
returns boolean language sql immutable strict security invoker set search_path = '' as $$
  select case
    when p_key like 'assets.%' then p_role = 'ADMIN'
    when p_role = 'VIEWER' then p_key ~ '[.]view(_|$)'
    when p_role = 'TREASURER' then p_key not like 'events.%'
    when p_role in ('LEADER','MINISTRY_LEADER') then false
    else true
  end;
$$;

create or replace function private.scope_allows_permission(p_scope text, p_key text)
returns boolean language sql immutable strict security invoker set search_path = '' as $$
  select p_scope = 'CHURCH' or (
    p_key not like 'assets.%' and p_key not like 'events.%' and p_key not like 'users.%'
    and p_key not in ('church.update','settings.update','audit.view','regions.manage',
      'positions.manage','documents.manage','finance.settings.manage')
  );
$$;

insert into public.permissions (key, name, description, module, action, is_sensitive, status)
values
  ('assets.view', 'Consultar bens', 'Consultar o patrimônio da Catedral', 'assets', 'view', true, 'ACTIVE'),
  ('assets.manage', 'Cadastrar e editar bens', 'Cadastrar e editar o patrimônio da Catedral', 'assets', 'manage', true, 'ACTIVE'),
  ('assets.reports.export', 'Emitir ficha em PDF', 'Gerar a ficha individual de um bem da Catedral', 'assets', 'export', true, 'ACTIVE');

insert into public.role_permissions (role,permission_id,status)
select 'ADMIN',id,'ACTIVE' from public.permissions
where key in ('assets.view','assets.manage','assets.reports.export') and deleted_at is null;

create table public.church_assets (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete restrict,
  congregation_id uuid not null,
  -- Replaced inside the insert trigger, never writable by an application role.
  asset_number bigint not null default 0 check (asset_number > 0),
  category text not null check (category in (
    'REAL_ESTATE','VEHICLE','LAND','SOUND','MEDIA','ELECTRONICS','TOOLS','FURNITURE','OTHER'
  )),
  name varchar(160) not null check (name = btrim(name) and name ~ '[^[:space:]]'),
  quantity integer not null default 1 check (quantity > 0),
  -- Validate before rounding. A numeric(14,2) column alone would round a third decimal.
  unit_value numeric not null check (unit_value > 0 and unit_value < 1000000000000 and unit_value = round(unit_value,2)),
  is_estimated boolean not null default false,
  location varchar(300),
  acquired_on date,
  notes varchar(1000),
  land_area_m2 numeric(14,2),
  built_area_m2 numeric(14,2),
  dimensions varchar(160),
  registry_number varchar(80),
  block_number varchar(40),
  lot_number varchar(40),
  water_account varchar(64),
  energy_unit varchar(64),
  license_plate varchar(7),
  renavam varchar(11),
  vehicle_year smallint,
  brand varchar(100),
  model varchar(100),
  serial_number varchar(120),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_by uuid not null default auth.uid() references public.profiles(id),
  deleted_by uuid references public.profiles(id),
  unique (church_id, asset_number),
  foreign key (church_id, congregation_id) references public.congregations(church_id,id) on delete restrict,
  constraint church_assets_group check (
    quantity = 1 or (category in ('FURNITURE','TOOLS') and serial_number is null)
  ),
  constraint church_assets_property check (
    case when category in ('LAND','REAL_ESTATE')
      then location is not null and location ~ '[^[:space:]]'
      else num_nonnulls(land_area_m2,dimensions,registry_number) = 0 end
    and (category = 'LAND' or num_nonnulls(block_number,lot_number) = 0)
    and (category = 'REAL_ESTATE' or num_nonnulls(built_area_m2,water_account,energy_unit) = 0)
    and (land_area_m2 is null or (land_area_m2 > 0 and land_area_m2 < 1000000000000))
    and (built_area_m2 is null or (built_area_m2 > 0 and built_area_m2 < 1000000000000))
  ),
  constraint church_assets_vehicle check (
    case when category = 'VEHICLE' then
      license_plate is not null and license_plate ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'
      and renavam is not null and renavam ~ '^[0-9]{11}$'
      and (vehicle_year is null or vehicle_year between 1000 and 9999)
    else num_nonnulls(license_plate,renavam,vehicle_year) = 0 end
  ),
  constraint church_assets_equipment check (
    (category in ('VEHICLE','SOUND','MEDIA','ELECTRONICS','TOOLS') or num_nonnulls(brand,model) = 0)
    and (category in ('SOUND','MEDIA','ELECTRONICS','TOOLS') or serial_number is null)
  ),
  check ((deleted_at is null) = (deleted_by is null))
);

create unique index church_assets_plate_idx on public.church_assets(church_id,license_plate)
  where deleted_at is null and license_plate is not null;
create unique index church_assets_renavam_idx on public.church_assets(church_id,renavam)
  where deleted_at is null and renavam is not null;
create index church_assets_list_idx on public.church_assets
  (church_id,congregation_id,name collate pg_catalog."pt-BR-x-icu",id);
create index church_assets_created_by_idx on public.church_assets(created_by);
create index church_assets_updated_by_idx on public.church_assets(updated_by);
create index church_assets_deleted_by_idx on public.church_assets(deleted_by);

alter table public.church_assets enable row level security;
revoke all on public.church_assets from public, anon, authenticated, service_role;
grant select on public.church_assets to authenticated;
grant insert (church_id,congregation_id,category,name,quantity,unit_value,is_estimated,location,acquired_on,notes,
  land_area_m2,built_area_m2,dimensions,registry_number,block_number,lot_number,water_account,energy_unit,
  license_plate,renavam,vehicle_year,brand,model,serial_number) on public.church_assets to authenticated;
grant update (revision,category,name,quantity,unit_value,is_estimated,location,acquired_on,notes,
  land_area_m2,built_area_m2,dimensions,registry_number,block_number,lot_number,water_account,energy_unit,
  license_plate,renavam,vehicle_year,brand,model,serial_number) on public.church_assets to authenticated;

-- Resolve authorization as a set once per statement. Read the selected membership
-- and headquarters independently of organization.view and its congregation RLS.
create function private.church_asset_scopes(p_permission text)
returns table (church_id uuid, congregation_id uuid)
language sql stable security definer set search_path = '' rows 4 as $$
  select a.church_id, c.id
  from public.user_church_access a
  join public.congregations c on c.church_id = a.church_id
    and c.is_headquarters and c.status='ACTIVE' and c.deleted_at is null
  where a.profile_id=(select auth.uid()) and a.status='ACTIVE' and a.deleted_at is null
    and a.role='ADMIN' and a.access_scope='CHURCH'
    and a.id=private.selected_church_access_id(a.church_id)
    and p_permission in ('assets.view','assets.manage','assets.reports.export')
    and private.access_has_permission(a.id,'assets.view')
    and (p_permission='assets.view' or private.access_has_permission(a.id,p_permission));
$$;
revoke all on function private.church_asset_scopes(text) from public,anon,authenticated,service_role;
grant execute on function private.church_asset_scopes(text) to authenticated;

create policy church_assets_read on public.church_assets for select to authenticated
using (deleted_at is null and (church_id,congregation_id) in (
  select church_id,congregation_id from private.church_asset_scopes('assets.view')
));
create policy church_assets_insert on public.church_assets for insert to authenticated
with check (deleted_at is null and (church_id,congregation_id) in (
  select church_id,congregation_id from private.church_asset_scopes('assets.manage')
));
create policy church_assets_update on public.church_assets for update to authenticated
using (deleted_at is null and (church_id,congregation_id) in (
  select church_id,congregation_id from private.church_asset_scopes('assets.manage')
))
with check (deleted_at is null and (church_id,congregation_id) in (
  select church_id,congregation_id from private.church_asset_scopes('assets.manage')
));

-- The number includes archived records, which are deliberately hidden by RLS.
-- Serialize just the allocation for this church and keep the unique index as a backstop.
create function private.prepare_church_asset()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  headquarters uuid;
  actor uuid := auth.uid();
begin
  select s.congregation_id into headquarters from private.church_asset_scopes('assets.manage') s
    where s.church_id=new.church_id;
  if actor is null or headquarters is null or new.deleted_at is not null
    or (new.congregation_id is not null and new.congregation_id <> headquarters) then
    raise insufficient_privilege;
  end if;
  if tg_op='INSERT' then
    new.congregation_id := headquarters;
    new.created_by := actor;
    new.revision := 1;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('church_assets:'||new.church_id::text,0));
    select coalesce(max(a.asset_number),0)+1 into new.asset_number
      from public.church_assets a where a.church_id=new.church_id;
  else
    if (new.id,new.church_id,new.congregation_id,new.asset_number,new.created_by,new.created_at)
      is distinct from (old.id,old.church_id,old.congregation_id,old.asset_number,old.created_by,old.created_at)
      or old.deleted_at is not null then raise insufficient_privilege; end if;
    if new.revision is distinct from old.revision + 1 then
      raise check_violation using message='ASSET_REVISION_CONFLICT';
    end if;
  end if;
  new.updated_by := actor;
  new.updated_at := statement_timestamp();
  if new.acquired_on is not null and (not isfinite(new.acquired_on)
    or new.acquired_on > (now() at time zone 'America/Sao_Paulo')::date) then
    raise check_violation using message='ASSET_ACQUISITION_DATE';
  end if;
  if new.renavam ~ '^[0-9]{9}$' then new.renavam := '00'||new.renavam; end if;
  return new;
end;
$$;
revoke all on function private.prepare_church_asset() from public,anon,authenticated,service_role;
create trigger prepare_church_asset before insert or update on public.church_assets
for each row execute function private.prepare_church_asset();

-- Only committed, authorized row changes can produce these events.
create function private.audit_church_asset()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or new.updated_by is distinct from auth.uid() or new.deleted_at is not null
    or not exists (select from private.church_asset_scopes('assets.manage') s
      where s.church_id=new.church_id and s.congregation_id=new.congregation_id)
    then raise insufficient_privilege; end if;
  perform private.log_audit(
    p_church_id=>new.church_id, p_module=>'assets', p_entity_type=>'church_asset', p_entity_id=>new.id,
    p_action=>case when tg_op='INSERT' then 'ASSET_CREATED' else 'ASSET_UPDATED' end,
    p_description=>case when tg_op='INSERT' then 'Bem cadastrado.' else 'Bem atualizado.' end
  );
  return new;
end;
$$;
revoke all on function private.audit_church_asset() from public,anon,authenticated,service_role;
create trigger audit_church_asset after insert or update on public.church_assets
for each row execute function private.audit_church_asset();

-- Totals and the bounded page use the same snapshot. No document or utility
-- identifiers, free-form notes or serial numbers are included in the list.
create function public.get_church_asset_page(
  p_church_id uuid, p_search text default '', p_category text default null, p_page integer default 1
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  headquarters uuid;
  needle text := lower(extensions.unaccent(btrim(left(coalesce(p_search,''),160))));
  result jsonb;
begin
  select s.congregation_id into headquarters from private.church_asset_scopes('assets.view') s
    where s.church_id=p_church_id;
  if headquarters is null then return null; end if;
  with filtered as materialized (
    select a.id,a.asset_number,a.name,a.category,a.location,a.quantity,a.is_estimated,
      a.quantity*a.unit_value as amount
    from public.church_assets a
    where a.church_id=p_church_id and a.congregation_id=headquarters and a.deleted_at is null
      and (p_category is null or a.category=p_category)
      and (needle='' or strpos(lower(extensions.unaccent(a.name)),needle)>0)
  ), totals as (
    select count(*) as total,coalesce(sum(quantity),0) as units,coalesce(sum(amount),0) as amount,
      coalesce(bool_or(is_estimated),false) as estimates,
      least(greatest(p_page,1),greatest(1,(count(*)+19)/20)) as page from filtered
  )
  select jsonb_build_object(
    'headquartersId',headquarters,'total',t.total,'page',t.page,'units',t.units,
    'amount',t.amount::text,'hasEstimates',t.estimates,'items',array(
      select jsonb_build_object('id',f.id,'assetNumber',f.asset_number::text,'name',f.name,
        'category',f.category,'location',f.location,'quantity',f.quantity,
        'amount',f.amount::text,'isEstimated',f.is_estimated)
      from filtered f order by f.name collate pg_catalog."pt-BR-x-icu",f.id
      limit 20 offset ((t.page-1)*20)
    )
  ) into result from totals t;
  return result;
end;
$$;
revoke all on function public.get_church_asset_page(uuid,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.get_church_asset_page(uuid,text,text,integer) to authenticated;

-- Recheck the exact printable version before releasing a PDF. Keep the
-- general-purpose audit writer private and never accept caller-supplied metadata.
create function private.record_church_asset_export(p_church_id uuid, p_id uuid, p_revision integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  perform 1 from public.church_assets a
    join private.church_asset_scopes('assets.reports.export') s
      on s.church_id=a.church_id and s.congregation_id=a.congregation_id
    where a.church_id=p_church_id and a.id=p_id and a.revision=p_revision and a.deleted_at is null
    for share of a;
  if not found then return false; end if;
  perform private.log_audit(p_church_id=>p_church_id,p_module=>'assets',p_action=>'EXPORT_ASSET_REPORT',
    p_entity_type=>'church_asset',p_entity_id=>p_id,p_description=>'Ficha patrimonial emitida em PDF.');
  return true;
end;
$$;
revoke all on function private.record_church_asset_export(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.record_church_asset_export(uuid,uuid,integer) to authenticated;

create function public.record_church_asset_export(p_church_id uuid, p_id uuid, p_revision integer)
returns boolean language sql security invoker set search_path = '' as $$
  select private.record_church_asset_export(p_church_id,p_id,p_revision);
$$;
revoke all on function public.record_church_asset_export(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.record_church_asset_export(uuid,uuid,integer) to authenticated;

notify pgrst,'reload schema';
commit;
