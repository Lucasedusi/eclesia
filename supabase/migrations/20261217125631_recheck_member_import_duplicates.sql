begin;
set local lock_timeout = '5s';

-- Keep the existing authorization, batch replay and numbering logic. Recheck after
-- the church counter lock, before processing any row of a newly confirmed batch.
do $migration$
declare
  definition text := pg_catalog.pg_get_functiondef('private.execute_member_import(uuid)'::regprocedure);
  marker text := 'v_next_number := greatest(v_settings.member_code_next_number, 1);';
  guard_sql text := $guard$
  if exists (
    select 1
    from public.member_import_items i
    join public.members m
      on m.church_id = i.church_id
      and public.normalize_member_import_name(m.full_name) = i.normalized_name_key
      and (i.birth_date is null or m.birth_date is null or m.birth_date = i.birth_date)
    where i.church_id = v_batch.church_id and i.batch_id = p_batch_id
      and i.decision in ('IMPORT', 'IMPORT_ANYWAY')
      and (m.deleted_at is null or public.has_permission(v_batch.church_id, 'members.restore'))
      and public.can_access_member(m.church_id, m.id, m.congregation_id)
      and not exists (
        select 1 from pg_catalog.jsonb_array_elements(i.issues) as issue
        where issue->>'code' in ('POSSIBLE_DUPLICATE_NAME_BIRTH', 'POSSIBLE_DUPLICATE_NAME')
          and issue->>'resolved' = 'true' and issue->>'resolution' = 'IMPORT_AS_NEW'
      )
  ) then
    raise exception 'IMPORT_DUPLICATE_CHANGED_DURING_CONFIRMATION';
  end if;
  $guard$;
begin
  if pg_catalog.array_length(pg_catalog.string_to_array(definition, marker), 1) is distinct from 2 then
    raise exception 'Definição inesperada da função de importação';
  end if;
  execute pg_catalog.replace(definition, marker, guard_sql || marker);
end;
$migration$;

commit;
