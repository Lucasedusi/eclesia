-- Run only against a local database. All fixture changes roll back.
begin;
\ir finance_fixture.sql
insert into public.members (church_id, congregation_id, full_name, whatsapp)
select '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
       'Lista ' || lpad(i::text, 2, '0'), '11999999999' from generate_series(1,25) i;
insert into public.members (id, church_id, congregation_id, full_name) values
('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','Lista 100%'),
('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003','Outra igreja');
insert into public.member_sensitive_identity(church_id,member_id,cpf) values
 ('20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','00000000191');

create function pg_temp.list(p jsonb, count_only boolean default false, access_number integer default 1) returns jsonb language sql as $$
  select case when count_only then result else result->'rows' end from (
    select public.get_member_list_with_access_context('20000000-0000-4000-8000-000000000001',
      ('40000000-0000-4000-8000-' || lpad(access_number::text,12,'0'))::uuid,
      '{"sort":"name_asc","status":"ACTIVE"}'::jsonb || p, count_only) result) q;
$$;
grant execute on function pg_temp.list(jsonb,boolean,integer) to authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;
do $$ begin
  assert not has_function_privilege('anon','public.get_member_list_with_access_context(uuid,uuid,jsonb,boolean)','execute');
  assert pg_temp.list('{}',true) = '26'::jsonb;
  assert jsonb_array_length(pg_temp.list('{}')) = 21;
  assert jsonb_array_length(pg_temp.list('{"page":2}')) = 6;
  assert pg_temp.list('{}')->20 = pg_temp.list('{"page":2}')->0;
  assert pg_temp.list('{"search":"0%"}',true) = '1'::jsonb;
  assert pg_temp.list('{"search":"0000191"}')->0->>'fullName' = 'Lista 100%';
  assert pg_temp.list('{"sort":"name_desc"}')->0->>'fullName' = 'Lista 25';
  assert pg_temp.list('{"regionId":"25000000-0000-4000-8000-000000000001"}',true) = '25'::jsonb;
  assert pg_temp.list('{"search":"Outra"}') = '[]'::jsonb;
  assert pg_temp.list('{}',false,3) = '[]'::jsonb;
end $$;
reset role;
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000003',id,'DENY' from public.permissions
where deleted_at is null and key in ('members.view_sensitive_identity','members.view_full','members.restore');
update public.members set whatsapp='11999999999' where id='60000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
set local role authenticated;
do $$ begin
  assert pg_temp.list('{}',true,3) = '1'::jsonb;
  assert pg_temp.list('{}',false,3)->0->>'fullName' = 'Lista 100%';
  assert pg_temp.list('{}',false,3)->0->>'whatsapp' is null;
  assert pg_temp.list('{"search":"0000191"}',true,3) = '0'::jsonb;
  assert pg_temp.list('{"congregationId":"30000000-0000-4000-8000-000000000001"}',false,3) = '[]'::jsonb;
end $$;
reset role;
update public.members set deleted_at=now() where id='60000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin assert pg_temp.list('{"archived":true}',false,3) = '[]'::jsonb; end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin assert pg_temp.list('{"archived":true}',true) = '1'::jsonb; end $$;
reset role;
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000001',id,'DENY' from public.permissions
where deleted_at is null and key='members.view_basic';
set local role authenticated;
do $$ begin
  assert pg_temp.list('{}') = '[]'::jsonb;
  assert pg_temp.list('{}',true) = '0'::jsonb;
end $$;
rollback;
