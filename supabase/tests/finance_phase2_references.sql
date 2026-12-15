-- Dedicated synthetic fixtures. Always execute in the disposable local project.
begin;
\ir finance_fixture.sql
do $$
declare
  church constant uuid := '20000000-0000-4000-8000-000000000001';
  other constant uuid := '20000000-0000-4000-8000-000000000002';
  unit constant uuid := '30000000-0000-4000-8000-000000000001';
  hq constant uuid := '30000000-0000-4000-8000-000000000002';
  foreign_unit constant uuid := '30000000-0000-4000-8000-000000000003';
  person uuid := gen_random_uuid();
  peer uuid := gen_random_uuid();
  category uuid := gen_random_uuid();
  foreign_category uuid := gen_random_uuid();
  tx uuid := gen_random_uuid();
  matches jsonb;
  failed_key text;
begin
  insert into public.members(id,church_id,congregation_id,full_name,member_code) values
    (person,church,hq,'Pessoa Fase Dois','FASE21'), (peer,other,foreign_unit,'Pessoa Fase Dois','FASE22');
  insert into public.financial_categories(id,church_id,name,category_type) values
    (category,church,'Entrada local','INCOME'), (foreign_category,other,'Entrada controle','INCOME');
  -- A contributor can belong to a different unit of the same church.
  insert into public.financial_transactions(id,church_id,congregation_id,member_id,category_id,
     transaction_type,amount,transaction_date,status)
    values(tx,church,unit,person,category,'INCOME',1.01,date '2026-10-01','CONFIRMED');
  begin
    update public.financial_transactions set member_id=peer where id=tx and church_id=church;
    raise exception 'Foreign member accepted';
  exception when foreign_key_violation then
    get stacked diagnostics failed_key=constraint_name;
    if failed_key<>'finance_tx_member' then raise; end if;
  end;
  begin
    update public.financial_transactions set category_id=foreign_category where id=tx and church_id=church;
    raise exception 'Foreign category accepted';
  exception when foreign_key_violation then
    get stacked diagnostics failed_key=constraint_name;
    if failed_key<>'finance_tx_category' then raise; end if;
  end;
  begin
    update public.financial_transactions set congregation_id=foreign_unit where id=tx and church_id=church;
    raise exception 'Foreign unit accepted';
  exception when foreign_key_violation then
    get stacked diagnostics failed_key=constraint_name;
    if failed_key<>'finance_tx_unit' then raise; end if;
  end;
  insert into public.user_permission_overrides(access_id,permission_id,effect)
    select '40000000-0000-4000-8000-000000000002',id,'ALLOW' from public.permissions
    where key='finance.contributors.lookup' and deleted_at is null;
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  execute 'set local role authenticated';
  matches:=public.lookup_finance_contributors(church,unit,'NAME','Pessoa Fase');
  if matches <> '[]'::jsonb or private.can_access_finance_unit(church,hq,'finance.view')
    then raise exception 'Other unit identity or finance exposed'; end if;
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
  matches:=public.lookup_finance_contributors(church,unit,'NAME','Pessoa Fase');
  if jsonb_array_length(matches) is distinct from 1 or (matches#>>'{0,id}')::uuid is distinct from person
     or (matches->0)-array['id','name','memberCode','congregationName','suggestedClassificationId'] <> '{}'::jsonb
    then raise exception 'Directory scope or fields changed'; end if;
  execute 'reset role';
  update public.members set deleted_at=now() where id=person and church_id=church;
  execute 'set local role authenticated';
  if public.lookup_finance_contributors(church,unit,'NAME','Pessoa Fase') is distinct from '[]'::jsonb
    then raise exception 'Archived identity in directory'; end if;
  execute 'reset role';
  if not exists(select from public.financial_transactions where church_id=church and id=tx
    and member_id=person and category_id=category and congregation_id=unit and amount=1.01)
    then raise exception 'Existing history was changed'; end if;
  if exists(select from public.financial_operations where church_id=church)
    or exists(select from public.financial_ledger_entries where church_id=church)
    then raise exception 'Unintended effect'; end if;
end $$;
rollback;
