-- All manual paths (approval, new payment and status change) share this guard.
-- It only rejects writes. In particular, an approver need not have payments.view.
begin;
set local lock_timeout = '3s';

create function private.protect_pending_event_pix()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_service_request() then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.payment_status = 'PENDING'
     and old.payment_channel = 'ONLINE_PIX' and old.deleted_at is null
     and (new.payment_status <> old.payment_status or new.deleted_at is not null
          or new.payment_method <> old.payment_method or new.payment_channel <> old.payment_channel) then
    raise exception 'EVENT_PIX_PENDING_RECONCILIATION';
  end if;
  if new.event_registration_id is not null and new.payment_status = 'CONFIRMED'
     and new.deleted_at is null and (tg_op = 'INSERT' or old.payment_status <> 'CONFIRMED') then
    -- Serialize a manual receipt with attachment of a provider payment.
    perform 1 from public.event_registrations r
    where r.church_id = new.church_id and r.event_id = new.event_id
      and r.id = new.event_registration_id and r.deleted_at is null for update;
    if exists (
      select from public.event_payments p
      where p.church_id = new.church_id and p.event_id = new.event_id
        and p.event_registration_id = new.event_registration_id and p.deleted_at is null
        and p.payment_channel = 'ONLINE_PIX' and p.payment_status = 'PENDING'
    ) or exists (
      select from public.event_public_checkouts c
      where c.church_id = new.church_id and c.event_id = new.event_id
        and c.registration_id = new.event_registration_id and c.payment_flow = 'AUTOMATIC_PIX'
        and c.status = 'PROCESSING'
    ) then
      raise exception 'EVENT_PIX_PENDING_RECONCILIATION';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.protect_pending_event_pix() from public, anon, authenticated, service_role;
create trigger protect_pending_event_pix
before insert or update of payment_status, payment_method, payment_channel, deleted_at on public.event_payments
for each row execute function private.protect_pending_event_pix();
commit;
