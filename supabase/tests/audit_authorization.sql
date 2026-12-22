-- Local-only. No existing user, file or tenant is used.
\set ON_ERROR_STOP on
begin;
\ir finance_fixture.sql
set local plpgsql.check_asserts = on;

insert into public.members (id,church_id,congregation_id,full_name,member_code)
select ('51000000-0000-4000-8000-00000000000'||i)::uuid,
       ('20000000-0000-4000-8000-00000000000'||case when i=3 then 2 else 1 end)::uuid,
       ('30000000-0000-4000-8000-00000000000'||i)::uuid,'Membro de teste','TEST'||i
from generate_series(1,3) i;
insert into public.events(id,church_id,event_scope,name,starts_at,registration_status,status)
values ('71000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
        'CHURCH','Teste',now()+interval '7 days','OPEN','PUBLISHED');
insert into public.church_invitations(id,church_id,invited_name,email,email_normalized,token_hash,
  role,access_scope,invited_by)
values ('81000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
  'Convite local','invite@example.invalid','invite@example.invalid',repeat('0',64),
  'SECRETARY','CHURCH','10000000-0000-4000-8000-000000000001');
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000003',id,'ALLOW' from public.permissions
where key in ('members.export','members.view_basic','members.view_full') and deleted_at is null
on conflict do nothing;

create function pg_temp.expect_denied(church uuid, module text, action text, entity text,
  resource uuid default null, metadata jsonb default null)
returns void language plpgsql security invoker as $$
begin
  perform public.log_audit(church,module,action,entity,resource,p_metadata=>metadata);
  raise exception 'unexpected audit permission for %',action;
exception when insufficient_privilege then null;
end $$;
grant execute on function pg_temp.expect_denied(uuid,text,text,text,uuid,jsonb) to authenticated;

set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  c constant uuid := '20000000-0000-4000-8000-000000000001';
  other constant uuid := '20000000-0000-4000-8000-000000000002';
  m constant uuid := '51000000-0000-4000-8000-000000000001';
begin
  perform pg_temp.expect_denied(other,'members','EXPORT_MEMBER_REPORT','member');
  perform pg_temp.expect_denied(null,'members','EXPORT_MEMBER_REPORT','member');
  perform pg_temp.expect_denied(c,'members','MEMBER_CREATED','member',m);
  perform pg_temp.expect_denied(c,'members','EXPORT_MEMBER_SHEET','member','51000000-0000-4000-8000-000000000003');
  perform pg_temp.expect_denied(c,'members','EXPORT_MEMBER_FINANCE','member',null);
  perform pg_temp.expect_denied(c,'members','EXPORT_MEMBER_REPORT','member',m);
  perform pg_temp.expect_denied(c,'members','EXPORT_MEMBER_REPORT',null);
  perform pg_temp.expect_denied(c,'organization','EXPORT_REGION_REPORT','region',gen_random_uuid());
  perform pg_temp.expect_denied(c,'organization','EXPORT_CONGREGATION_REPORT','congregation','30000000-0000-4000-8000-000000000003');
  perform pg_temp.expect_denied(c,'EVENTS','EXPORT_REPORT','EVENT',gen_random_uuid());
  perform pg_temp.expect_denied(c,'users','INVITATION_RENEWED','church_invitation',gen_random_uuid());
  begin
    insert into public.audit_logs(church_id,actor_profile_id,module,action)
      values (c,auth.uid(),'members','DIRECT');
    raise exception 'direct audit insert';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.log_audit(c,'members','EXPORT_MEMBER_SHEET','member',m,p_new_values=>'{}');
    raise exception 'untrusted mutation payload';
  exception when insufficient_privilege then null;
  end;
  perform pg_temp.expect_denied(c,'members','EXPORT_MEMBER_REPORT','member',null,'[]');
  begin
    perform private.record_client_audit(other,'members','EXPORT_MEMBER_REPORT','member',null,null);
    raise exception 'wrong church through private entry point';
  exception when insufficient_privilege then null;
  end;
  perform public.log_audit(c,'users','INVITATION_RESEND_REQUESTED','church_invitation','81000000-0000-4000-8000-000000000001');
  perform public.log_audit(c,'users','INVITATION_RENEWED','church_invitation','81000000-0000-4000-8000-000000000001');
  perform public.log_audit(c,'members','EXPORT_MEMBER_REPORT','member',
    p_metadata=>'{"format":"pdf","kind":"simplified","count":2,"scope":"unknown","untrusted":"ignored"}');
  perform public.log_audit(c,'members','EXPORT_MEMBER_SHEET','member',m,p_description=>'untrusted');
  perform public.log_audit(c,'members','EXPORT_MEMBER_FINANCE','member',m,p_metadata=>'{"format":"thermal","intent":"print"}');
  perform public.log_audit(c,'organization','EXPORT_REGION_REPORT','region','25000000-0000-4000-8000-000000000001');
  perform public.log_audit(c,'organization','EXPORT_CONGREGATION_REPORT','congregation');
  perform public.log_audit(c,'EVENTS','EXPORT_REPORT','EVENT','71000000-0000-4000-8000-000000000001',p_entity_label=>'untrusted');
end $$;
reset role;

set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$
declare c constant uuid := '20000000-0000-4000-8000-000000000001';
begin
  perform public.log_audit(c,'members','EXPORT_MEMBER_SHEET','member','51000000-0000-4000-8000-000000000002');
  perform pg_temp.expect_denied(c,'members','EXPORT_MEMBER_SHEET','member','51000000-0000-4000-8000-000000000001');
  perform pg_temp.expect_denied(c,'organization','EXPORT_CONGREGATION_REPORT','congregation','30000000-0000-4000-8000-000000000001');
  perform pg_temp.expect_denied(c,'EVENTS','EXPORT_REPORT','EVENT','71000000-0000-4000-8000-000000000001');
end $$;
reset role;

set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
set local role authenticated;
select pg_temp.expect_denied('20000000-0000-4000-8000-000000000001','members','EXPORT_MEMBER_REPORT','member');
reset role;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
update public.user_church_access set status='INACTIVE' where id='40000000-0000-4000-8000-000000000003';
set local role authenticated;
select pg_temp.expect_denied('20000000-0000-4000-8000-000000000001','members','EXPORT_MEMBER_REPORT','member');
reset role;
set local request.jwt.claim.sub='';
set local role authenticated;
select pg_temp.expect_denied('20000000-0000-4000-8000-000000000001','members','EXPORT_MEMBER_REPORT','member');
reset role;
set local role service_role;
select public.log_audit('20000000-0000-4000-8000-000000000001','system','LOCAL_SYSTEM_TEST');
reset role;

do $$
begin
  assert (select count(*)=3 from public.audit_logs where action='MEMBER_CREATED');
  assert (select count(*)=2 from public.audit_logs where action in ('INVITATION_RESEND_REQUESTED','INVITATION_RENEWED')
    and entity_id='81000000-0000-4000-8000-000000000001' and actor_profile_id='10000000-0000-4000-8000-000000000001');
  assert (select count(*)=1 from public.audit_logs where action='EXPORT_MEMBER_REPORT'
    and metadata='{"scope":"CHURCH","format":"pdf","kind":"simplified","count":2}'::jsonb);
  assert (select count(*)=1 from public.audit_logs where action='LOCAL_SYSTEM_TEST' and actor_profile_id is null);
  assert (select count(*)=6 from public.audit_logs where action like 'EXPORT_%'
    and church_id='20000000-0000-4000-8000-000000000001'
    and actor_profile_id='10000000-0000-4000-8000-000000000001');
  assert not exists(select from public.audit_logs where description='untrusted' or entity_label='untrusted');
  assert (select count(*)=1 from public.audit_logs where action='EXPORT_MEMBER_SHEET'
    and actor_profile_id='10000000-0000-4000-8000-000000000003');
end $$;
rollback;
