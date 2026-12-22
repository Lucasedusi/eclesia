-- Local only. Exercise the real predicates and RLS under the authenticated role.
begin;
set local track_functions = 'all';
\ir finance_fixture.sql
insert into public.congregations(church_id,region_id,name)
select '20000000-0000-4000-8000-000000000001','25000000-0000-4000-8000-000000000001','Unit '||n
from generate_series(1,15) n;

do $$ begin
  assert not has_function_privilege('anon','public.get_finance_entry_catalogs(uuid,uuid)','EXECUTE');
  assert not has_function_privilege('authenticated','private.finance_unit_grants(uuid,text[])','EXECUTE');
  assert not has_function_privilege('anon','public.list_finance_units(uuid)','EXECUTE');
  assert not has_function_privilege('anon','private.bank_import_units()','EXECUTE');
  assert not (select prosecdef from pg_proc where oid='public.get_finance_entry_catalogs(uuid,uuid)'::regprocedure);
end $$;

-- Reference each unit and capability against the independent point authorization
-- check used by writes. Run for several users without changing the database session.
create function pg_temp.check_units() returns void language plpgsql as $$
declare
  church constant uuid := '20000000-0000-4000-8000-000000000001';
  other constant uuid := '20000000-0000-4000-8000-000000000002';
  units jsonb := public.list_finance_units(church);
  u uuid; item jsonb; cap record;
begin
  assert public.list_finance_units(null)='[]'::jsonb;
  assert public.list_finance_units(other)='[]'::jsonb;
  assert not exists(select from private.bank_import_units() g where g.church_id=other);
  foreach u in array array['30000000-0000-4000-8000-000000000001'::uuid,'30000000-0000-4000-8000-000000000002'::uuid] loop
    select x into item from jsonb_array_elements(units) x where x->>'id'=u::text;
    assert (item is not null) = private.can_access_finance_unit(church,u,'finance.view');
    assert (exists(select from private.readable_finance_units() g where g.church_id=church and g.congregation_id=u))
      = private.can_access_finance_unit(church,u,'finance.view');
    assert (exists(select from private.bank_import_units() g where g.church_id=church and g.congregation_id=u))
      = private.bank_import_access(church,u);
    if item is not null then
      for cap in select * from (values
        ('view','finance.view'),('create','finance.transactions.create'),('update','finance.transactions.update'),
        ('cancel','finance.transactions.cancel'),('transfer','finance.transfers.manage'),
        ('generateStatement','finance.statements.generate'),('manageSettings','finance.settings.manage'),
        ('lookupContributors','finance.contributors.lookup')) v(field,key)
      loop
        assert (item->'capabilities'->>cap.field)::boolean = private.can_access_finance_unit(church,u,cap.key);
      end loop;
    end if;
  end loop;
end $$;
grant execute on function pg_temp.check_units() to authenticated;

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  u constant uuid := '30000000-0000-4000-8000-000000000001';
  h constant uuid := '30000000-0000-4000-8000-000000000002';
  u_box uuid; method uuid; result jsonb; calls_before bigint; calls_used bigint;
begin
  select coalesce(sum(calls),0) into calls_before from pg_stat_xact_user_functions
    where schemaname='private' and funcname='access_has_permission';
  result:=public.list_finance_units(c);
  select coalesce(sum(calls),0)-calls_before into calls_used from pg_stat_xact_user_functions
    where schemaname='private' and funcname='access_has_permission';
  assert calls_used <= 8, 'permission checks scaled with congregation count';
  assert jsonb_array_length(result)=17 and result->0->>'id'=h::text;
  perform pg_temp.check_units();
  method:=(public.save_finance_catalog(c,jsonb_build_object('entity','PAYMENT_METHOD','congregationId',u,'name','Fixture','kind','PIX'))->>'id')::uuid;
  foreach u_box in array array[u,h] loop
    perform public.save_finance_catalog(c,jsonb_build_object(
      'entity','CASHBOX','congregationId',u_box,'name','Fixture '||u_box,'kind','BANK_ACCOUNT',
      'openingDate','2026-01-01','openingCents',0,'paymentMethodIds',jsonb_build_array(method)));
  end loop;
  result:=public.get_finance_entry_catalogs(c,u);
  assert jsonb_array_length(result->'cashboxes')=1;
  assert result#>>'{cashboxes,0,name}'='Fixture '||u;
  assert result#>'{cashboxes,0,paymentMethodIds}'=jsonb_build_array(method);
  assert not (result#>'{cashboxes,0}' ?| array['balanceCents','bankName','accountNumber','agency']);
  assert jsonb_typeof(result->'departments')='array' and jsonb_typeof(result->'categories')='array';
  assert jsonb_typeof(result->'classifications')='array' and jsonb_array_length(result->'paymentMethods')=1;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.check_units();
do $$ begin
  assert (select count(*) from public.financial_cashbox_payment_methods)=1;
  assert (select count(*) from public.financial_cashboxes)=1;
  begin
    perform public.get_finance_entry_catalogs('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002');
    raise exception 'another unit exposed';
  exception when insufficient_privilege then null; end;
  begin
    perform public.get_finance_entry_catalogs('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003');
    raise exception 'another tenant exposed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.user_permission_overrides set effect='DENY'
where access_id='40000000-0000-4000-8000-000000000002'
  and permission_id in (select id from public.permissions where key='finance.transactions.create');
set local role authenticated;
select pg_temp.check_units();
do $$ begin assert not exists(select from private.bank_import_units()); end $$;
reset role;
update public.user_church_access set role='ACCOUNTANT' where id='40000000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.check_units();
reset role;
update public.user_church_access set status='INACTIVE' where id='40000000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.check_units();
do $$ begin
  assert not exists(select from public.financial_payment_methods);
  assert not exists(select from public.financial_cashbox_payment_methods);
  assert not exists(select from public.financial_cashboxes);
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select pg_temp.check_units();
select set_config('request.jwt.claim.sub','',true);
select pg_temp.check_units();
rollback;
