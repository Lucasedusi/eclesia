-- Synthetic fixtures. Exercise both read RPCs with the same selected access as the app.
begin;

create function pg_temp.check_lookup(church uuid, expected_names uuid[], expected_cpfs uuid[])
returns void language plpgsql as $$
declare
  actual uuid[];
  expected uuid[];
begin
  select array_agg(member_id order by member_id) into actual
  from public.get_member_import_duplicate_candidates(church,
    '[{"name_key":"  ana silva ","birth_date":"1980-01-01"},{"name_key":"ana silva","birth_date":"1980-01-01"},{"name_key":" "}]');
  select array_agg(id order by id) into expected from unnest(expected_names) id;
  if actual is distinct from expected then raise exception 'Candidatos por nome ou data divergentes'; end if;

  select array_agg(member_id order by member_id) into actual
  from public.get_member_import_cpf_matches(church,
    array['00000000191','00000000272','00000000353','00000000434','00000000515','00000000191','',null]);
  select array_agg(id order by id) into expected from unnest(expected_cpfs) id;
  if actual is distinct from expected then raise exception 'Conflitos por CPF divergentes'; end if;
end;
$$;
grant execute on function pg_temp.check_lookup(uuid,uuid[],uuid[]) to authenticated;

do $test$
declare
  church uuid := gen_random_uuid(); foreign_church uuid := gen_random_uuid();
  unit_a uuid := gen_random_uuid(); unit_b uuid := gen_random_uuid(); foreign_unit uuid := gen_random_uuid();
  region uuid := gen_random_uuid(); actor uuid := gen_random_uuid(); session_id_ uuid := gen_random_uuid();
  church_access uuid := gen_random_uuid(); unit_access uuid := gen_random_uuid();
  active_a uuid := gen_random_uuid(); no_dob uuid := gen_random_uuid(); archived_member uuid := gen_random_uuid();
  active_b uuid := gen_random_uuid(); other_dob uuid := gen_random_uuid(); foreign_member uuid := gen_random_uuid();
begin
  if exists (select 1 from pg_proc p where p.oid in (
      'public.get_member_import_duplicate_candidates(uuid,jsonb)'::regprocedure,
      'public.get_member_import_cpf_matches(uuid,text[])'::regprocedure)
    and (p.prosecdef or has_function_privilege('anon',p.oid,'EXECUTE')
      or not has_function_privilege('authenticated',p.oid,'EXECUTE'))) then
    raise exception 'Privilégios inválidos na busca por duplicidades'; end if;
  insert into auth.users(id,email) values(actor,actor || '@example.invalid');
  update public.profiles set status='ACTIVE' where id=actor;
  insert into auth.sessions(id,user_id,created_at,updated_at) values(session_id_,actor,now(),now());
  insert into public.churches(id,name) values(church,'Campo de teste'),(foreign_church,'Outro campo');
  insert into public.regions(id,church_id,name) values(region,church,'Regional');
  insert into public.congregations(id,church_id,name,is_headquarters,region_id) values
    (unit_a,church,'Sede',true,null),(unit_b,church,'Outra unidade',false,region),(foreign_unit,foreign_church,'Sede',true,null);
  insert into public.user_church_access(id,church_id,profile_id,role,access_scope,congregation_id) values
    (church_access,church,actor,'SECRETARY','CHURCH',null),(unit_access,church,actor,'SECRETARY','CONGREGATION',unit_a);
  insert into public.user_permission_overrides(access_id,permission_id,effect)
    select a.id,p.id,'ALLOW' from unnest(array[church_access,unit_access]) a(id) cross join public.permissions p
    where p.key in ('members.import','members.view_basic','members.restore','members.view_sensitive_identity','members.credentials.issue')
      and p.deleted_at is null;
  insert into public.members(id,church_id,congregation_id,full_name,birth_date,deleted_at) values
    (active_a,church,unit_a,'Ána  Silva','1980-01-01',null),(no_dob,church,unit_a,'Ana Silva',null,null),
    (archived_member,church,unit_a,'Ana Silva','1980-01-01',now()),(active_b,church,unit_b,'Ana Silva','1980-01-01',null),
    (other_dob,church,unit_a,'Ana Silva','1982-01-01',null),(foreign_member,foreign_church,foreign_unit,'Ana Silva','1980-01-01',null);
  insert into public.member_sensitive_identity(member_id,church_id,cpf,deleted_at) values
    (active_a,church,'00000000191',null),(no_dob,church,'00000000272',now()),(archived_member,church,'00000000353',null),
    (active_b,church,'00000000434',null),(other_dob,church,'00000000515',null),(foreign_member,foreign_church,'00000000191',null);

  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',session_id_)::text,true);
  set local role authenticated;
  perform public.select_my_church_access(church_access);
  perform pg_temp.check_lookup(church,array[active_a,no_dob,archived_member,active_b],array[active_a,active_b,other_dob]);
  perform pg_temp.check_lookup(foreign_church,'{}','{}');
  if (select count(*) from public.get_member_import_cpf_matches(church,array_fill('00000000191'::text,array[500]))) <> 1
    or exists(select from public.get_member_import_cpf_matches(church,array_fill('00000000191'::text,array[501]))) then
    raise exception 'Limite do lote ou deduplicação de CPFs incorretos'; end if;
  if not exists (select from public.get_member_import_duplicate_candidates(church,'[{"name_key":"ana silva"}]') c
      where c.member_id=other_dob and not c.archived and c.congregation_id=unit_a and c.birth_date='1982-01-01')
    or not exists (select from public.get_member_import_duplicate_candidates(church,'[{"name_key":"ana silva"}]') c
      where c.member_id=archived_member and c.archived)
    or not exists (select from public.get_member_import_cpf_matches(church,array['00000000191']) c
      where c.member_id=active_a and c.full_name='Ána  Silva' and c.cpf='00000000191') then
    raise exception 'Dados de revisão incorretos'; end if;

  perform public.select_my_church_access(unit_access);
  perform pg_temp.check_lookup(church,array[active_a,no_dob,archived_member],array[active_a,other_dob]);
  reset role;
  update public.user_permission_overrides set effect='DENY' where access_id=unit_access and permission_id in
    (select id from public.permissions where key in ('members.restore','members.view_sensitive_identity'));
  set local role authenticated;
  -- Issuing credentials also allows this active identity read under the existing policy.
  perform pg_temp.check_lookup(church,array[active_a,no_dob],array[active_a,other_dob]);
  reset role;
  update public.user_permission_overrides set effect='DENY' where access_id=unit_access and permission_id in
    (select id from public.permissions where key='members.credentials.issue');
  set local role authenticated;
  perform pg_temp.check_lookup(church,array[active_a,no_dob],'{}');
  reset role;
  update public.user_permission_overrides set effect='DENY' where access_id=church_access and permission_id in
    (select id from public.permissions where key='members.view_basic');
  set local role authenticated;
  perform public.select_my_church_access(church_access);
  perform pg_temp.check_lookup(church,array[archived_member],'{}');
  reset role;
  update public.user_permission_overrides set effect='ALLOW' where access_id=unit_access and permission_id in
    (select id from public.permissions where key='members.view_sensitive_identity');
  update public.user_permission_overrides set effect='DENY' where access_id=unit_access and permission_id in
    (select id from public.permissions where key='members.import');
  set local role authenticated;
  perform public.select_my_church_access(unit_access);
  perform pg_temp.check_lookup(church,'{}','{}');
end;
$test$;
rollback;
