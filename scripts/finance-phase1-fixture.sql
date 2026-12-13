-- Only from finance-phase1-local.mjs. The caller owns the transaction.
-- No active credentials for the 33 additional directory-only profiles.
do $$
declare
  church uuid := current_setting('phase1.church')::uuid;
  unit uuid := current_setting('phase1.unit')::uuid;
  region uuid;
  operator_access uuid;
  units uuid[];
  person uuid;
begin
  select region_id into strict region from public.congregations
    where church_id=church and id=unit and deleted_at is null;
  if (select count(*) from public.congregations where church_id=church) <> 2
     or (select count(*) from public.members where church_id=church) <> 1 then
    raise exception 'UNEXPECTED_FIXTURE';
  end if;
  insert into public.congregations(church_id,name,region_id,is_headquarters)
    select church,'Unidade de teste '||lpad(i::text,2,'0'),region,false
    from generate_series(3,38) i;
  select array_agg(id order by name,id) into units from public.congregations
    where church_id=church and deleted_at is null;
  insert into public.members(church_id,congregation_id,member_code,full_name)
    select church,units[1+(i-2)%38],'F'||lpad(i::text,5,'0'),'Cadastro simulado '||lpad(i::text,4,'0')
    from generate_series(2,3500) i;
  for i in 1..33 loop
    person := gen_random_uuid();
    insert into auth.users(id,email) values(person,'fase1-'||person||'@example.invalid');
    insert into public.profiles(id,full_name,status) values(person,'Perfil de teste '||i,'ACTIVE')
      on conflict(id) do update set status='ACTIVE';
    insert into public.user_church_access(profile_id,church_id,role,access_scope,congregation_id,status,accepted_at)
      values(person,church,'VIEWER','CONGREGATION',units[i],'ACTIVE',now());
  end loop;
  select id into strict operator_access from public.user_church_access
    where church_id=church and role='TREASURER' and access_scope='CHURCH' and deleted_at is null;
  perform set_config('request.jwt.claim.sub',current_setting('phase1.actor'),true);
  perform public.assign_finance_operator(church,unit,operator_access,unit);
end $$;

-- Create actual ledger rows and history through the business functions, sequentially.
set local role authenticated;
do $$
declare
  church uuid := current_setting('phase1.church')::uuid;
  unit uuid;
  box uuid;
  method uuid := current_setting('phase1.method')::uuid;
  direction text;
  who jsonb;
begin
  for unit in select (x->>'id')::uuid from jsonb_array_elements(public.list_finance_units(church)) x loop
    select id into box from public.financial_cashboxes
      where church_id=church and congregation_id=unit and cashbox_type='CASH' and deleted_at is null;
    if box is null then
      box := (public.save_finance_catalog(church,jsonb_build_object(
        'entity','CASHBOX','congregationId',unit,'name','Caixa de teste','kind','CASH',
        'openingDate','2026-01-01','openingCents',10000,'paymentMethodIds',jsonb_build_array(method)
      ))->>'id')::uuid;
    end if;
    for i in 1..30 loop
      direction := case when i%5=0 then 'EXPENSE' else 'INCOME' end;
      who := case when unit=current_setting('phase1.hq')::uuid and direction='INCOME'
        then jsonb_build_object('kind','MEMBER','memberId',current_setting('phase1.member'))
        else jsonb_build_object('kind','UNREGISTERED','name','Pessoa de teste '||i) end;
      perform public.execute_finance_command(church,jsonb_build_object(
        'kind','RECORD','operationKey',gen_random_uuid(),'mode','SINGLE',
        'congregationId',unit,'direction',direction,'date',date '2026-11-01'+(i-1),
        'cashboxId',box,'paymentMethodId',method,'contributor',who,'issueReceipt',i=1,
        'items',jsonb_build_array(jsonb_build_object(
          'categoryId',current_setting(case when direction='INCOME' then 'phase1.offering' else 'phase1.expense' end),
          'departmentId',current_setting('phase1.department'),'amountCents',1000+i))));
    end loop;
  end loop;
end $$;
reset role;
