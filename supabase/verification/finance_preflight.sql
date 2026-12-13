-- Single read-only snapshot. Run with full visibility in an approved environment.
-- Return only counts. No balances, tenant IDs or document contents leave the database.
with boxes as (
  select church_id, congregation_id, id, opening_date, opening_balance, current_balance
  from public.financial_cashboxes where deleted_at is null
), tx as (
  select church_id, congregation_id, id, member_id, cashbox_id, transaction_date,
         transaction_type, amount, status, revision, attendance_id
  from public.financial_transactions where deleted_at is null
), ledger as (
  select church_id, congregation_id, cashbox_id, id, financial_date, entry_kind, amount,
         transaction_id, transfer_id, adjustment_id, source_revision, reverses_entry_id
  from public.financial_ledger_entries where deleted_at is null
), balances as (
  -- OPENING is already a ledger entry. Adding the box opening balance again would double it.
  select church_id, congregation_id, cashbox_id, sum(amount) as signed_total
  from ledger group by church_id, congregation_id, cashbox_id
), expected(church_id, congregation_id, cashbox_id, day, kind, source, revision, amount) as (
  -- Reconstruct the effective financial events independently of the projection.
  select church_id, congregation_id, id, opening_date, 'OPENING', id, 1, opening_balance
  from boxes where opening_date is not null
  union all
  select church_id, congregation_id, cashbox_id, transaction_date, 'TRANSACTION', id, revision,
         case transaction_type when 'INCOME' then amount when 'EXPENSE' then -amount end
  from tx where status='CONFIRMED'
  union all
  select t.church_id, t.congregation_id, leg.box, t.transaction_date, 'TRANSFER', t.id, t.revision, leg.amount
  from public.financial_transfers t
  cross join lateral (values (t.source_cashbox_id, -t.amount), (t.target_cashbox_id, t.amount)) leg(box,amount)
  where t.deleted_at is null and t.status='CONFIRMED'
  union all
  select church_id, congregation_id, cashbox_id, transaction_date, 'ADJUSTMENT', id, 1, amount
  from public.financial_balance_adjustments where deleted_at is null
), effective as (
  select l.church_id, l.congregation_id, l.cashbox_id, l.financial_date, l.entry_kind,
    case l.entry_kind when 'OPENING' then l.cashbox_id when 'TRANSACTION' then l.transaction_id
      when 'TRANSFER' then l.transfer_id when 'ADJUSTMENT' then l.adjustment_id end,
    l.source_revision, l.amount
  from ledger l
  where l.entry_kind <> 'REVERSAL' and not exists (
    select from ledger r where r.church_id=l.church_id and r.congregation_id=l.congregation_id
      and r.entry_kind='REVERSAL' and r.reverses_entry_id=l.id
  )
), invalid_reversals as (
  select r.id from ledger r
  left join ledger original on original.church_id=r.church_id
    and original.congregation_id=r.congregation_id and original.id=r.reverses_entry_id
  where r.entry_kind='REVERSAL' and (
    original.id is null or original.entry_kind not in ('TRANSACTION','TRANSFER')
    or original.cashbox_id<>r.cashbox_id or original.financial_date<>r.financial_date
    or original.amount<>-r.amount or original.source_revision<>r.source_revision
    or original.transaction_id is distinct from r.transaction_id
    or original.transfer_id is distinct from r.transfer_id
  )
), receipts as (
  select church_id, congregation_id, id, financial_transaction_id, attendance_id, receipt_status, amount
  from public.financial_receipts where deleted_at is null
)
select 'cashboxes_without_unit' issue, count(*) from boxes where congregation_id is null
union all select 'transactions_without_unit',count(*) from tx where congregation_id is null
union all select 'transactions_cross_tenant_box',count(*) from tx t
  join public.financial_cashboxes b on b.id=t.cashbox_id
  where b.church_id<>t.church_id or b.congregation_id is distinct from t.congregation_id
union all select 'transactions_cross_tenant_member',count(*) from tx t
  join public.members m on m.id=t.member_id where m.church_id<>t.church_id
union all select 'cashboxes_with_unreconciled_balance',count(*) from boxes b
  left join balances l on l.church_id=b.church_id and l.congregation_id=b.congregation_id and l.cashbox_id=b.id
  where b.current_balance is distinct from coalesce(l.signed_total,0)
union all select 'ledger_without_active_box',count(*) from balances l
  where not exists (select from boxes b where b.church_id=l.church_id
    and b.congregation_id=l.congregation_id and b.id=l.cashbox_id)
-- Multiset difference retains duplicate legs, even when their net value is zero.
union all select 'missing_ledger_effects',count(*) from (select * from expected except all select * from effective) d
union all select 'unexpected_ledger_effects',count(*) from (select * from effective except all select * from expected) d
union all select 'invalid_reversals',count(*) from invalid_reversals
union all select 'receipts_without_source',count(*) from receipts r
  where num_nonnulls(r.financial_transaction_id,r.attendance_id)<>1
    or (r.financial_transaction_id is not null and not exists (
      select from tx t where t.church_id=r.church_id and t.congregation_id=r.congregation_id
        and t.id=r.financial_transaction_id))
    or (r.attendance_id is not null and not exists (
      select from public.financial_attendances a where a.church_id=r.church_id
        and a.congregation_id=r.congregation_id and a.id=r.attendance_id and a.deleted_at is null))
union all select 'receipts_with_inconsistent_items',count(*) from receipts r
  where r.amount is distinct from (select sum(i.amount) from public.financial_receipt_items i
    where i.church_id=r.church_id and i.congregation_id=r.congregation_id
      and i.receipt_id=r.id and i.deleted_at is null)
union all select 'duplicate_active_department_names',count(*) from (
  select church_id,lower(name) from public.financial_departments
  where deleted_at is null group by church_id,lower(name) having count(*)>1
) d;
