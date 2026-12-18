-- Local synthetic fixture. The caller needs the same privileges as event_module_scope.sql.
begin;
\ir finance_fixture.sql

insert into public.events(id, church_id, event_scope, name, starts_at, registration_status, status)
values ('70000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001',
        'CHURCH', 'Ensaio de reentrada', now(), 'OPEN', 'PUBLISHED');

insert into public.event_registrations(id, church_id, event_id, registration_number, participant_name, participant_gender, participant_phone, status)
values ('71000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001',
        '70000000-0000-4000-8000-000000000005', 'REENTRY-01', 'Visitante de teste', 'FEMALE', repeat('0', 11), 'CONFIRMED');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;
do $$
declare
  e constant uuid := '70000000-0000-4000-8000-000000000005';
  r constant uuid := '71000000-0000-4000-8000-000000000005';
  first_entry public.event_checkins;
  second_entry public.event_checkins;
begin
  first_entry := public.register_event_checkin(e, r, null, 'SEARCH', null, 'entry-1');
  perform public.reverse_event_checkin(first_entry.id, 'Correção da portaria');
  second_entry := public.register_event_checkin(e, r, null, 'SEARCH', null, 'entry-2');
  assert first_entry.id <> second_entry.id;
  assert (public.register_event_checkin(e, r, null, 'SEARCH', null, 'entry-2')).id = second_entry.id;
  assert exists (select from public.event_checkins where id = first_entry.id
    and status = 'CANCELLED' and cancelled_by = auth.uid() and checkin_code = first_entry.checkin_code
    and cancel_reason = 'Correção da portaria');
  begin
    perform public.register_event_checkin(e, r);
    raise exception 'Duplicate entry accepted';
  exception when raise_exception then
    if sqlerrm <> 'EVENT_CHECKIN_ALREADY_EXISTS' then raise; end if;
  end;
  assert (select count(*) from public.event_checkins where event_registration_id = r
    and status = 'CHECKED_IN' and deleted_at is null) = 1;
end $$;
rollback;
