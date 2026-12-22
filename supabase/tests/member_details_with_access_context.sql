-- Local-only fixtures. Run with psql and ON_ERROR_STOP=1.
begin;
\ir finance_fixture.sql

insert into public.members(id, church_id, congregation_id, full_name, email, gender) values
 ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','Pessoa A','fixture@example.invalid','FEMALE'),
 ('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Pessoa B',null,null),
 ('60000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','Pessoa C',null,null);
insert into public.member_sensitive_identity(church_id,member_id,cpf) values
 ('20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','00000000191');
insert into public.member_pastoral_notes(church_id,member_id,notes) values
 ('20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','Nota fictícia');
insert into public.roles(id,church_id,name,female_name) values
 ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Diácono','Diaconisa');
insert into public.member_roles(church_id,member_id,role_id,status,title_variant) values
 ('20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','ACTIVE','AUTO');

create function pg_temp.ficha(member_number int) returns jsonb language sql as $$
  select public.get_member_details_with_access_context(
    ('60000000-0000-4000-8000-' || lpad(member_number::text,12,'0'))::uuid,
    '20000000-0000-4000-8000-000000000001') -> 'member';
$$;
grant execute on function pg_temp.ficha(integer) to authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare ficha jsonb := pg_temp.ficha(1);
begin
  assert not has_function_privilege('anon','public.get_member_details_with_access_context(uuid,uuid)','execute');
  assert ficha->>'cpf' = '00000000191';
  assert ficha->>'pastoralNotes' = 'Nota fictícia';
  assert ficha->>'email' = 'fixture@example.invalid';
  assert ficha#>>'{roles,0,name}' = 'Diaconisa';
  assert pg_temp.ficha(3) = 'null'::jsonb;
end $$;
reset role;

insert into public.user_permission_overrides(access_id,permission_id,effect)
 select '40000000-0000-4000-8000-000000000003',id,'DENY'
 from public.permissions where deleted_at is null and key in
 ('members.view_sensitive_identity','members.view_full','members.view_pastoral_notes','member_roles.view','members.restore');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
set local role authenticated;
do $$
declare ficha jsonb := pg_temp.ficha(1);
begin
  assert ficha->>'fullName' = 'Pessoa A';
  assert ficha->>'cpf' is null and ficha->>'pastoralNotes' is null and ficha->>'email' is null;
  assert ficha->'roles' = '[]'::jsonb;
  assert pg_temp.ficha(2) = 'null'::jsonb;
  assert pg_temp.ficha(3) = 'null'::jsonb;
end $$;
reset role;
update public.members set deleted_at=now() where id='60000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin assert pg_temp.ficha(1) = 'null'::jsonb; end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin assert pg_temp.ficha(1)->>'archived' = 'true'; end $$;
reset role;

-- A second church is readable by this user, but only when selected.
insert into public.user_church_access(id,profile_id,church_id,role,access_scope,status) values
 ('40000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002','ADMIN','CHURCH','ACTIVE');
set local role authenticated;
do $$ begin
  assert pg_temp.ficha(3) = 'null'::jsonb;
  assert public.get_member_details_with_access_context('60000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000002')#>>'{member,fullName}' = 'Pessoa C';
end $$;
reset role;
insert into public.user_permission_overrides(access_id,permission_id,effect)
 select '40000000-0000-4000-8000-000000000001',id,'DENY' from public.permissions
 where deleted_at is null and key='members.view_basic';
set local role authenticated;
do $$ begin
  assert pg_temp.ficha(1) = 'null'::jsonb;
  assert pg_temp.ficha(2) = 'null'::jsonb;
end $$;
reset role;

-- Select a different congregation in the same signed-in session.
insert into auth.sessions(id,user_id,created_at,updated_at)
 values ('50000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003',now(),now());
insert into public.user_church_access(id,profile_id,church_id,role,access_scope,congregation_id,status) values
 ('40000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000001','VIEWER','CONGREGATION','30000000-0000-4000-8000-000000000001','ACTIVE');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","session_id":"50000000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
do $$ begin
  perform public.select_my_church_access('40000000-0000-4000-8000-000000000003');
  assert pg_temp.ficha(2) = 'null'::jsonb;
  perform public.select_my_church_access('40000000-0000-4000-8000-000000000008');
  assert pg_temp.ficha(2)->>'fullName' = 'Pessoa B';
  assert pg_temp.ficha(1) = 'null'::jsonb;
end $$;
rollback;
