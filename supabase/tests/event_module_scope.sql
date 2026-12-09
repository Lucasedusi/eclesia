-- Exercise effective permissions and row policies as the selected user.
begin;
\ir finance_fixture.sql

insert into public.events(id, church_id, congregation_id, event_scope, name, starts_at)
values ('70000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000002', 'CONGREGATION', 'Evento de teste', now());

-- An existing individual ALLOW cannot expand the scope of this access.
insert into public.user_permission_overrides(access_id, permission_id, effect)
select '40000000-0000-4000-8000-000000000003', id, 'ALLOW'
from public.permissions where key='events.view' and deleted_at is null;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
set local role authenticated;
do $$ begin
  assert not exists (select from public.get_my_permissions('20000000-0000-4000-8000-000000000001') where permission_key like 'events.%'), 'congregation received event permissions';
  assert not exists (select from public.events where id='70000000-0000-4000-8000-000000000001'), 'congregation saw an internal event';
  assert not private.can_access_event_id('70000000-0000-4000-8000-000000000001','events.manage');
end $$;
reset role;

update public.user_church_access set access_scope='CHURCH', congregation_id=null
where id='40000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$ begin
  assert public.has_permission('20000000-0000-4000-8000-000000000001','events.view');
  assert exists (select from public.events where id='70000000-0000-4000-8000-000000000001');
  assert not public.has_permission('20000000-0000-4000-8000-000000000002','events.view');
end $$;
reset role;

update public.user_church_access set role='TREASURER' where id='40000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$ begin
  assert not public.has_permission('20000000-0000-4000-8000-000000000001','events.view'), 'church-wide treasurer gained access';
end $$;
reset role;
rollback;
