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
select '40000000-0000-4000-8000-000000000004',id,'ALLOW' from public.permissions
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
  r jsonb; page_two jsonb;
begin
  assert not has_function_privilege('anon','public.get_member_finance_page(uuid,uuid,jsonb,integer,boolean)','execute');
  assert not (select prosecdef from pg_proc where oid='public.get_member_finance_page(uuid,uuid,jsonb,integer,boolean)'::regprocedure);
  r:=public.get_member_finance_page(c,m,'{}',1,false);
  assert (r->>'total')::int=501 and jsonb_array_length(r->'items')=20 and jsonb_array_length(r->'categories')=2;
  assert r->'summary'='{"incomeCents":498,"expenseCents":113,"cancelledCents":1,"pendingCents":1}'::jsonb;
  page_two:=public.get_member_finance_page(c,m,'{}',2,false);
  assert page_two->'summary'=r->'summary';
  assert not exists(select from jsonb_array_elements(r->'items') a join jsonb_array_elements(page_two->'items') b on a->>'id'=b->>'id');
  assert (r#>>'{items,19,id}')::uuid > (page_two#>>'{items,0,id}')::uuid;
  r:=public.get_member_finance_page(c,m,'{}',999,false);
  assert r->>'page'='26' and jsonb_array_length(r->'items')=1;
  r:=public.get_member_finance_page(c,m,'{"dateFrom":"2026-10-01","dateTo":"2026-10-01","categoryId":"60000000-0000-4000-8000-000000000002"}',1,false);
  assert r->>'total'='1' and r#>>'{items,0,category}'='Historical expense' and (r#>>'{summary,expenseCents}')::int=113;
  r:=public.get_member_finance_page(c,m,'{"dateTo":"2026-10-01"}',1,true);
  assert r->>'total'='2' and (r#>>'{summary,expenseCents}')::int=0 and (r#>>'{summary,cancelledCents}')::int=1;
  r:=public.get_member_finance_page(c,m,'{"dateFrom":"2026-10-03"}',99,false);
  assert r->>'total'='0' and r->>'page'='1' and r->'items'='[]'::jsonb;
  begin
    perform public.get_member_finance_page(c,m,'{"dateFrom":"2026-11-01","dateTo":"2026-10-01"}',1,false);
    raise exception 'reversed dates accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.get_member_finance_page(c,m,'{"categoryId":"60000000-0000-4000-8000-000000000003"}',1,false);
    raise exception 'foreign category accepted';
  exception when raise_exception then if sqlerrm<>'NOT_FOUND' then raise; end if; end;
  begin
    perform public.get_member_finance_page('20000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000003','{}',1,false);
    raise exception 'foreign church accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
  r:=public.get_member_finance_page(c,m,'{}',1,false);
  assert r->>'total'='500' and (r#>>'{summary,incomeCents}')::int=497, 'other unit excluded';
  begin
    perform public.get_member_finance_page(c,'50000000-0000-4000-8000-000000000002','{}',1,false);
    raise exception 'out-of-scope member accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.user_permission_overrides o set effect='DENY'
from public.permissions p where p.id=o.permission_id and p.key='finance.view'
and o.access_id='40000000-0000-4000-8000-000000000004';
set local role authenticated;
do $$
begin
  perform public.get_member_finance_page('20000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001','{}',1,false);
  raise exception 'revoked permission accepted';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Enforce the same upper bound as the full export, without partial totals.
insert into public.financial_transactions(
  church_id,congregation_id,member_id,category_id,transaction_type,amount,transaction_date,status
)
select '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
  'INCOME',0.01,date '2026-10-03','CONFIRMED'
from generate_series(1,9500);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
begin
  perform public.get_member_finance_page('20000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001','{}',1,false);
  raise exception 'partial summary accepted';
exception when raise_exception then if sqlerrm<>'TOO_LARGE' then raise; end if;
end $$;
reset role;
rollback;
