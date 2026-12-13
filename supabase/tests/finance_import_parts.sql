-- Read-only checks for the server-managed prefix of an import.
begin;
do $$
begin
  assert exists (
    select from storage.buckets where id='finance-import-parts'
    and not public and file_size_limit=1048592
    and allowed_mime_types=array['application/octet-stream']::text[]
  );
  assert (select count(*)=2 from pg_policies where schemaname='storage'
    and (tablename,policyname) in (('objects','finance_import_parts_private'),
      ('buckets','finance_import_bucket_private'))
    and permissive='RESTRICTIVE' and cmd='ALL'
    and roles @> array['anon','authenticated']::name[]
    and qual like '%finance-import-parts%' and with_check like '%finance-import-parts%');
  assert (select bool_and(relrowsecurity) from pg_class
    where oid in ('storage.objects'::regclass,'storage.buckets'::regclass));
end $$;
set local role anon;
do $$ begin
  assert not exists(select from storage.buckets where id='finance-import-parts');
exception when insufficient_privilege then null;
end $$;
reset role;
set local role authenticated;
do $$ begin
  assert not exists(select from storage.buckets where id='finance-import-parts');
exception when insufficient_privilege then null;
end $$;
rollback;
