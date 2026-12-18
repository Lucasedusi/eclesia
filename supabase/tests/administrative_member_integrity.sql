-- Read-only checks for the Phase 3 member workflows. This script does not
-- create actors or print any member details, identifiers, or payloads.
begin read only;
do $$
declare
  api regprocedure := 'public.save_member_creation(uuid,uuid,uuid,jsonb)'::regprocedure;
  implementation regprocedure := 'private.save_member_creation(uuid,uuid,uuid,jsonb)'::regprocedure;
  receipts regclass := 'private.member_creation_receipts'::regclass;
begin
  if has_function_privilege('anon', api, 'execute')
    or has_function_privilege('anon', implementation, 'execute')
    or not has_function_privilege('authenticated', api, 'execute')
    or not has_function_privilege('authenticated', implementation, 'execute')
    or has_table_privilege('authenticated', receipts, 'select,insert,update,delete')
    or has_table_privilege('anon', receipts, 'select,insert,update,delete') then
    raise exception 'Unexpected privileges on member creation receipts';
  end if;
  if not (select relrowsecurity from pg_catalog.pg_class where oid = receipts)
    or (select prosecdef from pg_catalog.pg_proc where oid = api)
    or not exists (select 1 from pg_catalog.pg_proc
                   where oid = implementation and prosecdef and 'search_path=""' = any(proconfig)) then
    raise exception 'Member creation isolation failed';
  end if;
  if (select count(*) from pg_catalog.pg_constraint
      where conrelid = receipts and contype = 'f' and cardinality(conkey) = 2) <> 2 then
    raise exception 'Missing composite ownership constraints';
  end if;
  if exists (
    select 1 from private.member_creation_receipts r
    left join public.members m on m.church_id = r.church_id and m.id = r.member_id
    left join public.user_church_access a on a.church_id = r.church_id and a.id = r.access_id
    where m.id is null or a.id is null or octet_length(r.payload_hash) <> 32
  ) then
    raise exception 'Invalid member creation receipt';
  end if;
  if position('MEMBER_RESTORED' in pg_catalog.pg_get_functiondef('public.audit_member_mutation()'::regprocedure)) = 0
    or position('IMPORT_AS_NEW' in pg_catalog.pg_get_functiondef('private.execute_member_import(uuid)'::regprocedure)) = 0 then
    raise exception 'Missing restoration or duplicate review handling';
  end if;
end;
$$;
rollback;
