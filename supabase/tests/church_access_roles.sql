-- Disposable identities and records. Run against a local development database.
begin;
\ir finance_fixture.sql

do $$
declare
  viewer uuid := '40000000-0000-4000-8000-000000000004';
  treasurer uuid := '40000000-0000-4000-8000-000000000002';
  church uuid := '20000000-0000-4000-8000-000000000001';
  unit uuid := '30000000-0000-4000-8000-000000000001';
  ministry uuid := gen_random_uuid();
  retired text;
begin
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  assert not public.has_permission(church,'events.view'), 'treasurer still sees events';
  assert not private.access_has_permission(treasurer,'events.payments.manage');
  assert private.can_access_finance_unit(church,unit,'finance.transactions.cancel');
  insert into public.ministries(id,church_id,congregation_id,name) values(ministry,church,unit,'Ministério de teste');
  foreach retired in array array['LEADER','MINISTRY_LEADER'] loop
    begin
      update public.user_church_access set role=retired,
        access_scope=case when retired='MINISTRY_LEADER' then 'MINISTRY' else 'CONGREGATION' end,
        ministry_id=case when retired='MINISTRY_LEADER' then ministry end,
        congregation_id=case when retired='LEADER' then unit end where id=viewer;
      raise exception 'retired access role accepted';
    exception when check_violation then null;
    end;
  end loop;
  begin
    insert into public.user_permission_overrides(access_id,permission_id,effect)
      select treasurer,id,'ALLOW' from public.permissions where key='events.view' and deleted_at is null;
    raise exception 'event override accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.user_permission_overrides(access_id,permission_id,effect)
      select viewer,id,'ALLOW' from public.permissions where key='members.update' and deleted_at is null;
    raise exception 'viewer write override accepted';
  exception when check_violation then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
set local role authenticated;
do $$ begin
  assert exists (select from public.get_my_permissions('20000000-0000-4000-8000-000000000001') where permission_key='members.view_basic');
  update public.profiles set display_name='Alterado' where id=auth.uid();
  assert not found, 'viewer edited own profile';
end $$;
reset role;

-- One identity can consult A and edit B. The SQL session uses a real disposable
-- Auth session row so the same selection path is exercised as in PostgREST.
insert into auth.sessions(id,user_id,created_at,updated_at) values
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004',now(),now());
update public.user_church_access set accepted_at='2020-01-01' where id='40000000-0000-4000-8000-000000000004';
insert into public.user_church_access(id,profile_id,church_id,role,access_scope,congregation_id,status,accepted_at) values
 ('40000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001','SECRETARY','CONGREGATION','30000000-0000-4000-8000-000000000002','ACTIVE',now());
insert into public.members(id,church_id,congregation_id,full_name) values
 ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Pessoa A'),
 ('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','Pessoa B');
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000004","session_id":"50000000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
do $$
declare
  church uuid := '20000000-0000-4000-8000-000000000001';
  a uuid := '60000000-0000-4000-8000-000000000001';
  b uuid := '60000000-0000-4000-8000-000000000002';
begin
  assert not public.has_permission(church,'members.update');
  assert exists(select from public.members where id=a) and not exists(select from public.members where id=b);
  update public.members set full_name='Alterado' where id=a;
  assert not found;
  begin
    perform public.select_my_church_access('40000000-0000-4000-8000-000000000001');
    raise exception 'selected another account';
  exception when insufficient_privilege then null;
  end;
  perform public.select_my_church_access('40000000-0000-4000-8000-000000000008');
  assert public.has_permission(church,'members.update');
  assert exists(select from public.members where id=b) and not exists(select from public.members where id=a);
  update public.members set full_name='Alterado' where id=a;
  assert not found;
  update public.members set full_name='Alterado' where id=b;
  assert found;
  perform public.select_my_church_access('40000000-0000-4000-8000-000000000004');
  assert not public.has_permission(church,'members.update');
  assert not private.can_access_finance_unit(church,'30000000-0000-4000-8000-000000000002','finance.transactions.create');
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
do $$
declare
  church uuid := '20000000-0000-4000-8000-000000000001';
  unit uuid := '30000000-0000-4000-8000-000000000001';
  region uuid := '25000000-0000-4000-8000-000000000001';
  token text;
begin
  begin
    perform public.create_church_invitation(church,'Pessoa teste','retired@example.invalid','SECRETARY','REGION',region,null,null,null,'[]');
    raise exception 'regional invitation accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.create_church_invitation(church,'Pessoa teste','viewer@example.invalid','VIEWER','CONGREGATION',null,unit,null,null,
      '[{"permission":"members.update","effect":"ALLOW"}]');
    raise exception 'viewer invitation included a write';
  exception when check_violation then null;
  end;
  token := public.create_church_invitation(church,'Pessoa teste','qualified@example.invalid','SECRETARY','CONGREGATION',null,unit,null,null,'[]');
  assert token is not null;
end $$;
reset role;
rollback;
