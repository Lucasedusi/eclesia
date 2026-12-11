begin;
\ir finance_fixture.sql
insert into public.events(id, church_id, event_scope, name, starts_at, registration_status, status)
values ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','CHURCH','Evento A',now()+interval '7 days','OPEN','PUBLISHED'),
       ('70000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','CHURCH','Evento B',now()+interval '7 days','OPEN','PUBLISHED'),
       ('70000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','CHURCH','Outro campo',now()+interval '7 days','OPEN','PUBLISHED');
insert into public.event_registrations(church_id,event_id,participant_name,participant_gender,participant_phone,status)
select '20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','Participante '||i,'FEMALE','00000000000',
       case when i=1002 then 'CANCELLED' when i=1003 then 'EXPIRED' when i=1 then 'CHECKED_IN' else 'CONFIRMED' end
from generate_series(1,1003) i;
insert into public.event_groups(church_id,event_id,origin_city,origin_state,origin_church_name,responsible_name,responsible_phone,pastor_name,status,total_registrations,unspecified_count)
values ('20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','Outra cidade','SP','Unidade','Fictício','00000000000','Teste','CONFIRMED',7,7),
       ('20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','Teste','SP','Unidade','Fictício','00000000000','Teste','CANCELLED',5,5);
insert into public.event_registrations(church_id,event_id,event_group_id,participant_name,participant_gender,participant_phone,status)
select church_id,event_id,id,'Já incluído na caravana','MALE','00000000000','CONFIRMED' from public.event_groups
where event_id='70000000-0000-4000-8000-000000000001' and status='CONFIRMED';

insert into auth.users(id, email) values ('10000000-0000-4000-8000-000000000005','accountant@example.invalid');
insert into public.profiles(id, full_name, status) values ('10000000-0000-4000-8000-000000000005','Contador','ACTIVE')
on conflict(id) do update set status = 'ACTIVE';
insert into public.user_church_access(profile_id, church_id, role, access_scope, congregation_id, status)
select '10000000-0000-4000-8000-000000000005', church_id, 'ACCOUNTANT', 'CONGREGATION', id, 'ACTIVE'
from public.congregations where church_id = '20000000-0000-4000-8000-000000000001';

insert into public.members(id, church_id, congregation_id, full_name, preferred_name, physical_file_number)
values ('60000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000001', 'Cadastro', 'Preferido', 'Ref-1');
insert into public.member_pastoral_notes(church_id, member_id, notes)
values ('20000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'Anotação de teste');

set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  member_a constant uuid := '60000000-0000-4000-8000-000000000001';
  version timestamptz;
  payload constant jsonb := '{"full_name":"Atualizado","member_type":"MEMBER","preferred_name":"Indevido"}';
  church constant uuid := '20000000-0000-4000-8000-000000000001';
  other_church constant uuid := '20000000-0000-4000-8000-000000000002';
  event_a constant uuid := '70000000-0000-4000-8000-000000000001';
  event_b constant uuid := '70000000-0000-4000-8000-000000000002';
  other_event constant uuid := '70000000-0000-4000-8000-000000000003';
begin
  assert not has_function_privilege('anon', 'public.update_member_form(uuid,uuid,timestamptz,jsonb)', 'EXECUTE');
  select updated_at into strict version from public.members where id = member_a and church_id = church;
  begin
    perform public.update_member_form(other_church, member_a, version, payload);
    raise exception 'unexpected update outside church';
  exception when raise_exception then
    if sqlerrm <> 'MEMBER_NOT_FOUND' then raise; end if;
  end;
  perform public.update_member_form(church, member_a, version, payload);
  assert (select full_name = 'Atualizado' and preferred_name = 'Preferido' and physical_file_number = 'Ref-1'
          from public.members where id = member_a and church_id = church);
  assert (select notes = 'Anotação de teste' from public.member_pastoral_notes where member_id = member_a);
  assert not exists (select from public.member_sensitive_identity where member_id = member_a);
  begin
    perform public.update_member_form(church, member_a, version - interval '1 minute', payload);
    raise exception 'stale version accepted';
  exception when raise_exception then
    if sqlerrm <> 'MEMBER_CONFLICT' then raise; end if;
  end;
  assert not has_function_privilege('anon', 'public.get_user_access_totals(uuid)', 'EXECUTE');
  assert not has_function_privilege('anon', 'public.get_event_occupancy(uuid,uuid[])', 'EXECUTE');
  assert not has_function_privilege('anon', 'private.readable_event_ids(text)', 'EXECUTE');
  assert to_regclass('public.audit_logs_church_created_id_idx') is not null;
  assert (select total = 5 and active = 5 from public.get_user_access_totals(church));
  assert not exists (select from public.get_user_access_totals(other_church));
  assert (select array_agg(occupied order by event_id) = array[1008,0]::bigint[]
          from public.get_event_occupancy(church, array[event_a, event_b, event_a, other_event]));
  assert not exists (select from public.get_event_occupancy(other_church, array[other_event]));
  assert not exists (select from public.get_event_occupancy(church, array_fill(event_a, array[101])));
  assert not exists (select from private.readable_event_ids('users.view'));
end $$;
reset role;
update public.user_church_access set status = 'BLOCKED'
where profile_id = '10000000-0000-4000-8000-000000000005' and congregation_id = '30000000-0000-4000-8000-000000000001';
insert into public.user_permission_overrides(access_id, permission_id, effect)
select '40000000-0000-4000-8000-000000000001', id, 'DENY' from public.permissions
where key = 'events.groups.view' and deleted_at is null;
set local role authenticated;
do $$
begin
  assert (select total = 6 and active = 5 from public.get_user_access_totals('20000000-0000-4000-8000-000000000001'));
  assert (select occupied = 1001 from public.get_event_occupancy('20000000-0000-4000-8000-000000000001',
          array['70000000-0000-4000-8000-000000000001'::uuid]));
end $$;

set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
do $$
begin
  assert not exists (select from public.get_user_access_totals('20000000-0000-4000-8000-000000000001'));
  assert not exists (select from public.get_event_occupancy('20000000-0000-4000-8000-000000000001',
          array['70000000-0000-4000-8000-000000000001'::uuid]));
  assert not exists (select from public.event_registrations where church_id = '20000000-0000-4000-8000-000000000001');
  assert not exists (select from public.event_groups where church_id = '20000000-0000-4000-8000-000000000001');
end $$;
rollback;
