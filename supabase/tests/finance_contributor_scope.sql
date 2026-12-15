-- Disposable finance lab only. No changes survive this transaction.
begin;
\ir finance_fixture.sql
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  u constant uuid := '30000000-0000-4000-8000-000000000001';
  h constant uuid := '30000000-0000-4000-8000-000000000002';
  admin_id constant text := '10000000-0000-4000-8000-000000000001';
  operator_id constant text := '10000000-0000-4000-8000-000000000002';
  access_id_local constant uuid := '40000000-0000-4000-8000-000000000002';
  local_member uuid := gen_random_uuid();
  other_member uuid := gen_random_uuid();
  posted jsonb;
  method uuid; dept uuid; category uuid; box uuid; body jsonb; first_page jsonb; second_page jsonb;
begin
  insert into public.members(id, church_id, congregation_id, full_name, member_code)
  values (local_member,c,u,'Mária de Souza Silva','LOCAL10'),(other_member,c,h,'Maria de Souza Silva','OUTRA10');
  insert into public.members(church_id,congregation_id,full_name,member_code)
    select c,h,'Maria Teste', 'EXEMPLO'||i from generate_series(1,25) i;
  insert into public.user_permission_overrides(access_id,permission_id,effect)
    select access_id_local,id,'ALLOW' from public.permissions where key='finance.contributors.lookup' and deleted_at is null;
  perform set_config('request.jwt.claim.sub',admin_id,true);
  method:=(public.save_finance_catalog(c,jsonb_build_object('entity','PAYMENT_METHOD','congregationId',u,'name','Dinheiro','kind','CASH'))->>'id')::uuid;
  dept:=(public.save_finance_catalog(c,jsonb_build_object('entity','DEPARTMENT','congregationId',u,'name','Tesouraria','effectiveMonth','2026-10','reason','Teste local','participatesInBase',true))->>'id')::uuid;
  category:=(public.save_finance_catalog(c,jsonb_build_object('entity','CATEGORY','congregationId',u,'name','Oferta','direction','INCOME'))->>'id')::uuid;
  box:=(public.save_finance_catalog(c,jsonb_build_object('entity','CASHBOX','congregationId',u,'name','Caixa','kind','CASH','openingDate','2026-10-01','openingCents',0,'paymentMethodIds',jsonb_build_array(method)))->>'id')::uuid;
  body:=jsonb_build_object('kind','RECORD','congregationId',u,'mode','SINGLE','direction','INCOME','date','2026-10-01',
    'cashboxId',box,'paymentMethodId',method,'contributor',jsonb_build_object('kind','MEMBER','memberId',other_member),
    'items',jsonb_build_array(jsonb_build_object('categoryId',category,'departmentId',dept,'amountCents',101)));
  perform set_config('request.jwt.claim.sub',operator_id,true);
  execute 'set local role authenticated';
  begin
    perform public.execute_finance_command(c,body||jsonb_build_object('operationKey',gen_random_uuid()));
    raise exception 'Nonlocal member accepted';
  exception when insufficient_privilege then null; end;
  posted:=public.execute_finance_command(c,jsonb_set(body,'{contributor,memberId}',to_jsonb(local_member))||jsonb_build_object('operationKey',gen_random_uuid()));
  if not private.can_access_finance_unit(c,u,'finance.transactions.update') then raise exception 'Missing fixture edit permission'; end if;
  begin
    perform public.execute_finance_command(c,jsonb_build_object(
      'kind','CORRECT_TRANSACTION','congregationId',u,'id',posted#>>'{transactionIds,0}',
      'operationKey',gen_random_uuid(),'expectedRevision',1,'reason','Correção teste local',
      'replacement',jsonb_build_object('direction','INCOME','date','2026-10-01','paymentMethodId',method,
        'cashboxId',box,'item',body#>'{items,0}','contributor',body->'contributor')));
    raise exception 'Nonlocal reassignment accepted';
  exception when insufficient_privilege then null; end;
  if public.lookup_finance_contributors(c,u,'MEMBER_CODE','OUTRA10') <> '[]'::jsonb then raise exception 'Nonlocal code'; end if;
  first_page:=public.lookup_finance_contributor_page(c,u,'NAME','silva Maria',null,1);
  if jsonb_array_length(first_page->'items')<>1 or first_page#>>'{items,0,id}'<>local_member::text then raise exception 'Unit scope'; end if;
  begin
    perform public.lookup_finance_contributor_page(c,u,'NAME','Maria',h,1);
    raise exception 'Nonadmin filter';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',admin_id,true);
  perform public.execute_finance_command(c,body||jsonb_build_object('operationKey',gen_random_uuid()));
  first_page:=public.lookup_finance_contributor_page(c,u,'NAME','Maria   Silva',null,1);
  if jsonb_array_length(first_page->'items')<>2 or first_page#>>'{items,0,id}'<>local_member::text then raise exception 'Local tie-break'; end if;
  first_page:=public.lookup_finance_contributor_page(c,u,'NAME','Maria',h,1);
  second_page:=public.lookup_finance_contributor_page(c,u,'NAME','Maria',h,2);
  if jsonb_array_length(first_page->'items')<>5 or first_page->>'hasMore'<>'true'
    or exists(select from jsonb_array_elements(first_page->'items') a join jsonb_array_elements(second_page->'items') b on a->>'id'=b->>'id')
    or jsonb_array_length(public.lookup_finance_contributor_page(c,u,'NAME','Maria',h,6)->'items')<>1
    or public.lookup_finance_contributor_page(c,u,'NAME','Maria',h,6)->>'hasMore'<>'false'
    then raise exception 'Filtering or pagination'; end if;
  execute 'reset role';
  if (select count(*) from public.financial_transactions where church_id=c and congregation_id=u)<>2
    or not exists(select from public.financial_transactions where church_id=c and congregation_id=u
      and id=(posted#>>'{transactionIds,0}')::uuid and revision=1 and member_id=local_member)
    then raise exception 'Unexpected writes'; end if;
  update public.financial_payment_methods set requires_reference=true where id=method and church_id=c;
  if public.get_finance_entry_catalogs(c,u)#>>'{paymentMethods,0,requiresReference}' is distinct from 'true' then raise exception 'Missing payment rule'; end if;
  update public.user_church_access set access_scope='CHURCH',congregation_id=null where id=access_id_local;
  perform public.assign_finance_operator(c,u,access_id_local,u);
  perform set_config('request.jwt.claim.sub',operator_id,true);
  execute 'set local role authenticated';
  if jsonb_array_length(public.lookup_finance_contributors(c,u,'NAME','Maria'))<>1 then raise exception 'Operational assignment'; end if;
  begin
    perform public.lookup_finance_contributor_page(c,h,'NAME','Maria',null,1);
    raise exception 'Wrong operating unit';
  exception when insufficient_privilege then null; end;
  execute 'reset role';
  update public.user_permission_overrides set effect='DENY' where access_id=access_id_local and permission_id in (select id from public.permissions where key='finance.contributors.lookup');
  execute 'set local role authenticated';
  begin
    perform public.lookup_finance_contributor_page(c,u,'NAME','Maria',null,1);
    raise exception 'Revocation ignored';
  exception when insufficient_privilege then null; end;
  if has_function_privilege('anon','public.lookup_finance_contributor_page(uuid,uuid,text,text,uuid,integer)','execute') then raise exception 'Unexpected anonymous access'; end if;
end $$;
rollback;
