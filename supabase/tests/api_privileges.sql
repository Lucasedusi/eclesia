-- Disposable local database only, as the migration owner. Never target a live project.
\set ON_ERROR_STOP on
begin;
set local plpgsql.check_asserts = on;

do $$
begin
  assert current_user = 'postgres';
  assert not exists (
    select from pg_class
    where relnamespace in ('public'::regnamespace,'private'::regnamespace)
      and relkind in ('r','p') and (not relrowsecurity
        or has_table_privilege('anon',oid,'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
        or has_table_privilege('authenticated',oid,'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN'))
  ), 'unexpected table grant or missing RLS';
  assert not exists (
    select from pg_proc where pronamespace in ('public'::regnamespace,'private'::regnamespace)
      and (has_function_privilege('anon',oid,'EXECUTE')
        or (prosecdef and not coalesce(proconfig @> array['search_path=""'],false)))
  ), 'implicit execution or unsafe search path';
  assert not has_table_privilege('authenticated','public.audit_logs','INSERT, UPDATE, DELETE');
  assert not has_any_column_privilege('authenticated','public.audit_logs','INSERT, UPDATE');
  assert has_table_privilege('authenticated','public.audit_logs','SELECT');
  assert has_table_privilege('service_role','public.audit_logs','INSERT');
  assert not exists (select from pg_policy where polrelid='public.audit_logs'::regclass and polcmd in ('a','*'));
  assert not has_function_privilege('authenticated',
    'private.log_audit(uuid,text,text,text,uuid,text,text,jsonb,jsonb,jsonb,text)','EXECUTE');
  assert exists (select from pg_proc where pronamespace='public'::regnamespace and proname='log_audit'
    and not prosecdef and has_function_privilege('authenticated',oid,'EXECUTE'));
end $$;

-- Check the effective permissions on new objects, not just the catalog defaults.
create table public.test_default_grants(id bigint generated always as identity primary key);
create table private.test_default_grants(id int);
create function public.test_default_exec() returns int language sql as 'select 1';
create function private.test_default_exec() returns int language sql as 'select 1';
do $$
declare
  actor text;
begin
  foreach actor in array array['anon','authenticated'] loop
    assert not has_table_privilege(actor,'public.test_default_grants','SELECT, INSERT, UPDATE, DELETE, TRUNCATE');
    assert not has_table_privilege(actor,'private.test_default_grants','SELECT, INSERT, UPDATE, DELETE, TRUNCATE');
    assert not has_sequence_privilege(actor,'public.test_default_grants_id_seq','SELECT, USAGE, UPDATE');
    assert not has_function_privilege(actor,'public.test_default_exec()','EXECUTE');
    assert not has_function_privilege(actor,'private.test_default_exec()','EXECUTE');
  end loop;
end $$;
set local role anon;
do $$
begin
  begin
    perform public.log_audit(null,'system','TEST');
    raise exception 'anonymous audit accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Bootstrap is the only initial enrollment. Check the trusted audit path before
-- the first administrator has an existing access to select.
insert into auth.users(id,email) values ('11000000-0000-4000-8000-000000000001','bootstrap@example.invalid');
set local request.jwt.claim.sub='11000000-0000-4000-8000-000000000001';
set local role authenticated;
select public.complete_church_onboarding('{"church_name":"Igreja de teste","headquarters_name":"Sede fictícia"}');
reset role;
do $$
begin
  assert (select count(*)=1 from public.audit_logs l
    join public.user_church_access a on a.church_id=l.church_id and a.profile_id=l.actor_profile_id
    where l.action='ONBOARDING_COMPLETED' and l.actor_profile_id=auth.uid() and a.role='ADMIN');
end $$;
rollback;
