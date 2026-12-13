-- Fictitious documents only. Run against a disposable local project.
begin;
\ir finance_fixture.sql
set local statement_timeout='240s';
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
do $$
declare
 c uuid:='20000000-0000-4000-8000-000000000001';
 u uuid:='30000000-0000-4000-8000-000000000002';
 member uuid:=gen_random_uuid(); cat uuid:=gen_random_uuid();
 b uuid; boxes uuid[]; n int; d date:='2027-01-01'; opts jsonb; r jsonb; summary jsonb;
begin
 insert into public.members(id,church_id,congregation_id,full_name,member_code) values(member,c,u,'Fictício','F500');
 insert into public.financial_categories(id,church_id,name,category_type) values(cat,c,'Doações','INCOME');
 insert into public.financial_cashboxes(church_id,congregation_id,cashbox_type,name,opening_date)
   select c,u,'CASH','Caixa '||i,'2026-01-01' from generate_series(1,103) i;
 select array_agg(id order by id) into boxes from public.financial_cashboxes where church_id=c and congregation_id=u;
 b:=boxes[1];
 execute 'set local role authenticated';
 assert cardinality(boxes)=103;
 perform public.get_finance_daily_report_for_boxes(c,d,boxes[1:102],true,true);
 perform public.get_finance_daily_report_for_boxes(c,d,boxes,true,true);
 execute 'reset role';
 foreach n in array array[0,20,21,500,501,1001,9998,9999,10000,10001] loop
   with added as (
     insert into public.financial_transactions(church_id,congregation_id,cashbox_id,category_id,category_name,
        member_id,contributor_kind,transaction_date,transaction_type,status,amount)
     select c,u,b,cat,'Doações',member,'MEMBER',d,'INCOME','CONFIRMED',1.13 from generate_series(1,n)
     returning id
   )
   insert into public.financial_ledger_entries(church_id,congregation_id,cashbox_id,transaction_id,entry_kind,amount,financial_date)
     select c,u,b,id,'TRANSACTION',1.13,d from added;
   execute 'set local role authenticated';
   opts:=jsonb_build_object('month',to_char(d,'YYYY-MM'),'type','SYNTHETIC');
   summary:=public.get_finance_report(c,u,opts)->'summary';
   assert (summary->>'incomeCents')::numeric=n*113;
   r:=public.get_finance_informative_report(c,u,jsonb_build_object('type','INFORMATIVE','startMonth','2027-01',
     'endMonth',opts->>'month','includePrebend',false,'includeTransfer',false));
   assert r#>'{months,-1,summary}'=summary,'monthly mismatch';
   begin
     r:=public.get_finance_report(c,u,opts||'{"type":"ANALYTIC"}');
     assert n<=9998 and jsonb_array_length(r->'rows')=n;
   exception when raise_exception then
     if n<=9998 or sqlerrm<>'REPORT_TOO_LARGE' then raise; end if;
   end;
   opts:=jsonb_build_object('type','CATEGORY','direction','INCOME','dateFrom',d,'dateTo',d,
     'categoryIds',jsonb_build_array(cat),'presentation','SUMMARY');
   r:=public.get_finance_category_report(c,u,opts);
   assert (r->>'count')::int=n and (r->>'totalCents')::numeric=n*113;
   begin
     r:=public.get_finance_category_report(c,u,opts||'{"presentation":"DETAILED"}');
     assert n<=10000 and jsonb_array_length(r->'rows')=n;
   exception when raise_exception then
     if n<=10000 or sqlerrm<>'REPORT_TOO_LARGE' then raise; end if;
   end;
   begin
     r:=public.get_member_finance_export(c,member,jsonb_build_object('dateFrom',d,'dateTo',d),false,false);
     assert n<=10000 and jsonb_array_length(r->'items')=n;
   exception when raise_exception then
     if n<=10000 or sqlerrm<>'TOO_LARGE' then raise; end if;
   end;
   r:=public.get_finance_daily_report_for_boxes(c,d,boxes,true,true);
   assert jsonb_array_length(jsonb_path_query_array(r,'$.boxes[*].categories[*].items[*]'))=n;
   r:=public.get_finance_daily_report_for_boxes(c,d,boxes,false,true);
   assert coalesce((select sum((v->>'income')::numeric) from jsonb_array_elements(r->'boxes') v),0)=n*113;
   execute 'reset role';
   d:=(d+interval '1 month')::date;
 end loop;
 -- A missing movement must block the new projection, even in the middle of a period.
 insert into public.financial_transactions(church_id,congregation_id,cashbox_id,category_id,category_name,
   member_id,contributor_kind,transaction_date,transaction_type,status,amount)
 values(c,u,b,cat,'Doações',member,'MEMBER','2027-02-01','INCOME','CONFIRMED',1.14);
 execute 'set local role authenticated';
 begin
   perform public.get_finance_informative_report(c,u,'{"type":"INFORMATIVE","startMonth":"2027-01","endMonth":"2027-03","includePrebend":false,"includeTransfer":false}');
   raise exception 'unreconciled report accepted';
 exception when raise_exception then
   if sqlerrm<>'REPORT_RECONCILIATION_REQUIRED' then raise; end if;
 end;
end $$;
rollback;
