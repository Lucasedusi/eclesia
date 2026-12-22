begin;
set local lock_timeout = '3s';

-- Public URLs are served by Storage without a SELECT policy. Authenticated
-- managers still need SELECT to validate uploads and replace or remove media.
alter policy event_public_media_select on storage.objects
  to authenticated
  using (
    bucket_id = 'event-public-media'
    and (storage.foldername(name))[2] = 'events'
    and exists (
      select 1
      from public.events e
      where e.church_id::text = (storage.foldername(storage.objects.name))[1]
        and e.id = case
          when pg_catalog.pg_input_is_valid((storage.foldername(storage.objects.name))[3], 'pg_catalog.uuid')
          then (storage.foldername(storage.objects.name))[3]::uuid
        end
        and e.deleted_at is null
        and private.can_access_event_values(
          e.church_id, e.event_scope, e.region_id, e.congregation_id, e.ministry_id, 'events.manage'
        )
    )
  );

commit;
