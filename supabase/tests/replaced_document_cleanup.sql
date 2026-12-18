-- Run in an isolated copy. The actual uploads are exercised via Storage.
begin;
do $$
declare
  fn regprocedure := 'private.queue_retired_document_file()'::regprocedure;
begin
  assert not has_function_privilege('anon', fn, 'execute');
  assert not has_function_privilege('authenticated', fn, 'execute');
  assert not has_table_privilege('authenticated', 'private.administrative_document_cleanup_queue', 'insert');
  assert (select prosecdef and 'search_path=""' = any(proconfig) from pg_catalog.pg_proc where oid = fn);
  assert (select count(*) from pg_catalog.pg_trigger where tgfoid = fn and tgenabled = 'O') = 4;
  begin
    insert into private.administrative_document_cleanup_queue(cleanup_kind,storage_bucket,storage_path)
    values ('REPLACEMENT','church-logos','unrelated');
    raise exception 'unexpected bucket';
  exception when check_violation then null;
  end;
  assert not exists (
    select from private.administrative_document_cleanup_queue q
    join public.member_documents d on q.storage_path=d.storage_path and q.storage_bucket=d.storage_bucket
    where d.deleted_at is null
  );
end $$;
rollback;
