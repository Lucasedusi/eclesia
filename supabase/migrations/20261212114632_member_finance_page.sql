-- Page and period totals come from a single authenticated snapshot.
set local lock_timeout = '2s';

create function public.get_member_finance_page(
  p_church_id uuid, p_member_id uuid, p_filters jsonb, p_page integer, p_income_only boolean
) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  from_day date;
  to_day date;
  category uuid;
  units uuid[];
  result jsonb;
begin
  -- Member RLS checks the selected access, including restore rights for archived members.
  if auth.uid() is null or p_church_id is null or p_member_id is null
    or (select count(distinct permission_key) from public.get_my_permissions(p_church_id)
        where permission_key in ('members.view_basic','finance.view')) <> 2
    or not exists (select from public.members m where m.church_id=p_church_id and m.id=p_member_id
        and (m.deleted_at is null or public.has_permission(p_church_id,'members.restore'))) then
    raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  if jsonb_typeof(p_filters) is distinct from 'object' or p_income_only is null
    or p_page is null or p_page < 1
    or exists(select from jsonb_each(p_filters) f where f.key not in ('dateFrom','dateTo','categoryId')
        or jsonb_typeof(f.value) <> 'string')
    or coalesce(p_filters->>'dateFrom','') !~ '^([0-9]{4}-[0-9]{2}-[0-9]{2})?$'
    or coalesce(p_filters->>'dateTo','') !~ '^([0-9]{4}-[0-9]{2}-[0-9]{2})?$' then
    raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  from_day := nullif(p_filters->>'dateFrom','')::date;
  to_day := nullif(p_filters->>'dateTo','')::date;
  category := nullif(p_filters->>'categoryId','')::uuid;
  if from_day > to_day then raise exception 'INVALID_INPUT' using errcode='22023'; end if;

  -- Use the same active units as the full export. Congregation catalog access is independent.
  units := array(select (u->>'id')::uuid
    from jsonb_array_elements(public.list_finance_units(p_church_id)) u
    where u#>>'{capabilities,view}'='true');
  with categories as materialized (
    select c.id,c.name from public.financial_categories c
    where c.church_id=p_church_id and c.deleted_at is null and cardinality(units)>0
    order by c.name,c.id limit 10001
  ), filtered as materialized (
    select t.id,t.transaction_date,t.amount,t.status,t.transaction_type,
           t.transaction_number,t.description,t.category_id,t.category_name,t.payment_method_id
    from public.financial_transactions t
    where t.church_id=p_church_id and t.member_id=p_member_id and t.deleted_at is null
      and t.congregation_id=any(units)
      and (from_day is null or t.transaction_date>=from_day)
      and (to_day is null or t.transaction_date<=to_day)
      and (category is null or t.category_id=category)
      and (not p_income_only or t.transaction_type='INCOME')
    limit 10001
  ), totals as (
    select count(*) as n,
      least(p_page,greatest(1,(count(*)+19)/20)) as page,
      (coalesce(sum(amount) filter(where status='CONFIRMED' and transaction_type='INCOME'),0)*100)::bigint as income,
      (coalesce(sum(amount) filter(where status='CONFIRMED' and transaction_type='EXPENSE'),0)*100)::bigint as expense,
      (coalesce(sum(amount) filter(where status='CANCELLED'),0)*100)::bigint as cancelled,
      (coalesce(sum(amount) filter(where status not in ('CONFIRMED','CANCELLED')),0)*100)::bigint as pending
    from filtered
  ), visible as (
    select * from filtered order by transaction_date desc,id desc
    limit 20 offset (select (page-1)*20 from totals)
  )
  select case
    when (select count(*) from categories)>10000 then jsonb_build_object('error','UNAVAILABLE')
    when category is not null and not exists(select from categories c where c.id=category)
      then jsonb_build_object('error','NOT_FOUND')
    when t.n>10000 then jsonb_build_object('error','TOO_LARGE')
    else jsonb_build_object(
      'churchId',p_church_id,'memberId',p_member_id,'page',t.page,'total',t.n,
      'summary',jsonb_build_object('incomeCents',t.income,'expenseCents',t.expense,
        'cancelledCents',t.cancelled,'pendingCents',t.pending),
      'categories',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name)
        order by c.name,c.id),'[]'::jsonb) from categories c),
      'items',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',v.id,'transactionNumber',v.transaction_number,'transactionType',v.transaction_type,
        'transactionDate',v.transaction_date,'description',v.description,'status',v.status,
        'amountCents',(v.amount*100)::bigint,'paymentMethod',m.name,
        'category',coalesce(nullif(v.category_name,''),nullif(c.name,''),'Sem categoria')
      ) order by v.transaction_date desc,v.id desc),'[]'::jsonb)
      from visible v left join categories c on c.id=v.category_id
      left join public.financial_payment_methods m on m.church_id=p_church_id
        and m.id=v.payment_method_id and m.deleted_at is null)
    ) end into result from totals t;
  if result ? 'error' then raise exception '%', result->>'error'; end if;
  return result;
end;
$$;

revoke all on function public.get_member_finance_page(uuid,uuid,jsonb,integer,boolean)
  from public,anon,authenticated,service_role;
grant execute on function public.get_member_finance_page(uuid,uuid,jsonb,integer,boolean) to authenticated;
