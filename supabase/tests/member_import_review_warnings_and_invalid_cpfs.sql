-- Fixtures sintéticas apenas em banco local. A transação reverte também as confirmações.
begin;

create function pg_temp.review_issue(code text, severity text)
returns jsonb language sql immutable as $$
  select jsonb_build_object('code', code, 'severity', severity, 'resolved', false)
$$;
grant execute on function pg_temp.review_issue(text,text) to authenticated;

do $test$
declare
  actor uuid := gen_random_uuid();
  church uuid := gen_random_uuid();
  other_church uuid := gen_random_uuid();
  region uuid := gen_random_uuid();
  destination uuid := gen_random_uuid();
  other_unit uuid := gen_random_uuid();
  foreign_unit uuid := gen_random_uuid();
  v_access_id uuid := gen_random_uuid();
  batch uuid;
  other_batch uuid;
  other_id uuid;
  existing_member uuid;
  legacy_batch uuid;
  legacy_id uuid;
  ids uuid[];
  selection uuid[];
  payload jsonb;
  items jsonb;
  invalid jsonb := pg_temp.review_issue('CPF_INVALID','ERROR');
  marital jsonb := pg_temp.review_issue('MARITAL_STATUS_UNKNOWN','WARNING');
  weak_name jsonb := pg_temp.review_issue('POSSIBLE_DUPLICATE_NAME','WARNING');
  bad_date jsonb := pg_temp.review_issue('BIRTH_DATE_INVALID','ERROR');
  state text;
begin
  if has_function_privilege('anon','public.resolve_member_import_invalid_cpfs(uuid,uuid[])','execute')
    or has_function_privilege('anon','private.resolve_member_import_invalid_cpfs(uuid,uuid[])','execute')
    or not has_function_privilege('authenticated','public.resolve_member_import_invalid_cpfs(uuid,uuid[])','execute')
    or (select prosecdef from pg_proc where oid='public.resolve_member_import_invalid_cpfs(uuid,uuid[])'::regprocedure)
    or not (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
            where oid='private.resolve_member_import_invalid_cpfs(uuid,uuid[])'::regprocedure)
    or exists (select 1 from pg_class where oid in ('public.member_import_batches'::regclass,
      'public.member_import_items'::regclass) and not relrowsecurity) then
    raise exception 'Privilégios, search_path ou RLS incorretos';
  end if;
  insert into auth.users(id,email) values (actor,actor || '@example.invalid');
  update public.profiles set status='ACTIVE' where id=actor;
  insert into public.churches(id,name) values (church,'Campo do teste'),(other_church,'Outro campo');
  insert into public.regions(id,church_id,name) values (region,church,'Regional');
  insert into public.congregations(id,church_id,name,is_headquarters,region_id) values
    (destination,church,'Destino',false,region),(other_unit,church,'Outra unidade',true,null),
    (foreign_unit,other_church,'Outra igreja',true,null);
  insert into public.app_settings(church_id) select church where not exists
    (select 1 from public.app_settings where church_id=church);
  insert into public.user_church_access(id,profile_id,church_id,role,access_scope,congregation_id)
    values (v_access_id,actor,church,'SECRETARY','CONGREGATION',destination);
  insert into public.user_permission_overrides(access_id,permission_id,effect)
    select v_access_id,p.id,'ALLOW' from public.permissions p where p.key='members.import' and p.deleted_at is null;

  payload := jsonb_build_object('church_id',church,'congregation_id',destination,
    'file_sha256',repeat('a',64),'file_size_bytes',120,'original_filename','revisao.csv');
  -- Formato enviado pela versão anterior. A linha 5 reúne erros independentes.
  select jsonb_agg(jsonb_build_object('row_number',n,'source_data','{}'::jsonb,
    'full_name','Pessoa ' || n,'normalized_name_key','pessoa ' || n,'role_raw','',
    'marital_status_raw',case when n in (2,4,11) then 'Livre ' || n end,
    'cpf',case when n=10 then '12345678909' end,
    'decision',case when n=8 then 'SKIP' else 'PENDING' end,
    'classification',case when n=8 then 'SKIPPED' when n in (2,3,11) then 'WARNING' else 'ERROR' end,
    'issues',issues) order by n) into items from (values
    (2,jsonb_build_array(marital)), (3,jsonb_build_array(weak_name)),
    (4,jsonb_build_array(invalid,marital)), (5,jsonb_build_array(invalid,bad_date)),
    (6,jsonb_build_array(invalid,pg_temp.review_issue('CPF_ALREADY_EXISTS','ERROR'))),
    (7,jsonb_build_array(invalid,pg_temp.review_issue('CPF_DUPLICATE_FILE','ERROR'))),
    (8,jsonb_build_array(invalid)), (9,jsonb_build_array(invalid)),
    (10,jsonb_build_array(pg_temp.review_issue('CPF_DUPLICATE_FILE','ERROR'))), (11,jsonb_build_array(marital))) rows(n,issues);

  perform set_config('request.jwt.claim.sub',actor::text,true);
  set local role authenticated;
  batch := public.prepare_member_import_official(payload,items);
  other_batch := public.prepare_member_import_official(
    payload || jsonb_build_object('file_sha256',repeat('b',64)),jsonb_build_array(items->0));
  select array_agg(id order by row_number) into ids from public.member_import_items
    where church_id=church and batch_id=batch;
  select id into strict other_id from public.member_import_items where church_id=church and batch_id=other_batch;
  if not exists (select 1 from public.member_import_items where id=ids[1] and classification='WARNING'
        and decision='IMPORT' and marital_status is null and issues=jsonb_build_array(marital))
    or not exists (select 1 from public.member_import_items where id=ids[2] and classification='ERROR'
        and decision='PENDING' and issues->0->>'severity'='ERROR')
    or not exists (select 1 from public.member_import_batches where id=batch and status='REVIEW'
        and warning_rows=2 and error_rows=7 and skipped_rows=1) then
    raise exception 'Preparação antiga incompatível com as regras de revisão';
  end if;
  legacy_batch := public.prepare_member_import_official(payload || jsonb_build_object('file_sha256',repeat('c',64)),
    jsonb_build_array((items->0) || '{"source_data":{"cpf":"ilegível","cep":"desconhecido"},"issues":[],"decision":"IMPORT"}'));
  select id into strict legacy_id from public.member_import_items where church_id=church and batch_id=legacy_batch
    and classification='ERROR' and decision='PENDING' and cpf is null and zip_code is null
    and issues @> '[{"code":"CPF_INVALID","severity":"ERROR"},{"code":"ZIP_CODE_INVALID","severity":"WARNING"}]';
  if public.resolve_member_import_invalid_cpfs(legacy_batch,array[legacy_id]) <> 1 then
    raise exception 'CPF não numérico de versão anterior sem resolução';
  end if;
  if not exists (select 1 from public.member_import_items where id=legacy_id and classification='WARNING'
      and jsonb_array_length(issues)=2 and issues @> '[{"code":"CPF_INVALID","resolved":true}]')
    or not exists (select 1 from public.member_import_batches where id=legacy_batch and status='READY') then
    raise exception 'Dispensa de CPF reaberta ou CEP textual bloqueante';
  end if;
  -- O mapeamento opcional de uma linha é independente das demais.
  perform public.resolve_member_import_mapping(batch,'MARITAL_STATUS','Livre 11','MARRIED');

  begin
    perform public.resolve_member_import_invalid_cpfs(batch,array[ids[3],other_id]);
    raise exception 'Seleção de outro lote aceita';
  exception when raise_exception then if sqlerrm <> 'IMPORT_ITEM_NOT_FOUND' then raise; end if; end;
  begin
    perform public.resolve_member_import_invalid_cpfs(batch,array[]::uuid[]);
    raise exception 'Seleção vazia aceita';
  exception when raise_exception then if sqlerrm <> 'IMPORT_ITEM_SELECTION_INVALID' then raise; end if; end;
  begin
    perform public.resolve_member_import_invalid_cpfs(batch,array_fill(ids[3],array[501]));
    raise exception 'Limite do lote ignorado';
  exception when raise_exception then if sqlerrm <> 'IMPORT_ITEM_SELECTION_INVALID' then raise; end if; end;
  if exists (select 1 from public.member_import_items where id=ids[3] and issues->0->>'resolved'='true') then
    raise exception 'Seleção inválida alterou uma linha';
  end if;

  perform set_config('request.jwt.claim.sub','',true);
  begin
    perform public.resolve_member_import_invalid_cpfs(batch,array[ids[3]]);
    raise exception 'Operação aceita sem usuário';
  exception when raise_exception then if sqlerrm <> 'AUTH_REQUIRED' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  reset role;
  update public.user_permission_overrides set effect='DENY'
    where user_permission_overrides.access_id=v_access_id and permission_id in
      (select id from public.permissions where key='members.import');
  set local role authenticated;
  begin
    perform public.resolve_member_import_invalid_cpfs(batch,array[ids[3]]);
    raise exception 'Operação aceita sem permissão';
  exception when raise_exception then if sqlerrm <> 'IMPORT_PERMISSION_DENIED' then raise; end if; end;
  reset role;
  update public.user_permission_overrides set effect='ALLOW'
    where user_permission_overrides.access_id=v_access_id and permission_id in
      (select id from public.permissions where key='members.import');
  update public.member_import_batches set congregation_id=other_unit where id=other_batch;
  set local role authenticated;
  begin
    perform public.resolve_member_import_invalid_cpfs(other_batch,array[other_id]);
    raise exception 'Operação aceita em outra congregação';
  exception when raise_exception then if sqlerrm <> 'IMPORT_PERMISSION_DENIED' then raise; end if; end;
  reset role;
  insert into public.member_import_batches(church_id,congregation_id,original_filename,worksheet_name,
    file_size_bytes,file_sha256,created_by) values (other_church,foreign_unit,'outra.csv','Teste',1,repeat('f',64),actor)
    returning id into other_batch;
  set local role authenticated;
  begin
    perform public.resolve_member_import_invalid_cpfs(other_batch,array[ids[3]]);
    raise exception 'Operação aceita em outra igreja';
  exception when raise_exception then if sqlerrm <> 'IMPORT_PERMISSION_DENIED' then raise; end if; end;

  selection := array[ids[3],ids[3],ids[4],ids[5],ids[6],ids[7],ids[9]];
  if public.resolve_member_import_invalid_cpfs(batch,selection) <> 2 then
    raise exception 'Contagem de CPFs resolvidos divergente';
  end if;
  if public.resolve_member_import_invalid_cpfs(batch,selection) <> 0 then
    raise exception 'Resolução em lote deixou de ser idempotente';
  end if;
  if not exists (select 1 from public.member_import_items where id=ids[3] and cpf is null
      and decision='IMPORT_ANYWAY' and classification='WARNING' and issues->1=marital
      and issues->0 @> '{"resolved":true,"resolution":"IMPORTED_WITHOUT_CPF"}')
    or not exists (select 1 from public.member_import_items where id=ids[4] and classification='ERROR'
      and decision='PENDING' and issues->1=bad_date)
    or exists (select 1 from public.member_import_items where id=any(array[ids[5],ids[6],ids[7],ids[8]])
      and issues->0 <> invalid)
    or not exists (select 1 from public.member_import_items where id=ids[7] and decision='SKIP')
    or not exists (select 1 from public.member_import_items where id=ids[9] and cpf is not null)
    or not exists (select 1 from public.member_import_batches where id=batch and status='REVIEW' and error_rows=6) then
    raise exception 'Resolução alterou conflitos, linhas omitidas ou outras decisões';
  end if;

  -- Mantém o fluxo individual, a revisão de homônimos e a confirmação real.
  perform public.resolve_member_import_official_item(batch,ids[2],'IMPORT_AS_NEW');
  perform public.resolve_member_import_official_item(batch,ids[4],'IMPORT_WITHOUT_BIRTH_DATE');
  perform public.resolve_member_import_official_item(batch,ids[5],'SKIP');
  perform public.resolve_member_import_official_item(batch,ids[6],'SKIP');
  reset role;
  insert into public.members(church_id,congregation_id,full_name)
    values (church,destination,'Pessoa cadastrada após a análise') returning id into existing_member;
  insert into public.member_sensitive_identity(church_id,member_id,cpf)
    values (church,existing_member,'12345678909');
  set local role authenticated;
  begin
    perform public.resolve_member_import_official_item(batch,ids[9],'IMPORT_WITHOUT_CPF');
    raise exception 'CPF cadastrado após a preparação foi descartado';
  exception when raise_exception then if sqlerrm <> 'IMPORT_CPF_CONFLICT' then raise; end if; end;
  if not exists (select 1 from public.member_import_items where id=ids[9] and cpf is not null
    and issues->0 = pg_temp.review_issue('CPF_DUPLICATE_FILE','ERROR') and decision='PENDING') then
    raise exception 'Revisão individual alterou a linha em conflito';
  end if;
  perform public.resolve_member_import_official_item(batch,ids[9],'SKIP');
  if public.resolve_member_import_invalid_cpfs(batch,array_fill(ids[8],array[500])) <> 1 then
    raise exception 'Seleção do tamanho máximo falhou';
  end if;
  if not exists (select 1 from public.member_import_batches where id=batch and status='READY' and error_rows=0) then
    raise exception 'Avisos impediram a confirmação';
  end if;
  perform public.execute_member_import(batch);
  reset role;
  if (select count(*) from public.members where church_id=church and source_import_batch_id=batch) <> 6
    or not exists (select 1 from public.members where church_id=church and source_import_batch_id=batch
      and full_name='Pessoa 4' and marital_status is null)
    or not exists (select 1 from public.members where church_id=church and source_import_batch_id=batch
      and full_name='Pessoa 11' and marital_status='MARRIED')
    or exists (select 1 from public.member_sensitive_identity s join public.members m
      on m.church_id=s.church_id and m.id=s.member_id where m.source_import_batch_id=batch and s.cpf is not null) then
    raise exception 'CPFs, estado civil ou quantidade final divergentes';
  end if;
  foreach state in array array['COMPLETED','ROLLED_BACK','PROCESSING','CANCELLED'] loop
    update public.member_import_batches set status=state where id=batch;
    set local role authenticated;
    begin
      perform public.resolve_member_import_invalid_cpfs(batch,array[ids[3]]);
      raise exception 'Operação aceita em lote fechado';
    exception when raise_exception then if sqlerrm <> 'IMPORT_BATCH_INVALID_STATUS' then raise; end if; end;
    reset role;
  end loop;
  update public.member_import_batches set deleted_at=now() where id=batch;
  set local role authenticated;
  begin
    perform public.resolve_member_import_invalid_cpfs(batch,array[ids[3]]);
    raise exception 'Operação aceita em lote excluído';
  exception when raise_exception then if sqlerrm <> 'IMPORT_BATCH_NOT_FOUND' then raise; end if; end;
end;
$test$;
rollback;
