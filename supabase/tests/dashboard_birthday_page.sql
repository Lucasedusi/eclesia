-- Disposable database only. No changes survive the test.
begin;
\ir finance_fixture.sql
do $$ declare fn regprocedure := 'public.get_dashboard_birthday_page(uuid,uuid,integer[],integer)'::regprocedure;
begin
  assert not has_function_privilege('anon',fn,'execute');
  assert not has_function_privilege('service_role',fn,'execute');
  assert has_function_privilege('authenticated',fn,'execute');
  assert (select not prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid=fn);
end $$;

insert into public.members(church_id,congregation_id,member_code,full_name,birth_date,whatsapp)
select '20000000-0000-4000-8000-000000000001',
  ('30000000-0000-4000-8000-00000000000'||(1+i%2))::uuid, lpad(i::text,5,'0'), 'Teste '||lpad(i::text,2,'0'),
  case when i=23 then date '2000-12-31' when i=24 then date '2000-02-29' else date '2000-01-01' end, '11999998888'
from generate_series(1,27) i;
update public.members set member_type='VISITOR' where church_id='20000000-0000-4000-8000-000000000001' and member_code='00025';
update public.members set member_status='INACTIVE' where church_id='20000000-0000-4000-8000-000000000001' and member_code='00026';
update public.members set deleted_at=now() where church_id='20000000-0000-4000-8000-000000000001' and member_code='00027';
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000003',id,'DENY' from public.permissions where key='members.view_full' and deleted_at is null;

create function pg_temp.birthdays(who int, days integer[] default array[1231,101], page int default 1, church int default 1)
returns jsonb language sql as $$
  select public.get_dashboard_birthday_page(
    ('40000000-0000-4000-8000-00000000000'||who)::uuid,
    ('20000000-0000-4000-8000-00000000000'||church)::uuid, days, page);
$$;
grant execute on function pg_temp.birthdays(integer,integer[],integer,integer) to authenticated;

set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ declare result jsonb := pg_temp.birthdays(1);
begin
  assert result->>'count'='23' and jsonb_array_length(result->'data')=20;
  assert result#>>'{data,0,birthday_mmdd}'='1231' and result#>>'{data,1,full_name}'='Teste 01';
  assert result#>>'{data,0,whatsapp}' is not null and result#>>'{data,0,congregation}' is not null;
  assert jsonb_array_length(pg_temp.birthdays(1,page=>2)->'data')=3;
  assert pg_temp.birthdays(1,page=>3)->'data'='[]'::jsonb;
  assert pg_temp.birthdays(1,array[229])->>'count'='1';
  assert pg_temp.birthdays(1,array[228,301])->>'count'='0';
  assert pg_temp.birthdays(1,array[]::integer[]) is null and pg_temp.birthdays(1,page=>0) is null;
  assert pg_temp.birthdays(1,array_fill(101,array[32])) is null;
  assert pg_temp.birthdays(1,church=>2) is null and pg_temp.birthdays(3) is null;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
do $$ declare result jsonb := pg_temp.birthdays(3);
begin
  assert result->>'count'='12' and result->>'view_contact'='false';
  assert not exists(select from jsonb_array_elements(result->'data') item where item->>'whatsapp' is not null or item->>'congregation' is not null);
  assert pg_temp.birthdays(1) is null;
end $$;
reset role;
insert into public.user_permission_overrides(access_id,permission_id,effect)
select '40000000-0000-4000-8000-000000000003',id,'DENY' from public.permissions where key='members.view_basic' and deleted_at is null;
set local role authenticated;
do $$ begin assert pg_temp.birthdays(3) is null; end $$;
rollback;
