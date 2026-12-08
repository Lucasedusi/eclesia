begin;
set local lock_timeout = '5s';

create or replace function private.member_import_requires_decision(p_issues jsonb)
returns boolean
language sql immutable security invoker set search_path = ''
as $$
  select exists (
    select 1 from jsonb_array_elements(p_issues) issue
    where issue->>'severity' = 'ERROR' and not coalesce((issue->>'resolved')::boolean, false)
  );
$$;

-- All callers mutate the batch. Acquire the same lock before reading the status or
-- touching items, including in the older single-item and mapping RPCs.
create or replace function private.assert_member_import_access(p_batch_id uuid)
returns public.member_import_batches
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_batch public.member_import_batches%rowtype;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_batch from public.member_import_batches b
  where b.id = p_batch_id and b.deleted_at is null for update;
  if not found then raise exception 'IMPORT_BATCH_NOT_FOUND'; end if;
  if not public.has_permission(v_batch.church_id, 'members.import')
     or not public.can_access_congregation(v_batch.church_id, v_batch.congregation_id) then
    raise exception 'IMPORT_PERMISSION_DENIED';
  end if;
  return v_batch;
end;
$$;

-- Single-item review can discard a valid CPF duplicated within the file.
-- Recheck its current ownership before it disappears from the confirmation query.
do $migration$
declare
  definition text := pg_get_functiondef('private.resolve_member_import_item(uuid,uuid,text)'::regprocedure);
  original text := $sql$  elsif p_resolution = 'IMPORT_WITHOUT_CPF' then
    if exists ($sql$;
  guarded text := $sql$  elsif p_resolution = 'IMPORT_WITHOUT_CPF' then
    if v_item.cpf is not null and exists (
      select 1 from public.member_sensitive_identity identity
      where identity.church_id = v_batch.church_id and identity.cpf = v_item.cpf
        and identity.deleted_at is null
    ) then raise exception 'IMPORT_CPF_CONFLICT'; end if;
    if exists ($sql$;
begin
  if strpos(definition, original) = 0 then
    raise exception 'Definição inesperada da revisão individual de CPF';
  end if;
  execute replace(definition, original, guarded);
end;
$migration$;

-- Pre-existing parsers accepted a nonblank CPF/CEP containing no digits as empty.
-- A resolved issue still counts as present, preserving prior operator decisions.
create or replace function private.member_import_missing_text_issue(p_raw text, p_issues jsonb, p_code text)
returns boolean
language sql immutable security invoker set search_path = ''
as $$
  select p_raw ~ '[^[:space:]]' and p_raw !~ '[0-9]'
    and not p_issues @> jsonb_build_array(jsonb_build_object('code',p_code));
$$;
revoke all on function private.member_import_missing_text_issue(text,jsonb,text) from public, anon;
grant execute on function private.member_import_missing_text_issue(text,jsonb,text) to authenticated;

-- Older preparers send a PENDING decision for marital status and a WARNING
-- for a possible duplicate name. Derive both fields from the persisted issues.
create or replace function private.normalize_member_import_review()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if new.cpf is null and private.member_import_missing_text_issue(new.source_data->>'cpf',new.issues,'CPF_INVALID') then
    new.issues := new.issues || jsonb_build_object('code','CPF_INVALID','field','cpf','severity','ERROR',
      'message','O CPF informado é inválido.','resolved',false,'resolution',null);
  end if;
  if new.zip_code is null and private.member_import_missing_text_issue(new.source_data->>'cep',new.issues,'ZIP_CODE_INVALID') then
    new.issues := new.issues || jsonb_build_object('code','ZIP_CODE_INVALID','field','cep','severity','WARNING',
      'message','O CEP deve possuir oito dígitos e não será gravado.','resolved',false,'resolution',null);
  end if;
  if new.issues @> '[{"code":"POSSIBLE_DUPLICATE_NAME","severity":"WARNING"}]' then
    select jsonb_agg(case when issue->>'code' = 'POSSIBLE_DUPLICATE_NAME'
      and issue->>'severity' = 'WARNING' and not coalesce((issue->>'resolved')::boolean, false)
      then issue || '{"severity":"ERROR"}'::jsonb else issue end order by position)
    into new.issues from jsonb_array_elements(new.issues) with ordinality entries(issue, position);
  end if;
  if exists (select 1 from jsonb_array_elements(new.issues) issue
    where issue->>'code' = 'MARITAL_STATUS_UNKNOWN' and not coalesce((issue->>'resolved')::boolean, false)) then
    new.marital_status := null;
  end if;
  if new.decision <> 'SKIP' then
    if private.member_import_requires_decision(new.issues) then
      new.decision := 'PENDING';
    elsif new.decision = 'PENDING' then
      new.decision := 'IMPORT';
    end if;
  end if;
  new.classification := private.member_import_classification(new.issues, new.role_id, new.decision);
  return new;
end;
$$;
revoke all on function private.normalize_member_import_review() from public, anon, authenticated;

-- Trigger DDL locks the items table for writes. Take the batch lock first, in
-- the same order as review/confirmation. Ordinary reads remain available.
lock table public.member_import_batches in share row exclusive mode;
create or replace trigger normalize_member_import_review
before insert or update of issues on public.member_import_items
for each row when (new.classification <> 'IMPORTED')
execute function private.normalize_member_import_review();

-- Replay the same normalization only on affected, editable batches. Locking
-- the batch before its items serializes this change with review/confirmation.
do $migration$
declare
  v_batch record;
begin
  for v_batch in
    select b.id, b.church_id from public.member_import_batches b
    where b.deleted_at is null and b.status in ('DRAFT','REVIEW','READY','FAILED')
      and exists (select 1 from public.member_import_items i
        where i.batch_id = b.id and i.church_id = b.church_id and i.classification <> 'IMPORTED'
          and (i.issues @> '[{"code":"POSSIBLE_DUPLICATE_NAME","severity":"WARNING"}]'
               or i.issues @> '[{"code":"MARITAL_STATUS_UNKNOWN"}]'
               or private.member_import_missing_text_issue(i.source_data->>'cpf',i.issues,'CPF_INVALID')
               or private.member_import_missing_text_issue(i.source_data->>'cep',i.issues,'ZIP_CODE_INVALID')))
    order by b.id for update
  loop
    update public.member_import_items i set issues = i.issues
    where i.church_id = v_batch.church_id and i.batch_id = v_batch.id and i.classification <> 'IMPORTED'
      and ((i.cpf is null and private.member_import_missing_text_issue(i.source_data->>'cpf',i.issues,'CPF_INVALID'))
        or (i.zip_code is null and private.member_import_missing_text_issue(i.source_data->>'cep',i.issues,'ZIP_CODE_INVALID'))
        or exists (select 1 from jsonb_array_elements(i.issues) issue
        where not coalesce((issue->>'resolved')::boolean, false) and (
          (issue->>'code' = 'POSSIBLE_DUPLICATE_NAME' and issue->>'severity' = 'WARNING')
          or (issue->>'code' = 'MARITAL_STATUS_UNKNOWN' and (i.marital_status is not null
            or (i.decision = 'PENDING' and not private.member_import_requires_decision(i.issues))))
        )));
    if found then perform private.recalculate_member_import_batch(v_batch.id); end if;
  end loop;
end;
$migration$;

create or replace function private.resolve_member_import_invalid_cpfs(p_batch_id uuid, p_item_ids uuid[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_batch public.member_import_batches%rowtype;
  v_changed integer;
begin
  v_batch := private.assert_member_import_access(p_batch_id);
  if v_batch.status not in ('DRAFT','REVIEW','READY','FAILED') then
    raise exception 'IMPORT_BATCH_INVALID_STATUS';
  end if;
  if coalesce(cardinality(p_item_ids), 0) not between 1 and 500 or array_ndims(p_item_ids) <> 1 then
    raise exception 'IMPORT_ITEM_SELECTION_INVALID';
  end if;
  if exists (
    select 1 from unnest(p_item_ids) selected(id)
    where not exists (select 1 from public.member_import_items i
      where i.id = selected.id and i.church_id = v_batch.church_id and i.batch_id = v_batch.id)
  ) then raise exception 'IMPORT_ITEM_NOT_FOUND'; end if;

  -- Preserve every other issue and previous resolution verbatim. The trigger
  -- reclassifies each changed row and leaves it pending if another error remains.
  update public.member_import_items i set decision = 'IMPORT_ANYWAY',
    issues = (select jsonb_agg(case when issue->>'code' = 'CPF_INVALID'
          and not coalesce((issue->>'resolved')::boolean, false)
        then issue || '{"resolved":true,"resolution":"IMPORTED_WITHOUT_CPF"}'::jsonb else issue end order by position)
      from jsonb_array_elements(i.issues) with ordinality entries(issue, position))
  where i.church_id = v_batch.church_id and i.batch_id = v_batch.id and i.id = any(p_item_ids)
    and i.cpf is null and i.decision <> 'SKIP' and i.classification not in ('IMPORTED','SKIPPED')
    and i.imported_member_id is null
    and exists (select 1 from jsonb_array_elements(i.issues) issue where issue->>'code' = 'CPF_INVALID'
      and not coalesce((issue->>'resolved')::boolean, false))
    and not exists (select 1 from jsonb_array_elements(i.issues) issue
      where issue->>'code' in ('CPF_ALREADY_EXISTS','CPF_DUPLICATE_FILE')
        and not coalesce((issue->>'resolved')::boolean, false));
  get diagnostics v_changed = row_count;
  if v_changed > 0 then perform private.recalculate_member_import_batch(v_batch.id); end if;
  return v_changed;
end;
$$;

create or replace function public.resolve_member_import_invalid_cpfs(p_batch_id uuid, p_item_ids uuid[])
returns integer
language sql security invoker set search_path = ''
as $$
  select private.resolve_member_import_invalid_cpfs(p_batch_id, p_item_ids);
$$;

revoke all on function private.resolve_member_import_invalid_cpfs(uuid, uuid[]),
  public.resolve_member_import_invalid_cpfs(uuid, uuid[]) from public, anon, authenticated, service_role;
grant execute on function private.resolve_member_import_invalid_cpfs(uuid, uuid[]),
  public.resolve_member_import_invalid_cpfs(uuid, uuid[]) to authenticated;

commit;
