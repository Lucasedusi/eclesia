-- Local synthetic batch. Compare physical row versions to detect even unchanged-value writes.
begin;
do $test$
declare
  actor uuid := gen_random_uuid();
  church uuid := gen_random_uuid();
  region uuid := gen_random_uuid();
  foreign_church uuid := gen_random_uuid();
  destination uuid := gen_random_uuid();
  sibling uuid := gen_random_uuid();
  foreign_unit uuid := gen_random_uuid();
  access_id_ uuid := gen_random_uuid();
  role_id_ uuid := gen_random_uuid();
  batch uuid;
  foreign_batch uuid;
  payload jsonb;
  rows_ jsonb;
  versions tid[];
  changed integer;
  summary record;
begin
  insert into auth.users(id,email) values (actor,actor || '@example.invalid');
  update public.profiles set status='ACTIVE' where id=actor;
  insert into public.churches(id,name) values (church,'Teste'),(foreign_church,'Outro campo');
  insert into public.regions(id,church_id,name) values(region,church,'Regional');
  insert into public.congregations(id,church_id,name,is_headquarters,region_id) values
    (destination,church,'Destino',true,null),(sibling,church,'Outra unidade',false,region),(foreign_unit,foreign_church,'Outro campo',true,null);
  insert into public.roles(id,church_id,name) values(role_id_,church,'Cargo de teste');
  insert into public.user_church_access(id,profile_id,church_id,role,access_scope,congregation_id)
    values(access_id_,actor,church,'SECRETARY','CONGREGATION',destination);
  insert into public.user_permission_overrides(access_id,permission_id,effect)
    select access_id_,id,'ALLOW' from public.permissions where key='members.import' and deleted_at is null;
  payload := jsonb_build_object('church_id',church,'congregation_id',destination,'file_sha256',repeat('a',64),
    'file_size_bytes',500,'original_filename','equivalencias.csv');
  select jsonb_agg(jsonb_build_object('row_number',n,'full_name','Pessoa ' || n,'normalized_name_key','pessoa ' || n,
    'source_data','{}'::jsonb,'role_raw',case when n in (2,501) then 'Cargo da origem' else '' end,
    'marital_status_raw',case when n in (2,3) then 'Estado da origem' end,
    'gender',case when n=2 then 'FEMALE' else 'MALE' end,
    'classification',case when n=501 then 'SKIPPED' when n=2 then 'ERROR' else 'VALID' end,
    'decision',case when n=501 then 'SKIP' when n=2 then 'PENDING' else 'IMPORT' end,
    'issues',case when n in (2,501) then '[{"code":"ROLE_UNKNOWN","severity":"ERROR","resolved":false}]'::jsonb else '[]' end
      || case when n in (2,3) then '[{"code":"MARITAL_STATUS_UNKNOWN","severity":"WARNING","resolved":false}]'::jsonb else '[]' end
    ) order by n) into rows_ from generate_series(2,501) n;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  set local role authenticated;
  batch := public.prepare_member_import_official(payload,rows_);
  select array_agg(ctid order by row_number) into versions from public.member_import_items where batch_id=batch;
  perform public.resolve_member_import_mapping(batch,'ROLE','Cargo da origem',role_id_::text);
  select count(*) into changed from public.member_import_items where batch_id=batch and ctid<>versions[row_number-1];
  if changed<>2 then raise exception 'Mapear um cargo em 500 linhas reescreveu % linhas, esperado 2',changed; end if;
  if not exists(select 1 from public.member_import_items where batch_id=batch and row_number=2 and role_id=role_id_
      and role_title_variant='FEMALE' and decision='IMPORT' and classification='WARNING')
    or not exists(select 1 from public.member_import_items where batch_id=batch and row_number=501 and role_id=role_id_
      and role_title_variant='DEFAULT' and decision='SKIP' and classification='SKIPPED') then
    raise exception 'Cargo, variante ou decisão incompatível após o mapeamento'; end if;

  select array_agg(ctid order by row_number) into versions from public.member_import_items where batch_id=batch;
  perform public.resolve_member_import_mapping(batch,'ROLE','Cargo da origem',role_id_::text);
  if exists(select 1 from public.member_import_items where batch_id=batch and ctid<>versions[row_number-1]) then
    raise exception 'Repetição da mesma equivalência reescreveu linhas'; end if;
  perform public.resolve_member_import_mapping(batch,'MARITAL_STATUS','Estado da origem','MARRIED');
  select count(*) into changed from public.member_import_items where batch_id=batch and ctid<>versions[row_number-1];
  if changed<>2 or (select count(*) from public.member_import_items where batch_id=batch and row_number in (2,3)
      and marital_status='MARRIED' and decision='IMPORT')<>2 then raise exception 'Mapeamento de estado civil incorreto'; end if;
  if not exists(select 1 from public.member_import_batches where id=batch and status='READY' and total_rows=500
      and error_rows=0 and skipped_rows=1) then raise exception 'Totais ou situação do lote incorretos'; end if;

  if (select count(*) from public.get_member_import_mapping_summary(church,batch))<>2 then
    raise exception 'O resumo deve retornar dois grupos para as 500 linhas'; end if;
  select * into strict summary from public.get_member_import_mapping_summary(church,batch) where kind='ROLE';
  if summary.raw_value<>'Cargo da origem' or summary.row_count<>2 or summary.mapped_value is distinct from role_id_::text
    then raise exception 'O resumo do cargo deve incluir também a linha pulada'; end if;
  if not exists(select 1 from public.get_member_import_mapping_summary(church,batch) where kind='MARITAL_STATUS'
      and raw_value='Estado da origem' and row_count=2 and mapped_value='MARRIED') then raise exception 'Resumo civil incorreto'; end if;
  if exists(select 1 from public.get_member_import_mapping_summary(foreign_church,batch)) then raise exception 'Igreja divergente'; end if;

  reset role;
  update public.user_permission_overrides set effect='DENY' where access_id=access_id_;
  set local role authenticated;
  if exists(select 1 from public.get_member_import_mapping_summary(church,batch)) then raise exception 'Resumo sem permissão'; end if;
  begin
    perform public.resolve_member_import_mapping(batch,'ROLE','Cargo da origem',role_id_::text);
    raise exception 'Mapeamento sem permissão';
  exception when raise_exception then if sqlerrm<>'IMPORT_PERMISSION_DENIED' then raise; end if; end;
  reset role;
  update public.user_permission_overrides set effect='ALLOW' where access_id=access_id_;
  -- A historical group can contain different values. The final sheet row wins, including null.
  update public.member_import_items set role_id=null where batch_id=batch and row_number=501;
  update public.member_import_batches set status='COMPLETED' where id=batch;
  set local role authenticated;
  if not exists(select 1 from public.get_member_import_mapping_summary(church,batch)
      where kind='ROLE' and row_count=2 and mapped_value is null) then raise exception 'Resumo histórico divergente'; end if;
  begin
    perform public.resolve_member_import_mapping(batch,'ROLE','Cargo da origem',role_id_::text);
    raise exception 'Mapeamento aceito em lote concluído';
  exception when raise_exception then if sqlerrm<>'IMPORT_BATCH_INVALID_STATUS' then raise; end if; end;

  reset role;
  insert into public.member_import_batches(church_id,congregation_id,original_filename,worksheet_name,file_size_bytes,file_sha256,created_by)
    values(foreign_church,foreign_unit,'outra.csv','Teste',1,repeat('b',64),actor) returning id into foreign_batch;
  insert into public.member_import_items(church_id,batch_id,row_number,source_data,full_name,normalized_name_key,role_raw,classification,decision,issues)
    values(foreign_church,foreign_batch,2,'{}','Outro membro','outro membro','Outro cargo','VALID','IMPORT','[]');
  update public.member_import_batches set congregation_id=sibling where id=batch;
  set local role authenticated;
  if exists(select 1 from public.get_member_import_mapping_summary(foreign_church,foreign_batch))
    or exists(select 1 from public.get_member_import_mapping_summary(church,batch)) then raise exception 'Resumo fora do escopo'; end if;
  begin
    perform public.resolve_member_import_mapping(batch,'MARITAL_STATUS','Estado da origem','SINGLE');
    raise exception 'Mapeamento aceito fora do escopo';
  exception when raise_exception then if sqlerrm<>'IMPORT_PERMISSION_DENIED' then raise; end if; end;
  if has_function_privilege('anon','public.get_member_import_mapping_summary(uuid,uuid)','execute')
    or (select prosecdef from pg_proc where oid='public.get_member_import_mapping_summary(uuid,uuid)'::regprocedure)
    then raise exception 'Privilégios incorretos na leitura'; end if;
end;
$test$;
rollback;
