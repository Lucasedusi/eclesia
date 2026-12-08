-- All rows are fictional and rolled back. Run on a local Supabase database.
begin;

do $test$
declare
  church uuid := gen_random_uuid(); other_church uuid := gen_random_uuid();
  actor uuid := gen_random_uuid(); login_session uuid := gen_random_uuid();
  admin_access uuid := gen_random_uuid(); unit_access uuid := gen_random_uuid();
  unit_id uuid := gen_random_uuid();
  routine oid := 'public.update_church_settings(uuid,uuid,jsonb)'::regprocedure;
begin
  if has_function_privilege('anon',routine,'execute') or not has_function_privilege('authenticated',routine,'execute')
     or (select prosecdef from pg_proc where oid=routine) then raise exception 'Invalid routine privileges'; end if;
  if exists (select from pg_policies where schemaname='public' and tablename='app_settings' and policyname='Church admins can update app settings')
     then raise exception 'Legacy settings policy remains'; end if;

  insert into auth.users(id,email) values(actor,actor || '@example.invalid');
  update public.profiles set status='ACTIVE' where id=actor;
  insert into auth.sessions(id,user_id,created_at,updated_at) values(login_session,actor,now(),now());
  insert into public.churches(id,name) values(church,'Igreja teste'),(other_church,'Outra igreja');
  insert into public.app_settings(church_id,display_church_name,member_code_next_number) values(church,'Nome atual',91);
  insert into public.congregations(id,church_id,name,is_headquarters) values(unit_id,church,'Sede',true);
  insert into public.user_church_access(id,church_id,profile_id,role,access_scope,congregation_id) values
    (admin_access,church,actor,'ADMIN','CHURCH',null),(unit_access,church,actor,'SECRETARY','CONGREGATION',unit_id);
  insert into public.user_permission_overrides(access_id,permission_id,effect)
    select a.id,p.id,'ALLOW' from unnest(array[admin_access,unit_access]) a(id) cross join public.permissions p
    where p.key in ('settings.view','church.update','settings.update') and p.deleted_at is null;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',login_session)::text,true);
  set local role authenticated;
  perform public.select_my_church_access(admin_access);
  perform public.update_church_settings(church,admin_access,'{"phone":"123","member_code_prefix":"cfg","member_code_padding":6}');
  if not exists (select from public.churches where id=church and phone='123' and name='Igreja teste')
     or not exists (select from public.app_settings where church_id=church and display_church_name='Nome atual'
       and member_code_prefix='CFG' and member_code_padding=6 and member_code_next_number=91) then
    raise exception 'Atomic update did not preserve untouched fields';
  end if;
  perform public.update_church_settings(church,admin_access,'{"phone":""}');
  if exists(select from public.churches where id=church and phone is not null) then raise exception 'Clear failed'; end if;
  begin
    perform public.update_church_settings(church,admin_access,'{"member_code_next_number":1}');
    raise exception 'Unexpected field accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.update_church_settings(church,admin_access,'{"member_code_padding":0}');
    raise exception 'Invalid padding accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.update_church_settings(other_church,admin_access,'{"name":"Outra"}');
    raise exception 'Wrong church accepted';
  exception when insufficient_privilege then null; end;
  perform public.select_my_church_access(unit_access);
  begin
    perform public.update_church_settings(church,admin_access,'{"name":"Outra"}');
    raise exception 'Stale access accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.update_church_settings(church,unit_access,'{"member_code_padding":5}');
    raise exception 'Wrong scope accepted';
  exception when insufficient_privilege then null; end;

  perform public.select_my_church_access(admin_access);
  reset role;
  update public.user_permission_overrides set effect='DENY' where access_id=admin_access
    and permission_id=(select id from public.permissions where key='settings.update' and deleted_at is null);
  set local role authenticated;
  perform public.update_church_settings(church,admin_access,'{"legal_name":"Institucional"}');
  begin
    perform public.update_church_settings(church,admin_access,'{"legal_name":"Indevido","member_code_padding":9}');
    raise exception 'Mixed permissions accepted';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.user_permission_overrides set effect='ALLOW' where access_id=admin_access;
  update public.app_settings set deleted_at=now() where church_id=church;
  set local role authenticated;
  begin
    perform public.update_church_settings(church,admin_access,'{"legal_name":"Parcial","member_code_prefix":"ABC"}');
    raise exception 'Missing settings reported success';
  exception when no_data_found then null; end;
  if not exists (select from public.churches where id=church and legal_name='Institucional') then
    raise exception 'Institutional update failed to roll back';
  end if;
  perform public.update_church_settings(church,admin_access,'{"phone":"456"}');
end;
$test$;
rollback;
