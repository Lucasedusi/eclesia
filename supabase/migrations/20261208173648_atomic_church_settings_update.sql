begin;
set local lock_timeout = '5s';

-- Keep the policy that checks settings.update against the selected access.
drop policy "Church admins can update app settings" on public.app_settings;

create function public.update_church_settings(p_church_id uuid, p_access_id uuid, p_changes jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  institution_keys constant text[] := array['name','legal_name','document','email','phone','whatsapp','senior_pastor_name','senior_pastor_spouse_name'];
  preference_keys constant text[] := array['display_church_name','member_code_prefix','member_code_padding'];
  patch jsonb := '{}'::jsonb;
  field record;
  value_text text;
begin
  if auth.uid() is null or p_access_id is null
     or p_access_id is distinct from private.selected_church_access_id(p_church_id)
     or not public.has_permission(p_church_id, 'settings.view') then
    raise insufficient_privilege;
  end if;
  if jsonb_typeof(p_changes) is distinct from 'object' or p_changes = '{}'::jsonb
     or (p_changes - (institution_keys || preference_keys)) <> '{}'::jsonb then
    raise invalid_parameter_value;
  end if;
  if (p_changes ?| institution_keys and not public.has_permission(p_church_id, 'church.update'))
     or (p_changes ?| preference_keys and not public.has_permission(p_church_id, 'settings.update')) then
    raise insufficient_privilege;
  end if;

  for field in select * from jsonb_each(p_changes) loop
    value_text := btrim(field.value #>> '{}');
    if field.key = 'member_code_padding' then
      if jsonb_typeof(field.value) <> 'number' or value_text !~ '^([1-9]|10)$' then
        raise invalid_parameter_value;
      end if;
      patch := patch || jsonb_build_object(field.key, value_text::integer);
    else
      if jsonb_typeof(field.value) <> 'string'
         or (field.key = 'name' and length(value_text) < 3)
         or (field.key = 'display_church_name' and length(value_text) < 2)
         or (field.key = 'member_code_prefix' and value_text !~ '^[A-Za-z0-9]{1,8}$')
         or (field.key in ('document','phone','whatsapp') and length(value_text) > 24)
         or (field.key in ('legal_name','senior_pastor_name','senior_pastor_spouse_name') and length(value_text) > 180)
         or (field.key = 'email' and value_text <> '' and value_text !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') then
        raise invalid_parameter_value;
      end if;
      if field.key = 'member_code_prefix' then value_text := upper(value_text); end if;
      patch := patch || jsonb_build_object(field.key, nullif(value_text,''));
    end if;
  end loop;

  if patch ?| institution_keys then
    update public.churches c set (name,legal_name,document,email,phone,whatsapp,senior_pastor_name,senior_pastor_spouse_name) =
      (select r.name,r.legal_name,r.document,r.email,r.phone,r.whatsapp,r.senior_pastor_name,r.senior_pastor_spouse_name
       from jsonb_populate_record(c,patch) r)
    where c.id = p_church_id and c.deleted_at is null;
    if not found then raise no_data_found; end if;
  end if;
  if patch ?| preference_keys then
    update public.app_settings s set (display_church_name,member_code_prefix,member_code_padding) =
      (select r.display_church_name,r.member_code_prefix,r.member_code_padding from jsonb_populate_record(s,patch) r)
    where s.church_id = p_church_id and s.deleted_at is null;
    if not found then raise no_data_found; end if;
  end if;
  return true;
end;
$$;

revoke all on function public.update_church_settings(uuid,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.update_church_settings(uuid,uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
