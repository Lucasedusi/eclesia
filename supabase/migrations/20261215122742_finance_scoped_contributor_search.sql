-- The member's home congregation never determines the posting unit.
set local lock_timeout = '2s';

-- Shared by search and writes. Only the active church administrator may
-- identify a member outside the operating unit. No client-provided role.
create function private.finance_directory_admin(p_church uuid, p_unit uuid)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_access_finance_unit(p_church,p_unit,'finance.contributors.lookup') then
    raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  if private.is_church_admin(p_church) then return true; end if;
  if not exists (
    select from public.user_church_access a
    left join public.financial_operational_assignments op
      on op.church_id=a.church_id and op.access_id=a.id and op.deleted_at is null
    where a.id=private.selected_church_access_id(p_church)
      and a.church_id=p_church and a.profile_id=auth.uid()
      and a.status='ACTIVE' and a.deleted_at is null
      and private.access_has_permission(a.id,'finance.contributors.lookup')
      and ((a.access_scope='CONGREGATION' and a.congregation_id=p_unit)
        or (a.access_scope='CHURCH' and coalesce(op.congregation_id,a.congregation_id)=p_unit))
  ) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  return false;
end $$;
revoke all on function private.finance_directory_admin(uuid,uuid) from public,anon,authenticated,service_role;

-- Finance users do not need general directory or sensitive identity grants.
-- The private definer returns only the existing minimal projection.
create function private.finance_contributor_results(
  p_church_id uuid, p_unit uuid, p_kind text, p_value text,
  p_member_unit uuid, p_page integer, p_legacy boolean
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  admin_access boolean := private.finance_directory_admin(p_church_id,p_unit);
  term text := btrim(p_value);
  normalized text;
  tokens text[];
  page_size integer := case when p_legacy then 20 else 5 end;
  result jsonb;
begin
  if not admin_access and p_member_unit is not null then
    raise exception 'FORBIDDEN' using errcode='42501';
  end if;
  if p_page is null or p_page not between 1 and 10000 or p_kind is null or term is null
     or p_kind not in ('NAME','MEMBER_CODE','CPF','CREDENTIAL')
     or (p_kind='NAME' and length(term) not between 3 and 160)
     or (p_kind='MEMBER_CODE' and length(term) not between 3 and 80)
     or (p_kind='CPF' and (term !~ '^[0-9]{11}$' or not public.is_valid_cpf(term)))
     or (p_kind='CREDENTIAL' and term !~ '^[a-f0-9]{64}$') then
    raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  if p_kind='NAME' then
    normalized := lower(extensions.unaccent(btrim(regexp_replace(term,'[[:space:]]+',' ','g'))));
    if length(normalized)<3 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
    tokens := string_to_array(normalized,' ');
  end if;
  with candidates as (
    select m.id,m.full_name,m.member_code,m.congregation_id,c.name as unit_name,
           case when p_kind='NAME' then lower(extensions.unaccent(m.full_name)) end as name_key
    from public.members m
    join public.congregations c on c.church_id=m.church_id and c.id=m.congregation_id and c.deleted_at is null
    where m.church_id=p_church_id and m.deleted_at is null and m.member_status='ACTIVE'
      and (admin_access or m.congregation_id=p_unit)
      and (p_member_unit is null or m.congregation_id=p_member_unit)
      and (p_kind='NAME'
        or (p_kind='MEMBER_CODE' and lower(m.member_code)=lower(term))
        or (p_kind='CPF' and exists(select from public.member_sensitive_identity s
            where s.church_id=p_church_id and s.member_id=m.id and s.cpf=term and s.deleted_at is null))
        or (p_kind='CREDENTIAL' and m.member_type='MEMBER' and exists(select from public.member_credential_tokens t
            where t.church_id=p_church_id and t.member_id=m.id and t.token_hash=term
              and t.status='ACTIVE' and t.issued_at is not null)))
  ), ranked as (
    select *, case when name_key=normalized then 0 when starts_with(name_key,normalized) then 1
                   when starts_with(name_key,tokens[1]) then 2 else 3 end as relevance,
              (congregation_id=p_unit) as local_member
    from candidates
    where p_kind<>'NAME' or not exists(select from unnest(tokens) token where strpos(name_key,token)=0)
  ), batch as materialized (
    select * from ranked
    order by relevance,local_member desc,name_key,full_name,id
    limit page_size+1 offset (p_page-1)*page_size
  ), visible as (
    select * from batch order by relevance,local_member desc,name_key,full_name,id limit page_size
  )
  select jsonb_build_object('hasMore',(select count(*)>page_size from batch),
    'items',coalesce(jsonb_agg(jsonb_build_object(
      'id',v.id,'name',v.full_name,'memberCode',v.member_code,'congregationName',v.unit_name,
      'suggestedClassificationId',suggestion.id
    ) order by v.relevance,v.local_member desc,v.name_key,v.full_name,v.id),'[]'::jsonb))
  into result from visible v
  left join lateral (
    select fc.id from public.member_roles mr
    join public.financial_tithe_classifications fc on fc.church_id=mr.church_id and fc.role_id=mr.role_id
      and fc.status='ACTIVE' and fc.deleted_at is null
    where mr.church_id=p_church_id and mr.member_id=v.id and mr.status='ACTIVE' and mr.deleted_at is null
      and (mr.start_date is null or mr.start_date<=current_date)
      and (mr.end_date is null or mr.end_date>=current_date)
    order by mr.is_primary desc,mr.created_at desc,fc.id limit 1
  ) suggestion on true;
  return result;
end $$;
revoke all on function private.finance_contributor_results(uuid,uuid,text,text,uuid,integer,boolean) from public,anon,authenticated,service_role;
grant execute on function private.finance_contributor_results(uuid,uuid,text,text,uuid,integer,boolean) to authenticated;

create function public.lookup_finance_contributor_page(
  p_church_id uuid,p_unit uuid,p_kind text,p_value text,p_member_unit uuid default null,p_page integer default 1
) returns jsonb language sql stable security invoker set search_path='' as $$
  select private.finance_contributor_results(p_church_id,p_unit,p_kind,p_value,p_member_unit,p_page,false);
$$;
-- Existing clients keep their array response, subject to the same scope.
create or replace function public.lookup_finance_contributors(p_church_id uuid,p_unit uuid,p_kind text,p_value text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.finance_contributor_results(p_church_id,p_unit,p_kind,p_value,null,1,true)->'items';
$$;
revoke all on function public.lookup_finance_contributors(uuid,uuid,text,text),
  public.lookup_finance_contributor_page(uuid,uuid,text,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.lookup_finance_contributors(uuid,uuid,text,text),
  public.lookup_finance_contributor_page(uuid,uuid,text,text,uuid,integer) to authenticated;

-- Revalidate the active member under a shared row lock inside the financial transaction.
create or replace function private.finance_validate_entry(p_church uuid,p_unit uuid,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b public.financial_cashboxes; pm public.financial_payment_methods; cat public.financial_categories; dep public.financial_departments;
 classification public.financial_tithe_classifications; item jsonb; items jsonb:='[]'::jsonb; person text; member uuid; contributor_congregation uuid; kind text:=p#>>'{contributor,kind}'; d date; directory_admin boolean;
begin
 d:=private.finance_date(p->>'date');
 if coalesce(p->>'direction','') not in ('INCOME','EXPENSE') or coalesce(kind,'') not in ('MEMBER','UNREGISTERED','COLLECTIVE','CONGREGATION','ORGANIZATION') or jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') not between 1 and 50 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select * into b from public.financial_cashboxes where church_id=p_church and congregation_id=p_unit and id=(p->>'cashboxId')::uuid and status='ACTIVE' and deleted_at is null;
 if b.id is null then raise exception 'INACTIVE_REFERENCE'; end if;
 if b.opening_date is null then raise exception 'LEGACY_DATA_REQUIRES_REVIEW'; end if;
 if d<b.opening_date then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select m.* into pm from public.financial_payment_methods m join public.financial_cashbox_payment_methods l on l.church_id=m.church_id and l.payment_method_id=m.id
 where m.church_id=p_church and m.id=(p->>'paymentMethodId')::uuid and l.cashbox_id=b.id and l.deleted_at is null and m.deleted_at is null and m.status='ACTIVE';
 if pm.id is null or ((b.cashbox_type='CASH') is distinct from (pm.method_type='CASH')) then raise exception 'INACTIVE_REFERENCE'; end if;
 if pm.requires_reference and coalesce(length(trim(p->>'paymentReference')),0)=0 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if kind='MEMBER' then
  directory_admin:=private.finance_directory_admin(p_church,p_unit);
  member:=(p#>>'{contributor,memberId}')::uuid;
  select m.full_name into person
    from public.members m
    join public.congregations c on c.church_id=m.church_id and c.id=m.congregation_id and c.deleted_at is null
    where m.church_id=p_church and m.id=member and m.deleted_at is null and m.member_status='ACTIVE'
      and (directory_admin or m.congregation_id=p_unit)
    for share of m;
  if person is null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 elsif kind='CONGREGATION' then
  contributor_congregation:=(p#>>'{contributor,congregationId}')::uuid;
  select name into person from public.congregations where church_id=p_church and id=contributor_congregation and status='ACTIVE' and deleted_at is null;
  if person is null then raise exception 'INACTIVE_REFERENCE'; end if;
 elsif kind in ('UNREGISTERED','ORGANIZATION') then
  person:=trim(p#>>'{contributor,name}');
  if coalesce(length(person),0) not between 2 and 160 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 end if;
 for item in select value from jsonb_array_elements(p->'items') loop
  perform private.finance_amount(item->'amountCents');
  select * into cat from public.financial_categories where church_id=p_church and id=(item->>'categoryId')::uuid and status='ACTIVE' and deleted_at is null;
  select * into dep from public.financial_departments where church_id=p_church and id=(item->>'departmentId')::uuid and status='ACTIVE' and deleted_at is null and (congregation_id is null or congregation_id=p_unit);
  if cat.id is null or dep.id is null then raise exception 'INACTIVE_REFERENCE'; end if;
  if cat.category_type not in ('BOTH',p->>'direction') or ((cat.is_tithe or cat.requires_member) and kind not in ('MEMBER','UNREGISTERED')) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  classification:=null;
  if item->>'titheClassificationId' is not null then
   select * into classification from public.financial_tithe_classifications where church_id=p_church and id=(item->>'titheClassificationId')::uuid and status='ACTIVE' and deleted_at is null;
   if classification.id is null then raise exception 'INACTIVE_REFERENCE'; end if;
  end if;
  if cat.is_tithe and (classification.id is null or p->>'direction'<>'INCOME') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  if coalesce(length(item->>'description'),0)>1000 or coalesce(length(item->>'notes'),0)>1000 or coalesce(length(item->>'documentNumber'),0)>80 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  items:=items||jsonb_build_array(item||jsonb_build_object('categoryName',cat.name,'departmentName',dep.name,'classificationName',classification.name));
 end loop;
 if coalesce(length(p->>'beneficiaryName'),0)>160 or coalesce(length(p->>'paymentReference'),0)>160 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if pm.requires_receipt_upload and coalesce(jsonb_array_length(p->'documentIds'),0)=0 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 return p||jsonb_build_object('items',items,'personName',person,'memberId',member,'contributorKind',kind,'contributorCongregationId',contributor_congregation,'beneficiaryName',case when p->>'direction'='EXPENSE' then coalesce(person,p->>'beneficiaryName') else null end,'paymentMethodName',pm.name);
end $$;

revoke all on function private.finance_validate_entry(uuid,uuid,jsonb) from public,anon,authenticated,service_role;

-- Expose the existing payment requirement in the same editor snapshot.
create or replace function public.get_finance_entry_catalogs(p_church_id uuid, p_unit uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.can_access_finance_unit(p_church_id, p_unit, 'finance.view') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  return (
    with boxes as materialized (
      select b.id, b.name, b.status, b.cashbox_type
      from public.financial_cashboxes b
      where b.church_id = p_church_id and b.congregation_id = p_unit and b.deleted_at is null
    ), methods as (
      select l.cashbox_id, jsonb_agg(l.payment_method_id order by l.payment_method_id) as ids
      from public.financial_cashbox_payment_methods l
      join boxes b on b.id = l.cashbox_id
      where l.church_id = p_church_id and l.deleted_at is null
      group by l.cashbox_id
    )
    select jsonb_build_object(
      'departments', coalesce((
        select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'status', d.status) order by d.name, d.id)
        from public.financial_departments d
        where d.church_id = p_church_id and d.congregation_id is null and d.deleted_at is null
      ), '[]'::jsonb),
      'categories', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', c.id, 'name', c.name, 'status', c.status, 'direction', c.category_type,
          'departmentId', c.department_id, 'isTithe', c.is_tithe, 'isOffering', c.is_offering,
          'requiresPerson', c.requires_member, 'informativeRole', c.informative_role
        ) order by c.name, c.id)
        from public.financial_categories c where c.church_id = p_church_id and c.deleted_at is null
      ), '[]'::jsonb),
      'classifications', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', t.id, 'name', t.name, 'status', t.status, 'roleId', t.role_id
        ) order by t.name, t.id)
        from public.financial_tithe_classifications t where t.church_id = p_church_id and t.deleted_at is null
      ), '[]'::jsonb),
      'paymentMethods', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', m.id, 'name', m.name, 'status', m.status, 'kind', m.method_type, 'requiresReference', m.requires_reference
        ) order by m.name, m.id)
        from public.financial_payment_methods m where m.church_id = p_church_id and m.deleted_at is null
      ), '[]'::jsonb),
      'cashboxes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', b.id, 'name', b.name, 'status', b.status, 'kind', b.cashbox_type,
          'paymentMethodIds', coalesce(m.ids, '[]'::jsonb)
        ) order by b.name, b.id)
        from boxes b left join methods m on m.cashbox_id = b.id
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.get_finance_entry_catalogs(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_finance_entry_catalogs(uuid,uuid) to authenticated;
