-- Local only. The runner installs the actual read-only preflight as a temporary
-- view in this transaction. Everything, including the intentional defects, rolls back.
create function pg_temp.verify_counts(expected jsonb) returns void language plpgsql as $$
declare actual jsonb;
begin
  select coalesce(jsonb_object_agg(issue, count) filter(where count<>0),'{}'::jsonb)
    into actual from pg_temp.finance_checks;
  if actual is distinct from expected then
    raise exception 'UNEXPECTED_DIAGNOSTIC' using detail=actual::text;
  end if;
end $$;

select pg_temp.verify_counts('{}');
do $$
declare
  c uuid := current_setting('phase1.church')::uuid;
  u uuid := current_setting('phase1.unit')::uuid;
  m uuid := current_setting('phase1.method')::uuid;
  box uuid;
  other_box uuid;
  data jsonb;
  common jsonb;
  item jsonb;
  payment jsonb;
  original jsonb;
  receipt uuid;
  transfer uuid;
begin
  perform set_config('request.jwt.claim.sub',current_setting('phase1.actor'),true);
  data := jsonb_build_object('entity','CASHBOX','congregationId',u,'kind','CASH',
    'openingDate','2026-01-01','paymentMethodIds',jsonb_build_array(m));
  box := (public.save_finance_catalog(c,data||jsonb_build_object(
    'name','Conferência A','openingCents',10000))->>'id')::uuid;
  other_box := (public.save_finance_catalog(c,data||jsonb_build_object(
    'name','Conferência B','openingCents',0))->>'id')::uuid;
  perform set_config('phase1.box',box::text,true);
  perform set_config('phase1.other',other_box::text,true);
  common := jsonb_build_object('congregationId',u,'date','2026-04-03');
  payment := jsonb_build_object('cashboxId',box,'paymentMethodId',m,
    'contributor',jsonb_build_object('kind','UNREGISTERED','name','Pessoa simulada'));
  item := jsonb_build_object('departmentId',current_setting('phase1.department'),
    'categoryId',current_setting('phase1.offering'));
  data := public.execute_finance_command(c, common||payment||jsonb_build_object(
    'kind','RECORD','operationKey',gen_random_uuid(),'direction','INCOME','mode','ATTENDANCE',
    'items',jsonb_build_array(item||'{"amountCents":1501}'::jsonb,item||'{"amountCents":500}'::jsonb)));
  receipt := (data->>'receiptId')::uuid;
  if not exists(select from public.financial_receipts where church_id=c and congregation_id=u
    and id=receipt and attendance_id is not null and financial_transaction_id is null and amount=20.01) then
    raise exception 'GROUP_RECEIPT';
  end if;
  perform set_config('phase1.group_id',data->>'attendanceId',true);
  perform set_config('phase1.receipt',receipt::text,true);
  item := item||jsonb_build_object('categoryId',current_setting('phase1.expense'));
  original := public.execute_finance_command(c,common||payment||jsonb_build_object(
    'kind','RECORD','operationKey',gen_random_uuid(),'direction','EXPENSE','mode','SINGLE',
    'issueReceipt',true,'items',jsonb_build_array(item||'{"amountCents":12000}'::jsonb)));
  perform public.execute_finance_command(c,common||jsonb_build_object(
    'kind','ADJUST_BALANCE','operationKey',gen_random_uuid(),'amountCents',-101,
    'reason','Ajuste controlado','cashboxId',box));
  transfer := (public.execute_finance_command(c,common||jsonb_build_object(
    'kind','TRANSFER','operationKey',gen_random_uuid(),'sourceCashboxId',other_box,
    'targetCashboxId',box,'amountCents',230))->>'transferId')::uuid;
  perform set_config('phase1.transfer_id',transfer::text,true);
  perform pg_temp.verify_counts('{}');
  if (select current_balance from public.financial_cashboxes where church_id=c and id=box)
      is distinct from 1.30 then raise exception 'SIGNED_BALANCE'; end if;
  perform public.execute_finance_command(c,jsonb_build_object(
    'kind','CORRECT_TRANSACTION','congregationId',u,'operationKey',gen_random_uuid(),
    'id',original#>>'{transactionIds,0}','expectedRevision',1,'reason','Correção entre meses',
    'replacement',payment||jsonb_build_object('date','2026-03-31','direction','EXPENSE',
    'item',item||'{"amountCents":11999}'::jsonb)));
  if (select current_balance from public.financial_cashboxes where church_id=c and id=box)
      is distinct from 1.31 or
     (select current_balance from public.financial_cashboxes where church_id=c and id=other_box)
      is distinct from -2.30 then raise exception 'TRANSFER_DELTA'; end if;
  if (select sum(amount) from public.financial_ledger_entries
      where church_id=c and congregation_id=u and cashbox_id=box and financial_date<'2026-04-01')
      is distinct from -19.99 then raise exception 'HISTORIC_BALANCE'; end if;
  perform pg_temp.verify_counts('{}');
end $$;

-- The old predicate missed a zero projection with nonzero ledger.
savepoint wrong_projection;
update public.financial_cashboxes set current_balance=0
where church_id=current_setting('phase1.church')::uuid and id=current_setting('phase1.other')::uuid;
select pg_temp.verify_counts('{"cashboxes_with_unreconciled_balance":1}');
rollback to wrong_projection;

savepoint orphan;
update public.financial_attendances set deleted_at=now()
where church_id=current_setting('phase1.church')::uuid and id=current_setting('phase1.group_id')::uuid;
select pg_temp.verify_counts('{"receipts_without_source":1}');
rollback to orphan;

savepoint wrong_total;
update public.financial_receipts set amount=amount+0.01
where church_id=current_setting('phase1.church')::uuid and id=current_setting('phase1.receipt')::uuid;
select pg_temp.verify_counts('{"receipts_with_inconsistent_items":1}');
rollback to wrong_total;

-- A spurious leg also updates the stored balance. The independent event check must still fail.
savepoint extra_leg;
insert into public.financial_ledger_entries
  (church_id,congregation_id,cashbox_id,transfer_id,entry_kind,amount,financial_date)
select church_id,congregation_id,target_cashbox_id,id,'TRANSFER',amount,transaction_date
from public.financial_transfers where church_id=current_setting('phase1.church')::uuid
  and id=current_setting('phase1.transfer_id')::uuid;
select pg_temp.verify_counts('{"unexpected_ledger_effects":1}');
rollback to extra_leg;

savepoint missing_effect;
insert into public.financial_balance_adjustments
  (church_id,congregation_id,cashbox_id,amount,transaction_date,reason)
values (current_setting('phase1.church')::uuid,current_setting('phase1.unit')::uuid,
  current_setting('phase1.box')::uuid,0.01,'2026-04-03','Teste de efeito ausente');
select pg_temp.verify_counts('{"missing_ledger_effects":1}');
rollback to missing_effect;

savepoint wrong_reversal;
insert into public.financial_ledger_entries
  (church_id,congregation_id,cashbox_id,transfer_id,entry_kind,amount,financial_date,reverses_entry_id)
select church_id,congregation_id,cashbox_id,transfer_id,'REVERSAL',-amount,financial_date+1,id
from public.financial_ledger_entries where church_id=current_setting('phase1.church')::uuid
  and transfer_id=current_setting('phase1.transfer_id')::uuid and amount>0;
select pg_temp.verify_counts('{"invalid_reversals":1,"missing_ledger_effects":1}');
rollback to wrong_reversal;

do $$
declare c uuid := current_setting('phase1.church')::uuid;
begin
  perform public.execute_finance_command(c,jsonb_build_object('kind','CANCEL_TRANSFER',
    'operationKey',gen_random_uuid(),'congregationId',current_setting('phase1.unit'),
    'id',current_setting('phase1.transfer_id'),'expectedRevision',1,'reason','Estorno controlado'));
  perform pg_temp.verify_counts('{}');
  if (select current_balance from public.financial_cashboxes where church_id=c and
    id=current_setting('phase1.box')::uuid) is distinct from -0.99 or
    (select current_balance from public.financial_cashboxes where church_id=c and
    id=current_setting('phase1.other')::uuid) is distinct from 0 then
    raise exception 'CANCELLATION_BALANCE';
  end if;
end $$;
