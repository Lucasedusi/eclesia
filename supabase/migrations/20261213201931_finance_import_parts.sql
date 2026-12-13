-- Server-only, encrypted prefix of a large XLSX or plan PDF. Never store an
-- entire source document. 1 MiB + a 16-byte authentication tag.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('finance-import-parts','finance-import-parts',false,1048592,array['application/octet-stream']);

create policy finance_import_parts_private on storage.objects as restrictive for all
to anon,authenticated using (bucket_id<>'finance-import-parts') with check (bucket_id<>'finance-import-parts');
create policy finance_import_bucket_private on storage.buckets as restrictive for all
to anon,authenticated using (id<>'finance-import-parts') with check (id<>'finance-import-parts');
