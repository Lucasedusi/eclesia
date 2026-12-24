-- Local only. All identities come from the disposable fixture and are rolled back.
\set ON_ERROR_STOP on
begin;
set local plpgsql.check_asserts = on;
\ir finance_fixture.sql

do $$
declare
  k text;
begin
  assert to_regclass('public.church_assets') is not null, 'missing asset table';
  assert (select relrowsecurity from pg_class where oid='public.church_assets'::regclass);
  assert not has_table_privilege('anon','public.church_assets','select,insert,update,delete');
  assert not has_table_privilege('authenticated','public.church_assets','delete');
  assert not has_column_privilege('authenticated','public.church_assets','congregation_id','update');
  assert not has_column_privilege('authenticated','public.church_assets','church_id','update');
  assert not has_column_privilege('authenticated','public.church_assets','deleted_at','update');
  assert not has_column_privilege('authenticated','public.church_assets','asset_number','insert,update');
  assert not has_column_privilege('authenticated','public.church_assets','updated_by','update');
  assert not exists (select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private') and p.proname like '%church_asset%'
      and (has_function_privilege('anon',p.oid,'execute') or (n.nspname='public' and p.prosecdef)
        or not coalesce(p.proconfig @> array['search_path=""'],false)));
  foreach k in array array['assets.view','assets.manage','assets.reports.export'] loop
    assert (select count(*)=1 and bool_and(r.role='ADMIN') from public.role_permissions r
      join public.permissions p on p.id=r.permission_id where p.key=k and r.deleted_at is null
      and r.status='ACTIVE' and p.status='ACTIVE' and p.deleted_at is null);
    assert not private.scope_allows_permission('CONGREGATION',k);
    begin
      insert into public.user_permission_overrides(access_id,permission_id,effect)
        select '40000000-0000-4000-8000-000000000003',id,'ALLOW' from public.permissions where key=k;
      raise exception 'non-admin override accepted';
    exception when check_violation then null; end;
  end loop;
end $$;

set local role anon;
do $$ begin
  begin
    perform 1 from public.church_assets;
    raise exception 'anonymous read';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  other constant uuid := '20000000-0000-4000-8000-000000000002';
  a public.church_assets;
  page jsonb;
begin
  assert (select count(*)=3 from public.get_my_permissions(c) where permission_key like 'assets.%');
  insert into public.church_assets(church_id,category,name,quantity,unit_value)
    values (c,'FURNITURE','Cadeiras',30,120) returning * into a;
  assert a.asset_number=1 and a.revision=1 and a.congregation_id='30000000-0000-4000-8000-000000000002'
    and a.created_by=auth.uid() and a.updated_by=auth.uid();
  insert into public.church_assets(church_id,category,name,unit_value,is_estimated,serial_number)
    values (c,'MEDIA','Câmera',4800,true,'TEST-01');
  page := public.get_church_asset_page(c,'',null,1);
  assert (page->>'total')::int=2 and (page->>'units')::int=31 and (page->>'amount')::numeric=8400
    and jsonb_typeof(page->'amount')='string' and (page->>'hasEstimates')::boolean;
  page := public.get_church_asset_page(c,'','FURNITURE',1);
  assert (page->>'total')::int=1 and (page->>'units')::int=30 and (page->>'amount')::numeric=3600
    and not (page->>'hasEstimates')::boolean;
  assert (public.get_church_asset_page(c,'camera','MEDIA',1)->>'total')::int=1;
  assert (public.get_church_asset_page(c,'camera','FURNITURE',1)->>'total')::int=0;
  assert (public.get_church_asset_page(c,'%',null,1)->>'total')::int=0;
  assert public.get_church_asset_page(other,'',null,1) is null;
  update public.church_assets set unit_value=120.01,revision=2 where id=a.id and church_id=c;
  assert found;
  begin
    update public.church_assets set unit_value=1,revision=2 where id=a.id and church_id=c;
    raise exception 'stale update';
  exception when check_violation then null; end;
  assert not public.record_church_asset_export(c,a.id,1);
  assert not public.record_church_asset_export(other,a.id,2);
  assert public.record_church_asset_export(c,a.id,2);
  begin
    insert into public.church_assets(church_id,category,name,unit_value) values (other,'OTHER','Other',1);
    raise exception 'cross-tenant insert';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.church_assets(church_id,congregation_id,category,name,unit_value)
      values (c,'30000000-0000-4000-8000-000000000001','OTHER','Wrong unit',1);
    raise exception 'ordinary congregation insert';
  exception when insufficient_privilege then null; end;
  begin
    update public.church_assets set congregation_id='30000000-0000-4000-8000-000000000001' where id=a.id;
    raise exception 'switch headquarters';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Category combinations, identifiers with leading zeros, prices and pagination.
set local role authenticated;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  page jsonb;
  item jsonb;
  invalid record;
begin
  insert into public.church_assets(church_id,category,name,unit_value,location,water_account,energy_unit,land_area_m2,built_area_m2)
    values (c,'REAL_ESTATE','Casa A',340000,'Rua A','000111','000222',300,120),
           (c,'REAL_ESTATE','Casa B',320000,'Rua B','000333','000444',275,95);
  update public.church_assets set water_account='000555',revision=2 where church_id=c and name='Casa A';
  assert (select water_account='000333' from public.church_assets where church_id=c and name='Casa B');
  assert not exists (select from public.congregation_utility_accounts where church_id=c);
  insert into public.church_assets(church_id,category,name,unit_value,location,dimensions,land_area_m2,lot_number)
    values (c,'LAND','Lote',83000,'Zona rural','12 m de frente, 10 m de fundo',325.65,'012');
  assert (select dimensions='12 m de frente, 10 m de fundo' and land_area_m2=325.65 and lot_number='012'
    from public.church_assets where church_id=c and name='Lote');
  insert into public.church_assets(church_id,category,name,unit_value,license_plate,renavam)
    values (c,'VEHICLE','Veículo A',80000,'ABC1A23','123456789'),
           (c,'VEHICLE','Veículo B',30000,'DEF0001','00000000123');
  assert (select renavam='00123456789' from public.church_assets where church_id=c and name='Veículo A');
  begin
    insert into public.church_assets(church_id,category,name,unit_value,license_plate,renavam)
      values (c,'VEHICLE','Duplicado',1,'ABC1A23','00000000456');
    raise exception 'duplicate plate';
  exception when unique_violation then null; end;
  begin
    insert into public.church_assets(church_id,category,name,unit_value,license_plate,renavam)
      values (c,'VEHICLE','Duplicado',1,'ABC9999','00123456789');
    raise exception 'duplicate RENAVAM';
  exception when unique_violation then null; end;
  for invalid in select * from (values
    ('UNKNOWN',1,1,null,null,null,null),
    ('LAND',1,1,null,null,null,null),
    ('REAL_ESTATE',1,1,null,null,null,null),
    ('VEHICLE',1,1,null,'ABC1234',null,null),
    ('VEHICLE',1,1,null,null,'123456789',null),
    ('VEHICLE',1,1,null,'INVALID','123456789',null),
    ('VEHICLE',1,1,null,'AAA1234','abcd',null),
    ('TOOLS',2,1,'SERIES',null,null,null),
    ('MEDIA',2,1,null,null,null,null),
    ('SOUND',1,1,null,null,null,'000000'),
    ('OTHER',1,1,null,'AAA1234',null,null),
    ('FURNITURE',0,1,null,null,null,null),
    ('OTHER',1,0,null,null,null,null),
    ('OTHER',1,0.001,null,null,null,null),
    ('OTHER',1,'NaN'::numeric,null,null,null,null)
  ) t(category,qty,amount,serial,plate,registration,energy) loop
    begin
      insert into public.church_assets(church_id,category,name,quantity,unit_value,serial_number,license_plate,renavam,energy_unit)
        values (c,invalid.category,'Inválido',invalid.qty,invalid.amount,invalid.serial,invalid.plate,invalid.registration,invalid.energy);
      raise exception 'invalid category combination accepted %',invalid.category;
    exception when check_violation then null; end;
  end loop;
  begin
    update public.church_assets set category='OTHER',revision=2 where church_id=c and name='Veículo A';
    raise exception 'old vehicle fields retained';
  exception when check_violation then null; end;
  begin
    insert into public.church_assets(church_id,category,name,unit_value,acquired_on)
      values(c,'OTHER','Data inválida',1,current_date+2);
    raise exception 'future acquisition date';
  exception when check_violation then null; end;

  insert into public.church_assets(church_id,category,name,quantity,unit_value)
    values (c,'SOUND','Mesa',1,5),(c,'ELECTRONICS','TV',1,8),(c,'TOOLS','Chave',4,3);
  insert into public.church_assets(church_id,category,name,unit_value)
    select c,'OTHER','Nome repetido',0.01 from generate_series(1,21);
  page := public.get_church_asset_page(c,'','OTHER',1);
  assert jsonb_array_length(page->'items')=20 and (page->>'amount')::numeric=0.21;
  item := public.get_church_asset_page(c,'','OTHER',99);
  assert (item->>'page')::int=2 and jsonb_array_length(item->'items')=1;
  assert not exists (select from jsonb_array_elements(page->'items') f where f->>'id'=item#>>'{items,0,id}');
  page := public.get_church_asset_page(c);
  assert not (page->'items'->0 ?| array['renavam','water_account','waterAccount','serialNumber','notes','licensePlate']);
end $$;
reset role;

do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
begin
  assert (select count(*)=1 from public.audit_logs where church_id=c and module='assets' and action='EXPORT_ASSET_REPORT');
  assert (select count(*)=2 from public.audit_logs where church_id=c and module='assets' and action='ASSET_UPDATED');
  assert (select count(*) from public.audit_logs where church_id=c and module='assets' and action='ASSET_CREATED')
    = (select count(*) from public.church_assets where church_id=c);
  assert not exists(select from public.audit_logs where church_id=c and module='assets' and
    (actor_profile_id is distinct from auth.uid() or entity_id is null or
     num_nonnulls(entity_label,old_values,new_values,metadata)>0));
end $$;

-- Category exports include all pages, omit private fields and audit only the displayed version.
set local role authenticated;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  h constant uuid := '30000000-0000-4000-8000-000000000002';
  report jsonb;
begin
  assert public.get_church_asset_category_report('20000000-0000-4000-8000-000000000002',h,'OTHER') is null;
  assert public.get_church_asset_category_report(c,c,'OTHER') is null;
  report := public.get_church_asset_category_report(c,h,'OTHER');
  assert jsonb_array_length(report->'items')=21 and (report->>'units')::int=21
    and (report->>'amount')::numeric=0.21 and not (report->>'hasEstimates')::boolean;
  assert (select count(distinct item->>'assetNumber')=21 from jsonb_array_elements(report->'items') item);
  assert not (report->'items'->0 ?| array['id','renavam','water_account','serial_number','notes','license_plate']);
  assert not public.record_church_asset_category_export(c,h,'OTHER','csv',report->>'version');
  assert not public.record_church_asset_category_export(c,h,'MEDIA','pdf',report->>'version');
  assert not public.record_church_asset_category_export(c,c,'OTHER','pdf',report->>'version');
  assert public.record_church_asset_category_export(c,h,'OTHER','xlsx',report->>'version');
  update public.church_assets set revision=revision+1,unit_value=0.02
    where church_id=c and category='OTHER' and asset_number=(report#>>'{items,0,assetNumber}')::bigint;
  assert found;
  assert not public.record_church_asset_category_export(c,h,'OTHER','pdf',report->>'version');
  report := public.get_church_asset_category_report(c,h,'OTHER');
  assert (report->>'amount')::numeric=0.22;
  assert public.record_church_asset_category_export(c,h,'OTHER','pdf',report->>'version');
end $$;
reset role;
do $$ begin
  assert (select count(*)=2 and bool_and(metadata=jsonb_build_object('category','OTHER','format',metadata->>'format','asset_count',21))
    from public.audit_logs where module='assets' and action='EXPORT_ASSET_CATEGORY_REPORT'
    and church_id='20000000-0000-4000-8000-000000000001' and actor_profile_id=auth.uid());
end $$;

-- A different church has an independent numbering sequence and vehicle uniqueness.
insert into public.user_church_access(profile_id,church_id,role,access_scope,status)
values ('10000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000002','ADMIN','CHURCH','ACTIVE');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
set local role authenticated;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000002';
begin
  assert not exists(select from public.church_assets);
  insert into public.church_assets(church_id,category,name,unit_value,license_plate,renavam)
    values(c,'VEHICLE','Veículo C',1,'ABC1A23','00123456789');
  assert (select count(*)=1 and max(asset_number)=1 from public.church_assets);
end $$;
reset role;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  assert not exists(select from public.church_assets where church_id='20000000-0000-4000-8000-000000000002');
  update public.church_assets set revision=2 where church_id='20000000-0000-4000-8000-000000000002';
  assert not found;
end $$;
reset role;

-- Neither an administrator of a church without a headquarters nor a church-wide
-- secretary may use a different church's headquarters to register assets.
insert into public.churches(id,name) values ('20000000-0000-4000-8000-000000000003','No headquarters');
insert into public.user_church_access(profile_id,church_id,role,access_scope,status) values
  ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','ADMIN','CHURCH','ACTIVE'),
  ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','SECRETARY','CHURCH','ACTIVE');
set local role authenticated;
do $$
declare
  c uuid;
begin
  foreach c in array array['20000000-0000-4000-8000-000000000002'::uuid,'20000000-0000-4000-8000-000000000003'] loop
    assert public.get_church_asset_page(c) is null;
    assert not exists(select from public.church_assets where church_id=c);
    begin
      insert into public.church_assets(church_id,congregation_id,category,name,unit_value)
        values(c,'30000000-0000-4000-8000-000000000002','OTHER','Outside scope',10);
      raise exception 'insert without authorized headquarters';
    exception when insufficient_privilege then null; end;
  end loop;
end $$;
reset role;

-- A second role on the same auth session cannot inherit administrator privileges.
insert into auth.sessions(id,user_id,created_at,updated_at)
  values ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',now(),now());
insert into public.user_church_access(id,profile_id,church_id,role,access_scope,congregation_id,status)
  values ('40000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001','SECRETARY','CONGREGATION','30000000-0000-4000-8000-000000000001','ACTIVE');
insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000005','asset-accountant@example.invalid');
update public.profiles set status='ACTIVE' where id='10000000-0000-4000-8000-000000000005';
insert into public.user_church_access(id,profile_id,church_id,role,access_scope,congregation_id,status)
  values ('40000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000005',
    '20000000-0000-4000-8000-000000000001','ACCOUNTANT','CONGREGATION','30000000-0000-4000-8000-000000000002','ACTIVE');
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000001","session_id":"50000000-0000-4000-8000-000000000001"}';
set local role authenticated;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  asset uuid;
begin
  perform public.select_my_church_access('40000000-0000-4000-8000-000000000001');
  select id into strict asset from public.church_assets where church_id=c and asset_number=1;
  perform public.select_my_church_access('40000000-0000-4000-8000-000000000005');
  assert not public.has_permission(c,'assets.view');
  assert public.get_church_asset_page(c) is null;
  assert not exists(select from public.church_assets);
  assert not public.record_church_asset_export(c,asset,2);
  assert public.get_church_asset_category_report(c,'30000000-0000-4000-8000-000000000002','OTHER') is null;
  update public.church_assets set revision=3 where id=asset and church_id=c;
  assert not found;
  begin
    insert into public.church_assets(church_id,category,name,unit_value) values(c,'OTHER','Denied',1);
    raise exception 'non-admin insert';
  exception when insufficient_privilege then null; end;
  perform public.select_my_church_access('40000000-0000-4000-8000-000000000001');
  assert public.get_church_asset_page(c) is not null;
end $$;
reset role;

-- Denying management or export leaves read access intact. Denying view blocks all three.
insert into public.user_permission_overrides(access_id,permission_id,effect)
  select '40000000-0000-4000-8000-000000000001',id,'DENY' from public.permissions
  where key in ('assets.manage','assets.reports.export');
set local role authenticated;
do $$
declare
  a public.church_assets;
begin
  select * into strict a from public.church_assets where asset_number=1;
  assert not public.record_church_asset_export(a.church_id,a.id,a.revision);
  assert public.get_church_asset_category_report(a.church_id,a.congregation_id,'OTHER') is null;
  assert not public.record_church_asset_category_export(a.church_id,a.congregation_id,'OTHER','pdf','denied');
  update public.church_assets set revision=3 where id=a.id and church_id=a.church_id;
  assert not found;
end $$;
reset role;
update public.user_permission_overrides set deleted_at=now()
where access_id='40000000-0000-4000-8000-000000000001';
insert into public.user_permission_overrides(access_id,permission_id,effect)
  select '40000000-0000-4000-8000-000000000001',id,'DENY' from public.permissions where key='assets.view';
set local role authenticated;
do $$ begin
  assert not exists(select from public.church_assets);
  assert not exists(select from private.church_asset_scopes('assets.manage'));
  assert not exists(select from private.church_asset_scopes('assets.reports.export'));
end $$;
reset role;
set local request.jwt.claims='{}';
set local role authenticated;
do $$ begin
  for i in 2..5 loop
    perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-00000000000'||i,true);
    assert not exists(select from public.church_assets where church_id='20000000-0000-4000-8000-000000000001');
    assert public.get_church_asset_page('20000000-0000-4000-8000-000000000001') is null;
  end loop;
end $$;
reset role;
rollback;
