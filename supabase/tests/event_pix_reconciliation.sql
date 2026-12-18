-- Local only, rolled back. Exercise RPCs under the actual database roles.
begin;
\ir finance_fixture.sql

insert into public.events(id, church_id, event_scope, name, starts_at, registration_status, status)
values ('70000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001',
        'CHURCH', 'Ensaio de conciliação', now(), 'OPEN', 'PUBLISHED');

insert into public.event_registrations(id, church_id, event_id, participant_name, participant_gender, participant_phone,
  status, total_amount, payment_status, reservation_expires_at)
select ('71000000-0000-4000-8000-00000000000' || n)::uuid, '20000000-0000-4000-8000-000000000001',
  '70000000-0000-4000-8000-000000000005', 'Ensaio', 'FEMALE', repeat('0', 11), 'PENDING', 20, 'PENDING', now() - interval '2 minutes'
from generate_series(1, 3) n;

insert into public.event_public_checkouts(id, church_id, event_id, registration_id, status, payment_method,
  payment_flow, expires_at, idempotency_key, access_token_hash)
select ('72000000-0000-4000-8000-00000000000' || n)::uuid, '20000000-0000-4000-8000-000000000001',
  '70000000-0000-4000-8000-000000000005', ('71000000-0000-4000-8000-00000000000' || n)::uuid,
  case when n = 3 then 'PROCESSING' else 'AWAITING_PAYMENT' end, 'PIX', 'AUTOMATIC_PIX',
  now() - interval '2 minutes', gen_random_uuid()::text, encode(extensions.gen_random_bytes(32),'hex')
from generate_series(1, 3) n;

insert into public.event_payments(id, church_id, event_id, event_registration_id, payment_method, payment_status, amount, payment_channel)
values ('73000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001',
  '70000000-0000-4000-8000-000000000005','71000000-0000-4000-8000-000000000002','PIX','PENDING',20,'ONLINE_PIX');

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare
  e constant uuid := '70000000-0000-4000-8000-000000000005';
  r constant uuid := '71000000-0000-4000-8000-000000000002';
  p constant uuid := '73000000-0000-4000-8000-000000000002';
begin
  assert not has_function_privilege('anon','public.expire_unpaid_event_checkout(uuid,uuid,uuid)','execute');
  assert not has_function_privilege('authenticated','public.expire_unpaid_event_checkout(uuid,uuid,uuid)','execute');
  for n in 1..3 loop
    begin
      if n = 1 then
        perform public.change_event_payment_status(p, 'CONFIRMED', null);
      else
        perform public.record_event_registration_payment(e, r,
          jsonb_build_object('amount',20,'paymentMethod','CASH','approvePending',n = 2), gen_random_uuid()::text);
      end if;
      raise exception 'Manual confirmation bypassed reconciliation';
    exception when raise_exception then
      if sqlerrm <> 'EVENT_PIX_PENDING_RECONCILIATION' then raise; end if;
    end;
  end loop;
  assert (select count(*) from public.event_payments where event_registration_id = r and payment_status = 'PENDING') = 1;
end $$;
reset role;

select set_config('request.jwt.claim.role','service_role',true);
set local role service_role;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  e constant uuid := '70000000-0000-4000-8000-000000000005';
  k constant uuid := '72000000-0000-4000-8000-000000000001';
begin
  assert not public.expire_unpaid_event_checkout('20000000-0000-4000-8000-000000000002', e, k);
  assert not public.expire_unpaid_event_checkout(c, e, '72000000-0000-4000-8000-000000000002');
  assert not public.expire_unpaid_event_checkout(c, e, '72000000-0000-4000-8000-000000000003');
  assert public.expire_unpaid_event_checkout(c, e, k);
  assert not public.expire_unpaid_event_checkout(c, e, k);
  assert (select count(*) from public.event_registrations where event_id = e and status = 'EXPIRED') = 1;
  assert (select count(*) from public.event_public_checkouts where event_id = e and status = 'EXPIRED') = 1;
end $$;
rollback;
