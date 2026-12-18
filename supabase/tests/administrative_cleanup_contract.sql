-- Read-only contract for the scheduled administrative document cleanup.
begin read only;
do $$
declare
  operation regprocedure := 'public.claim_stale_administrative_document_cleanups(timestamptz,integer)'::regprocedure;
  definition text := pg_catalog.pg_get_functiondef(operation);
begin
  if has_function_privilege('anon', operation, 'execute')
    or has_function_privilege('authenticated', operation, 'execute')
    or not has_function_privilege('service_role', operation, 'execute')
    or has_table_privilege('authenticated', 'private.administrative_document_cleanup_queue', 'select')
    or has_table_privilege('anon', 'private.administrative_document_cleanup_queue', 'select') then
    raise exception 'Unexpected cleanup grants';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_proc
    where oid = operation and prosecdef and 'search_path=""' = any(proconfig)
  ) or not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'private.administrative_document_cleanup_queue'::regclass
      and conname = 'administrative_document_cleanup_unique' and contype = 'u'
  ) then
    raise exception 'Missing cleanup isolation or unique constraint';
  end if;

  -- Both branches must avoid the ambiguous OUT parameter storage_path.
  if regexp_count(lower(definition), 'on conflict on constraint administrative_document_cleanup_unique') <> 2 then
    raise exception 'Cleanup conflict target must be explicit for uploads and replacements';
  end if;
end;
$$;
rollback;
