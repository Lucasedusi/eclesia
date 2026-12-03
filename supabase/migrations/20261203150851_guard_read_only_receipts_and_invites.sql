begin;

CREATE OR REPLACE FUNCTION public.issue_finance_receipt_link(p_church_id uuid, p_receipt_id uuid, p_token_hash text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.financial_receipts; expiry timestamptz;
begin
  if exists(select from public.user_church_access a
    where a.id=private.selected_church_access_id(p_church_id) and a.role='VIEWER') then
    raise insufficient_privilege;
  end if;
  if auth.uid() is null then raise exception 'FORBIDDEN'; end if;
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
  select * into r from public.financial_receipts
    where church_id = p_church_id and id = p_receipt_id and deleted_at is null
      and private.can_access_finance_unit(church_id, congregation_id, 'finance.view')
    for update;
  if r.id is null then raise exception 'FORBIDDEN'; end if;
  if r.receipt_status not in ('ISSUED', 'PRINTED', 'REPRINTED') or r.snapshot is null then
    raise exception 'RECEIPT_UNAVAILABLE';
  end if;
  if (select count(*) from public.financial_receipt_links
      where church_id = r.church_id and congregation_id = r.congregation_id and receipt_id = r.id
        and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'RECEIPT_LINK_LIMIT';
  end if;
  insert into public.financial_receipt_links(church_id, congregation_id, receipt_id, token_hash, created_by)
    values (r.church_id, r.congregation_id, r.id, p_token_hash, auth.uid())
    returning expires_at into expiry;
  return expiry;
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_finance_print_request(p_church_id uuid, p_receipt_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.financial_receipts;
begin
  if exists(select from public.user_church_access a
    where a.id=private.selected_church_access_id(p_church_id) and a.role='VIEWER') then
    raise insufficient_privilege;
  end if;
 select * into r from public.financial_receipts where church_id=p_church_id and id=p_receipt_id and deleted_at is null for update;
 if r.id is null or not private.can_access_finance_unit(p_church_id,r.congregation_id,'finance.view') then raise exception 'FORBIDDEN';end if;
 if r.snapshot is null then raise exception 'LEGACY_DATA_REQUIRES_REVIEW';end if;
 update public.financial_receipts set print_count=print_count+1,printed_at=now(),printed_by=auth.uid(),updated_at=now() where church_id=p_church_id and id=p_receipt_id;
end;$function$;


-- Pending invitations keep their compatible adjustments after a role is narrowed.
create function private.compatible_invitation_overrides(p_role text,p_items jsonb)
returns jsonb language sql immutable strict security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(item order by pos),'[]'::jsonb)
  from jsonb_array_elements(p_items) with ordinality as i(item,pos)
  where upper(item->>'effect') is distinct from 'ALLOW'
     or private.role_allows_permission(p_role,item->>'permission');
$$;
revoke all on function private.compatible_invitation_overrides(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function private.compatible_invitation_overrides(text,jsonb) to authenticated, service_role;
update public.church_invitations set permission_overrides=private.compatible_invitation_overrides(role,permission_overrides)
where deleted_at is null and status='PENDING' and role in ('VIEWER','TREASURER')
  and permission_overrides<>private.compatible_invitation_overrides(role,permission_overrides);
alter table public.church_invitations add constraint compatible_pending_invitation_overrides
  check (status<>'PENDING' or deleted_at is not null or role not in ('VIEWER','TREASURER')
    or permission_overrides=private.compatible_invitation_overrides(role,permission_overrides));

commit;
