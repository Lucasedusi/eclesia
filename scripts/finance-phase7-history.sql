-- Only inside the driver's fresh eclesiaf7 transaction. No DDL or trigger changes.
do $$
declare
 a uuid := current_setting('f7.a')::uuid;
 b uuid := current_setting('f7.b')::uuid;
 actor uuid := current_setting('f7.actor_b')::uuid;
begin
 if (select count(*) from public.financial_operations) <> 1142
    or (select count(*) from public.members where church_id=a)<>3500
    or (select count(*) from public.congregations where church_id=b)<>1
    or exists(select from auth.users where email not like '%@example.invalid')
    then raise exception 'NOT_FRESH'; end if;
 insert into auth.users(id,email) values(actor,'fixture-'||actor||'@example.invalid');
 insert into public.profiles(id,full_name,status) values(actor,'Teste B','ACTIVE')
    on conflict(id) do update set status='ACTIVE';
 insert into public.user_church_access(church_id,profile_id,role,access_scope,status,accepted_at)
    values(b,actor,'ADMIN','CHURCH','ACTIVE',now());
end $$;

set local role authenticated;
do $$
declare
 c uuid;
 u uuid;
 m uuid;
 d uuid;
 cat uuid;
 box uuid;
 p jsonb;
begin
 foreach c in array array[current_setting('f7.a')::uuid,current_setting('f7.b')::uuid] loop
   perform set_config('request.jwt.claim.sub',case when c=current_setting('f7.a')::uuid
     then current_setting('f7.actor') else current_setting('f7.actor_b') end,true);
   for u in select (v->>'id')::uuid from jsonb_array_elements(public.list_finance_units(c)) v loop
     if c=current_setting('f7.b')::uuid then
       p:=jsonb_build_object('congregationId',u);
       m:=(public.save_finance_catalog(c,p||'{"entity":"PAYMENT_METHOD","kind":"CASH","name":"Dinheiro"}')) ->> 'id';
       d:=(public.save_finance_catalog(c,p||'{"entity":"DEPARTMENT","name":"Tesouraria","effectiveMonth":"2024-01","reason":"Teste","participatesInBase":true}'))->>'id';
       cat:=(public.save_finance_catalog(c,p||jsonb_build_object('entity','CATEGORY','name','Oferta de culto','direction','INCOME','departmentId',d)))->>'id';
       perform set_config('f7.other',jsonb_build_object('cashMethod',m,'offeringId',cat,'departmentId',d)::text,true);
     else m:=current_setting('f7.method')::uuid;
     end if;
     box:=(public.save_finance_catalog(c,jsonb_build_object('entity','CASHBOX','congregationId',u,
        'kind','CASH','name','Histórico 7','openingDate','2024-01-01','openingCents',5000,
        'paymentMethodIds',jsonb_build_array(m))))->>'id';
   end loop;
 end loop;
end $$;
reset role;
select current_setting('f7.other');
