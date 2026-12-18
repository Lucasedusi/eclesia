-- Expire a reservation only before a provider request has started.
-- Lock the checkout first, in the same order as attach_event_pix_payment.
begin;
set local lock_timeout = '3s';

create function public.expire_unpaid_event_checkout(p_church_id uuid, p_event_id uuid, p_checkout_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_registration_id uuid;
begin
  if current_user <> 'service_role' then
    raise exception 'EVENT_PUBLIC_ACCESS_DENIED';
  end if;
  select c.registration_id into v_registration_id
  from public.event_public_checkouts c
  where c.id = p_checkout_id and c.church_id = p_church_id and c.event_id = p_event_id
    and c.checkout_type = 'INDIVIDUAL' and c.payment_flow = 'AUTOMATIC_PIX'
    and c.status = 'AWAITING_PAYMENT' and c.expires_at < now()
  for update;
  if not found then return false; end if;

  perform 1 from public.event_registrations r
  where r.id = v_registration_id and r.church_id = p_church_id and r.event_id = p_event_id
    and r.status = 'PENDING' and r.payment_status = 'PENDING' and r.paid_amount = 0
    and r.reservation_expires_at < now() and r.deleted_at is null
  for update;
  if not found then return false; end if;
  if exists (
    select from public.event_payments p
    where p.church_id = p_church_id and p.event_id = p_event_id
      and p.event_registration_id = v_registration_id and p.deleted_at is null
  ) then return false; end if;

  update public.event_registrations
  set status = 'EXPIRED', payment_status = 'CANCELLED', reservation_expires_at = null, updated_at = now()
  where id = v_registration_id and church_id = p_church_id and event_id = p_event_id;
  update public.event_public_checkouts set status = 'EXPIRED', updated_at = now()
  where id = p_checkout_id and church_id = p_church_id and event_id = p_event_id;
  perform public.log_audit(p_church_id, 'EVENTS', 'EXPIRE_UNPAID_CHECKOUT', 'EVENT_REGISTRATION',
    v_registration_id, null, 'Reserva vencida sem cobrança vinculada.');
  return true;
end;
$$;

revoke all on function public.expire_unpaid_event_checkout(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.expire_unpaid_event_checkout(uuid, uuid, uuid) to service_role;
commit;
