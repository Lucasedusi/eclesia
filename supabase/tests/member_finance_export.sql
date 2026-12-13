-- Local, synthetic and rolled back. Never run the fixture against a shared project.
begin;
\ir finance_fixture.sql
insert into public.members(id,church_id,congregation_id,full_name,member_code) values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Finance test','FIN001'),
 ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','Other unit','FIN002'),
 ('50000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','Other church','FIN003');

insert into public.financial_categories(id,church_id,name,category_type) values
 ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Income','INCOME'),
 ('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','Expense','EXPENSE'),
 ('60000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','Hidden','INCOME');
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000002',id,'ALLOW' from public.permissions
where key='members.view_basic' and deleted_at is null;

insert into public.financial_transactions(
  church_id,congregation_id,member_id,category_id,category_name,transaction_type,amount,transaction_date,status,deleted_at
)
select '20000000-0000-4000-8000-000000000001',
  case when n=501 then '30000000-0000-4000-8000-000000000002' else '30000000-0000-4000-8000-000000000001' end::uuid,
  '50000000-0000-4000-8000-000000000001',
  case when n=1 then '60000000-0000-4000-8000-000000000002' else '60000000-0000-4000-8000-000000000001' end::uuid,
  case when n=1 then 'Historical expense' end,case when n=1 then 'EXPENSE' else 'INCOME' end,
  case when n=1 then 1.13 else 0.01 end,case when n<4 then date '2026-10-01' else date '2026-10-02' end,
  case n when 2 then 'CANCELLED' when 3 then 'DRAFT' else 'CONFIRMED' end,
  case when n=502 then now() end
from generate_series(1,502) n;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare
  c uuid := '20000000-0000-4000-8000-000000000001';
  m uuid := '50000000-0000-4000-8000-000000000001';
  fn regprocedure := 'public.get_member_finance_export(uuid,uuid,jsonb,boolean,boolean)';
  r jsonb;
begin
  assert not has_function_privilege('anon',fn,'execute') and not has_function_privilege('service_role',fn,'execute');
  assert (select not prosecdef and provolatile='s' and 'search_path=""'=any(proconfig) from pg_proc where oid=fn);
  r:=public.get_member_finance_export(c,m,'{}',false,false);
  assert r->>'total'='501' and jsonb_array_length(r->'items')=501;
  assert (select sum((v->>'amountCents')::int)=613 from jsonb_array_elements(r->'items') v);
  r:=public.get_member_finance_export(c,m,'{}',true,true);
  assert r->>'total'='498';
  r:=public.get_member_finance_export(c,m,'{"categoryId":"60000000-0000-4000-8000-000000000002"}',false,false);
  assert r->>'category'='Expense' and r#>>'{items,0,category}'='Historical expense';
  r:=public.get_member_finance_export(c,m,'{"dateFrom":"2026-11-01","categoryId":"60000000-0000-4000-8000-000000000002"}',false,false);
  assert r->>'category'='Expense' and r->>'total'='0';
  begin
    perform public.get_member_finance_export(c,m,'{"categoryId":"60000000-0000-4000-8000-000000000003"}',false,false);
    raise exception 'unavailable category accepted';
  exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise; end if; end;
  begin
    perform public.get_member_finance_export(c,m,'{"dateFrom":"2026-11-01","dateTo":"2026-10-01"}',false,false);
    raise exception 'invalid range accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.get_member_finance_export('20000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000003','{}',false,false);
    raise exception 'wrong church accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$
begin
  perform public.get_member_finance_export('20000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001','{}',false,false);
  raise exception 'view without export permission accepted';
exception when insufficient_privilege then null;
end $$;
reset role;
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000002',id,'ALLOW' from public.permissions
where key in ('members.view_full','members.export') and deleted_at is null;
set local role authenticated;
do $$
declare c uuid := '20000000-0000-4000-8000-000000000001';
begin
  assert public.get_member_finance_export(c,'50000000-0000-4000-8000-000000000001','{}',false,false)->>'total'='500';
  begin
    perform public.get_member_finance_export(c,'50000000-0000-4000-8000-000000000002','{}',false,false);
    raise exception 'wrong scope accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Enforce the same upper bound as the full export, without partial totals.
insert into public.financial_transactions(
  church_id,congregation_id,member_id,category_id,transaction_type,amount,transaction_date,status
)
select '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
  'INCOME',0.01,date '2026-10-03','CONFIRMED'
from generate_series(1,9499);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
begin
  assert jsonb_array_length(public.get_member_finance_export('20000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001','{}',false,false)->'items')=10000;
end $$;
reset role;
insert into public.financial_transactions(
  church_id,congregation_id,member_id,category_id,transaction_type,amount,transaction_date,status
) values ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
  'INCOME',0.01,date '2026-10-03','CONFIRMED');
set local role authenticated;
do $$
begin
  perform public.get_member_finance_export('20000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001','{}',false,false);
  raise exception 'partial export accepted';
exception when raise_exception then if sqlerrm<>'TOO_LARGE' then raise; end if;
end $$;
reset role;
rollback;
