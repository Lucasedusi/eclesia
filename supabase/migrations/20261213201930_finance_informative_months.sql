-- Keep the monthly synthetic reconciliation and size contract, without rendering
-- one complete document per month per unit. No changes to entries or permissions.
CREATE OR REPLACE FUNCTION public.get_finance_informative_report(p_church_id uuid, p_unit uuid, p_options jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY INVOKER
 SET search_path TO ''
AS $function$
declare
  first_month date; last_month date; until_date date;
  failure text;
  months jsonb := '[]'::jsonb; include_prebend boolean; include_transfer boolean;
begin
  if auth.uid() is null or not private.can_read_finance_reports(p_church_id)
    or not private.can_access_finance_unit(p_church_id,p_unit,'finance.view') then
    raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  if p_options is null or jsonb_typeof(p_options) <> 'object'
    or p_options->>'type' is distinct from 'INFORMATIVE'
    or coalesce(p_options->>'startMonth','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'
    or coalesce(p_options->>'endMonth','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'
    or jsonb_typeof(p_options->'includePrebend') is distinct from 'boolean'
    or jsonb_typeof(p_options->'includeTransfer') is distinct from 'boolean'
    or exists(select 1 from jsonb_object_keys(p_options) k where k not in ('type','startMonth','endMonth','includePrebend','includeTransfer')) then
    raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  first_month := ((p_options->>'startMonth')||'-01')::date;
  last_month := ((p_options->>'endMonth')||'-01')::date;
  if last_month < first_month or last_month >= first_month + interval '60 months' then
    raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  include_prebend := (p_options->>'includePrebend')::boolean;
  include_transfer := (p_options->>'includeTransfer')::boolean;
  perform private.finance_informative_configuration(p_church_id,include_prebend,include_transfer);
  until_date := (last_month + interval '1 month')::date;
  with
  calendar as (
    select d::date m from generate_series(first_month::timestamp,last_month::timestamp,interval '1 month') d
  ),
  ledger as materialized (
    select cashbox_id, transaction_id, transfer_id, entry_kind, amount, financial_date,
      date_trunc('month',financial_date::timestamp)::date m
    from public.financial_ledger_entries
    where church_id=p_church_id and congregation_id=p_unit and deleted_at is null and financial_date<until_date
  ),
  tx as materialized (
    select t.id,t.cashbox_id,t.transaction_date,t.transaction_type,t.amount,
      t.category_id,t.category_name,t.tithe_classification_id,t.classification_name,
      t.department_id,t.department_name,date_trunc('month',t.transaction_date::timestamp)::date m
    from public.financial_transactions t
    where t.church_id=p_church_id and t.congregation_id=p_unit and t.deleted_at is null
      and t.status='CONFIRMED' and t.transaction_date>=first_month and t.transaction_date<until_date
  ),
  -- Reversals of historical revisions may sum to zero. Reconcile the remainder
  -- by transaction, account and exact day before computing any period totals.
  posted as (
    select transaction_id,cashbox_id,financial_date,m,sum(amount) net from ledger
    where transaction_id is not null and financial_date>=first_month
    group by transaction_id,cashbox_id,financial_date,m having sum(amount)<>0
  ),
  mismatches as (
    select coalesce(t.m,l.m) m from tx t full join posted l
      on l.transaction_id=t.id and l.cashbox_id=t.cashbox_id and l.financial_date=t.transaction_date
    where coalesce(t.amount*case when t.transaction_type='INCOME' then 1 else -1 end,0)<>coalesce(l.net,0)
    union
    select m from ledger where financial_date>=first_month group by m,cashbox_id
    having sum(amount)<>coalesce(sum(amount) filter(where transaction_id is not null),0)
      +coalesce(sum(amount) filter(where entry_kind='OPENING'),0)
      +coalesce(sum(amount) filter(where entry_kind='ADJUSTMENT'),0)
      +coalesce(sum(amount) filter(where transfer_id is not null),0)
  ),
  monthly_entries as (
    select m,sum(amount) net,
      sum(amount) filter(where entry_kind='OPENING') initial,
      sum(amount) filter(where entry_kind='ADJUSTMENT') adjustment,
      sum(amount) filter(where transfer_id is not null) transfers,
      count(*) filter(where entry_kind in ('OPENING','ADJUSTMENT')) movements
    from ledger where financial_date>=first_month group by m
  ),
  monthly_tx as (
    select t.m, count(*) n,
      sum(t.amount) filter(where t.transaction_type='INCOME') income,
      sum(t.amount) filter(where t.transaction_type='EXPENSE') expense,
      sum(t.amount) filter(where t.transaction_type='EXPENSE' and cat.id is not null) gross,
      count(distinct (t.cashbox_id,t.category_id,t.category_name,t.tithe_classification_id,
                      t.classification_name,t.transaction_type)) categories,
      count(distinct (t.department_id,t.department_name)) departments
    from tx t left join public.financial_categories cat
      on include_prebend and cat.church_id=p_church_id and cat.id=t.category_id
      and cat.deleted_at is null and cat.informative_role='PREBEND'
    group by t.m
  ),
  -- A box stays in the monthly document after its first movement, even at zero.
  first_use as (
    select greatest(first_month,min(m)) m from ledger group by cashbox_id
  ),
  new_boxes as (select m,count(*) n from first_use group by m),
  movements as (
    select date_trunc('month',transaction_date::timestamp)::date m,count(*) n
    from public.financial_transfers where church_id=p_church_id and congregation_id=p_unit
      and deleted_at is null and status='CONFIRMED' and transaction_date>=first_month and transaction_date<until_date
    group by 1
  ),
  received as (
    select r.month m,sum(r.amount_cents) cents
    from private.finance_informative_receipts(p_church_id,first_month,until_date) r
    where include_transfer and r.congregation_id=p_unit group by r.month
  ),
  totals as (
    select c.m,coalesce(l.net,0) net,coalesce(l.initial,0) initial,
      coalesce(l.adjustment,0) adjustment,coalesce(l.transfers,0) transfers,
      coalesce(t.income,0) income,coalesce(t.expense,0) expense,coalesce(t.n,0) n,
      case when include_prebend then coalesce(t.gross*100,0) end gross,
      case when include_transfer then coalesce(r.cents,0) end received_cents,
      (select coalesce(sum(amount),0) from ledger where financial_date<first_month)
        +sum(coalesce(l.net,0)) over w balance,
      case when bad.m is not null then 'REPORT_RECONCILIATION_REQUIRED'
        when coalesce(t.categories,0)+coalesce(t.departments,0)+coalesce(l.movements,0)
          +coalesce(x.n,0)+sum(coalesce(b.n,0)) over w > 10000 then 'REPORT_TOO_LARGE' end problem
    from calendar c left join monthly_entries l using(m) left join monthly_tx t using(m)
    left join new_boxes b using(m) left join movements x using(m) left join received r using(m)
    left join mismatches bad using(m)
    window w as (order by c.m rows between unbounded preceding and current row)
  )
  select (array_agg(problem order by m) filter(where problem is not null))[1],
    jsonb_agg(jsonb_build_object('month',to_char(m,'YYYY-MM'),
      'summary',jsonb_build_object('openingCents',(balance-net)*100,'incomeCents',income*100,
        'expenseCents',expense*100,'openingMovementCents',initial*100,'adjustmentCents',adjustment*100,
        'transferNetCents',transfers*100,'closingCents',balance*100,'count',n),
      'recorded',jsonb_build_object('grossPrebendCents',gross,'transferCents',received_cents)) order by m)
    into failure,months from totals;
  if failure is not null then raise exception '%',failure; end if;
  return p_options || jsonb_build_object('source','TRANSACTIONS','generatedAt',statement_timestamp(),'months',months);
end;
$function$;

revoke all on function public.get_finance_informative_report(uuid,uuid,jsonb) from public,anon;
grant execute on function public.get_finance_informative_report(uuid,uuid,jsonb) to authenticated;
