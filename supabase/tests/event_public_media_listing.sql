-- Local only. These synthetic metadata rows and identities are rolled back.
begin;
\ir finance_fixture.sql

insert into public.events(id, church_id, event_scope, name, starts_at, deleted_at) values
  ('70000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'CHURCH', 'Evento A', now(), null),
  ('70000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'CHURCH', 'Evento B', now(), null),
  ('70000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'CHURCH', 'Arquivado', now(), now());

insert into storage.objects(bucket_id, name)
select 'event-public-media', path from (values
  ('20000000-0000-4000-8000-000000000001/events/70000000-0000-4000-8000-000000000001/banner/fixture-a.png'),
  ('20000000-0000-4000-8000-000000000002/events/70000000-0000-4000-8000-000000000002/banner/fixture-b.png'),
  ('20000000-0000-4000-8000-000000000002/events/70000000-0000-4000-8000-000000000001/banner/fixture-wrong-church.png'),
  ('20000000-0000-4000-8000-000000000001/events/70000000-0000-4000-8000-000000000003/banner/fixture-archived.png'),
  ('20000000-0000-4000-8000-000000000001/events/invalid/banner/fixture-invalid.png')
) f(path);

set local role anon;
do $$ begin
  assert not exists (select from storage.objects where bucket_id = 'event-public-media'),
    'anonymous listing is still enabled';
end $$;
reset role;

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $$ begin
  assert not exists (select from storage.objects where bucket_id = 'event-public-media' and name like '%/fixture-%'),
    'congregation treasurer can list event media';
end $$;
reset role;

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
  assert (select count(*) = 1 and bool_and(name like '%/fixture-a.png')
    from storage.objects where bucket_id = 'event-public-media' and name like '%/fixture-%'),
    'manager must see only matching, active event media for their own church';
end $$;
reset role;

do $$ begin
  assert exists (select from storage.buckets where id = 'event-public-media' and public),
    'known public URLs require a public bucket';
end $$;
rollback;
