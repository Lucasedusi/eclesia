-- Keep the original registration number for a first entry. A reversal retains
-- its code for audit, so a later admission needs its own distinct code.
-- Preserve the registration lock, active-entry uniqueness and replay keys.
begin;
set local lock_timeout = '3s';

create or replace function public.register_event_checkin(
  p_event_id uuid,
  p_registration_id uuid default null,
  p_qr_token text default null,
  p_method text default 'MANUAL',
  p_notes text default null,
  p_idempotency_key text default null
)
returns public.event_checkins
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_registration public.event_registrations%rowtype;
  v_checkin public.event_checkins%rowtype;
  v_actor uuid := (select auth.uid());
  v_method text := upper(p_method);
  v_code text;
begin
  if v_actor is null or not coalesce(private.can_access_event_id(p_event_id, 'events.checkin'), false) then
    raise exception 'EVENT_ACCESS_DENIED';
  end if;
  if p_idempotency_key is not null then
    select * into v_checkin from public.event_checkins where event_id = p_event_id and idempotency_key = p_idempotency_key;
    if found then return v_checkin; end if;
  end if;
  if p_qr_token is not null then
    select * into v_registration from public.event_registrations
    where event_id = p_event_id and qr_token_hash = encode(extensions.digest(p_qr_token, 'sha256'), 'hex') and deleted_at is null for update;
    v_method := 'QR_CODE';
  else
    select * into v_registration from public.event_registrations
    where event_id = p_event_id and id = p_registration_id and deleted_at is null for update;
  end if;
  if not found then raise exception 'EVENT_REGISTRATION_NOT_FOUND'; end if;
  if v_registration.status <> 'CONFIRMED' then raise exception 'EVENT_CHECKIN_REGISTRATION_NOT_CONFIRMED'; end if;
  if exists (select 1 from public.event_checkins where event_registration_id = v_registration.id and status = 'CHECKED_IN' and deleted_at is null) then
    raise exception 'EVENT_CHECKIN_ALREADY_EXISTS';
  end if;
  v_code := v_registration.registration_number;
  if v_code is not null and v_code <> '' and exists (
    select 1 from public.event_checkins
    where church_id = v_registration.church_id and checkin_code = v_code and deleted_at is null
  ) then
    v_code := pg_catalog.gen_random_uuid()::text;
  end if;

  insert into public.event_checkins (
    church_id, event_id, event_registration_id, event_group_id, checkin_code,
    checkin_method, status, checked_in_at, checked_in_by, idempotency_key, notes
  ) values (
    v_registration.church_id, p_event_id, v_registration.id, v_registration.event_group_id,
    v_code, v_method, 'CHECKED_IN', now(), v_actor, p_idempotency_key, nullif(btrim(p_notes), '')
  ) returning * into v_checkin;
  return v_checkin;
end;
$$;

revoke execute on function public.register_event_checkin(uuid, uuid, text, text, text, text) from public, anon;
grant execute on function public.register_event_checkin(uuid, uuid, text, text, text, text) to authenticated;

commit;
