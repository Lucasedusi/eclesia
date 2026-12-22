-- Local-only. Exercise real grants and RLS with two churches, two scopes and overrides.
begin;
\ir finance_fixture.sql
set local track_functions = 'all';
do $$ begin
  assert not has_function_privilege('anon','private.administrative_read_scopes()','execute');
  assert has_function_privilege('authenticated','private.administrative_read_scopes()','execute');
  assert (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
    where oid='private.administrative_read_scopes()'::regprocedure);
  assert not (select prosecdef from pg_proc
    where oid='public.get_organization_position_page(uuid,text,text,text,integer)'::regprocedure);
  assert not exists (select from pg_class where relnamespace='public'::regnamespace
    and relname in ('members','member_roles','member_sensitive_identity','roles','regions','congregations',
      'profiles','user_church_access','user_permission_overrides','app_settings','audit_logs',
      'church_invitations','congregation_documents') and not relrowsecurity);
end $$;

insert into public.roles (church_id, name, female_name, abbreviation, display_order)
select '20000000-0000-4000-8000-000000000001', 'Cargo ' || lpad(i::text, 3, '0'),
       case when i=45 then 'Diaconisa' end, case when i=45 then 'Diác.' end, i
from generate_series(1,45) i;
insert into public.roles(church_id,name) values ('20000000-0000-4000-8000-000000000002','Outro campo');
update public.roles set status='INACTIVE' where name='Cargo 044';
update public.roles set deleted_at=now() where name='Cargo 043';

insert into public.members(church_id,congregation_id,full_name,member_code,gender)
select '20000000-0000-4000-8000-000000000001',
  ('30000000-0000-4000-8000-00000000000'||(1+i%2))::uuid,
  'Nome '||lpad(i::text,3,'0'), 'MEM'||lpad(i::text,4,'0'), 'FEMALE'
from generate_series(1,120) i;
insert into public.member_roles(church_id,member_id,role_id)
select m.church_id,m.id,r.id from public.members m join public.roles r on r.church_id=m.church_id
where r.name='Cargo 045';
insert into public.member_sensitive_identity(church_id,member_id,cpf)
select church_id,id,'00000000191' from public.members where member_code='MEM0001';
insert into public.member_sensitive_identity(church_id,member_id,cpf)
select church_id,id,'00000000272' from public.members where member_code='MEM0002';

create function pg_temp.page(filters jsonb, count_only boolean default false, caller int default 1)
returns jsonb language sql as $$
  select public.get_member_list_with_access_context('20000000-0000-4000-8000-000000000001',
    ('40000000-0000-4000-8000-'||lpad(caller::text,12,'0'))::uuid, filters, count_only);
$$;
grant execute on function pg_temp.page(jsonb,boolean,integer) to authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  summary jsonb;
  items jsonb;
  before_calls bigint;
  role_filter uuid;
begin
  assert not has_function_privilege('anon','public.get_member_list_with_access_context(uuid,uuid,jsonb,boolean)','execute');
  assert pg_temp.page('{"search":"000.000.001-91"}', true) = '1'::jsonb;
  assert pg_temp.page('{"search":"0000191"}')#>>'{rows,0,memberCode}'='MEM0001';
  assert pg_temp.page('{"search":"mem0120"}')#>>'{rows,0,fullName}'='Nome 120';
  assert pg_temp.page('{"search":"MEM0191"}',true)='0'::jsonb, 'alphanumeric code matched a CPF fragment';
  assert pg_temp.page('{"search":"0001"}',true)='1'::jsonb, 'same code and identity counted twice';
  assert pg_temp.page('{"search":"%_"}',true)='0'::jsonb;
  select id into strict role_filter from public.roles where name='Cargo 045';
  assert pg_temp.page(jsonb_build_object('roleId',role_filter),true)='120'::jsonb;
  items := pg_temp.page('{"sort":"code","page":6}')->'rows';
  assert jsonb_array_length(items)=20 and items->0->>'memberCode'='MEM0101';
  assert items->19->>'role'='Diaconisa' and not (items->0 ? 'cpf');
  assert pg_temp.page('{"page":7}')->'rows'='[]'::jsonb;
  assert pg_temp.page('{"sort":"name_desc","pageSize":50,"page":2}')#>>'{rows,0,memberCode}'='MEM0070';
  select coalesce(pg_stat_get_xact_function_calls('public.get_my_permissions(uuid)'::regprocedure),0) into before_calls;
  summary := public.get_dashboard_member_summary('40000000-0000-4000-8000-000000000001');
  assert summary->>'total'='120' and summary#>>'{fieldRoles,0,count}'='120';
  assert summary->>'roles' is null and jsonb_array_length(summary->'congregations')=2;
  assert coalesce(pg_stat_get_xact_function_calls('public.get_my_permissions(uuid)'::regprocedure),0)
    - before_calls < 40, 'permissions recalculated per role assignment';
end $$;
reset role;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$ begin
  assert (select count(*) from public.member_roles)=60;
  assert (select count(*) from public.member_sensitive_identity)=1;
  assert (select count(*) from public.user_church_access)=1;
  assert (select count(*) from public.profiles)=1;
  assert not exists(select from public.regions);
  assert (select count(*) from public.congregations)=1;
  assert pg_temp.page('{"search":"00000000272"}',true,3)='0'::jsonb;
  assert pg_temp.page('{"search":"MEM0120"}',true,3)='0'::jsonb;
  assert public.get_dashboard_member_summary('40000000-0000-4000-8000-000000000001') is null;
  assert public.get_dashboard_member_summary('40000000-0000-4000-8000-000000000003')#>>'{roles,0,count}'='60';
end $$;
reset role;
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000003',id,'DENY' from public.permissions
where deleted_at is null and key in ('member_roles.view','members.view_sensitive_identity','members.credentials.issue');
set local role authenticated;
do $$ begin
  assert not exists(select from public.member_sensitive_identity);
  assert not exists(select from public.member_roles);
  assert pg_temp.page('{"search":"000.000.001-91"}',true,3)='0'::jsonb;
  assert public.get_dashboard_member_summary('40000000-0000-4000-8000-000000000003')->>'roles' is null;
end $$;
reset role;
-- Credential issuance can read the in-scope identity, never use it as a search oracle.
update public.user_permission_overrides o set effect='ALLOW' from public.permissions p
where o.access_id='40000000-0000-4000-8000-000000000003' and p.id=o.permission_id
  and p.key='members.credentials.issue';
set local role authenticated;
do $$ begin
  assert (select count(*) from public.member_sensitive_identity)=1;
  assert pg_temp.page('{"search":"00000000191"}',true,3)='0'::jsonb;
  assert not exists(select from public.member_roles);
end $$;
reset role;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  church uuid := '20000000-0000-4000-8000-000000000001';
  page jsonb;
begin
  assert not has_function_privilege('anon','public.get_organization_position_page(uuid,text,text,text,integer)','execute');
  page := public.get_organization_position_page(church,'','ALL','ORDER',2);
  assert page->>'total'='44' and jsonb_array_length(page->'items')=20 and page#>>'{items,0,name}'='Cargo 021';
  page := public.get_organization_position_page(church,'','ALL','ORDER',99);
  assert page->>'page'='3' and jsonb_array_length(page->'items')=4;
  assert public.get_organization_position_page(church,'diac.','ACTIVE','NAME',1)#>>'{items,0,femaleName}'='Diaconisa';
  assert public.get_organization_position_page(church,'','INACTIVE','CREATED',1)->>'total'='1';
  assert public.get_organization_position_page(church,'%','ALL','NAME',1)->>'total'='0';
  assert public.get_organization_position_page('20000000-0000-4000-8000-000000000002','','ALL','ORDER',1) is null;
end $$;
reset role;

-- The merged policies keep the separate rules for invited users, managers and readers.
insert into public.app_settings(church_id)
select id from public.churches where id in ('20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002');
insert into public.audit_logs(church_id,actor_profile_id,module,action)
select church_id,auth.uid(),'admin_read_test','SELECT' from public.app_settings
where church_id in ('20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002');
insert into public.church_invitations(church_id,invited_name,email,email_normalized,token_hash,role,access_scope,invited_by)
select church_id,'Teste',email,email,md5(email),'SECRETARY','CHURCH',auth.uid()
from (values ('20000000-0000-4000-8000-000000000001'::uuid,'invite-a@example.invalid'),
             ('20000000-0000-4000-8000-000000000002'::uuid,'invite-b@example.invalid')) t(church_id,email);
insert into public.congregation_documents(church_id,congregation_id,title,original_file_name,storage_path,
  mime_type,file_size,upload_status,uploaded_by,deleted_at,deleted_by)
select '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  'Teste','test.pdf','admin-read-test/'||i,'application/pdf',1,
  case when i=1 then 'PENDING' else 'ACTIVE' end,auth.uid(),
  case when i=3 then now() end,case when i=3 then auth.uid() end
from generate_series(1,3) i;
set local role authenticated;
do $$ begin
  assert (select count(*) from public.app_settings)=1;
  assert (select count(*) from public.audit_logs where module='admin_read_test')=1;
  assert (select count(*) from public.church_invitations where email_normalized like 'invite-%@example.invalid')=1;
  assert (select count(*) from public.congregation_documents where storage_path like 'admin-read-test/%')=3;
end $$;
reset role;
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000001',id,'DENY' from public.permissions
where deleted_at is null and key in ('congregation_documents.manage','users.view','audit.view');
set local role authenticated;
do $$ begin
  assert (select count(*) from public.congregation_documents where storage_path like 'admin-read-test/%')=1;
  assert not exists (select from public.congregation_documents where deleted_at is not null or upload_status='PENDING');
  assert not exists (select from public.audit_logs where module='admin_read_test');
  assert not exists (select from public.church_invitations where email_normalized like 'invite-%@example.invalid');
  assert (select count(*) from public.profiles)=1;
  assert (select count(*) from public.user_church_access)=1;
end $$;
reset role;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000003","email":"INVITE-B@example.invalid"}';
set local role authenticated;
do $$ begin
  assert (select count(*) from public.church_invitations)=1;
  assert (select email_normalized from public.church_invitations)='invite-b@example.invalid';
  assert not exists (select from public.congregation_documents);
  assert not exists (select from public.app_settings where church_id='20000000-0000-4000-8000-000000000002');
end $$;
reset role;
rollback;
