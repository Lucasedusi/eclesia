begin;
set local lock_timeout = '3s';

-- Keep the existing writer and its argument defaults for trusted database
-- routines (including onboarding before a membership exists) and the server.
-- Neither a session claim nor a caller-supplied flag can opt into this path.
alter function public.log_audit(uuid,text,text,text,uuid,text,text,jsonb,jsonb,jsonb,text)
  set schema private;
alter function private.log_audit(uuid,text,text,text,uuid,text,text,jsonb,jsonb,jsonb,text)
  set search_path = '';
revoke all on function private.log_audit(uuid,text,text,text,uuid,text,text,jsonb,jsonb,jsonb,text)
  from public, anon, authenticated;
grant execute on function private.log_audit(uuid,text,text,text,uuid,text,text,jsonb,jsonb,jsonb,text)
  to service_role;

-- This AFTER trigger runs only after the utility table's own RLS checks.
-- No application role should be able to emit its mutation event by RPC.
alter function private.audit_congregation_utility_accounts() security definer;
revoke all on function private.audit_congregation_utility_accounts() from public, anon, authenticated, service_role;

drop policy "Authenticated users can create audit logs" on public.audit_logs;
revoke insert, update, delete on public.audit_logs from authenticated;

-- Only the report and invitation actions used by the authenticated application
-- arrive here. Validate also when called directly, independently of the wrapper.
create function private.record_client_audit(
  p_church_id uuid, p_module text, p_action text, p_entity_type text,
  p_entity_id uuid, p_metadata jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_scope text;
  v_unit uuid;
  v_permissions text[];
  v_label text;
  v_description text;
  v_metadata jsonb;
begin
  if auth.uid() is null or p_church_id is null or p_module is null
     or p_action is null or p_entity_type is null
     or jsonb_typeof(p_metadata) <> 'object' or octet_length(p_metadata::text) > 8192 then
    raise insufficient_privilege;
  end if;

  -- The selected access checks the active profile, church, session preference
  -- and membership. Never combine the scope of one access with another's grants.
  select a.access_scope, a.congregation_id into v_scope, v_unit
  from public.user_church_access a
  where a.id = private.selected_church_access_id(p_church_id)
    and a.church_id = p_church_id and a.profile_id = auth.uid()
    and a.status = 'ACTIVE' and a.deleted_at is null
    and (a.access_scope = 'CHURCH' or (a.access_scope = 'CONGREGATION' and exists (
      select from public.congregations c where c.church_id = a.church_id
        and c.id = a.congregation_id and c.deleted_at is null
    )));
  if not found then raise insufficient_privilege; end if;

  select array(select permission_key from public.get_my_permissions(p_church_id))
    into v_permissions;

  if p_module = 'members' and p_entity_type = 'member'
     and v_permissions @> array['members.view_basic','members.view_full','members.export'] then
    if p_action = 'EXPORT_MEMBER_REPORT' and p_entity_id is null then
      if (p_metadata->>'archived' = 'true' and not 'members.restore' = any(v_permissions))
        or (p_metadata->>'kind' = 'roles' and not v_permissions @> array['member_roles.view','organization.view']) then
        raise insufficient_privilege;
      end if;
      v_description := 'Emissão de listagem de membros.';
    elsif p_action in ('EXPORT_MEMBER_SHEET','EXPORT_MEMBER_FINANCE') and exists (
      select from public.members m where m.church_id = p_church_id and m.id = p_entity_id
        and m.deleted_at is null and (v_scope = 'CHURCH' or m.congregation_id = v_unit)
    ) then
      if p_action = 'EXPORT_MEMBER_SHEET' then
        if (p_metadata->>'include_history' = 'true' and not 'member_history.view' = any(v_permissions))
          or (p_metadata->>'include_events' = 'true' and not v_permissions @> array['events.view','events.registrations.view']) then
          raise insufficient_privilege;
        end if;
        v_description := 'Emissão de ficha do membro em PDF.';
      elsif 'finance.view' = any(v_permissions) then
        v_description := case
          when p_metadata->>'format' is distinct from 'thermal' then 'Exportação do relatório financeiro individual.'
          when p_metadata->>'intent' = 'print' then 'Solicitação de impressão do extrato térmico do contribuinte.'
          else 'Preparação da prévia do extrato térmico do contribuinte.' end;
      end if;
    end if;
  elsif p_module = 'organization' and 'organization.view' = any(v_permissions) then
    if p_action = 'EXPORT_REGION_REPORT' and p_entity_type = 'region'
      and 'regions.reports.export' = any(v_permissions)
      and (p_entity_id is null or exists (
        select from public.regions r where r.church_id = p_church_id and r.id = p_entity_id
          and r.deleted_at is null and public.can_access_region(p_church_id,r.id)
      )) then
      v_description := 'Emissão de relatório de regionais.';
    elsif p_action = 'EXPORT_CONGREGATION_REPORT' and p_entity_type = 'congregation'
      and 'congregations.reports.export' = any(v_permissions)
      and (p_entity_id is null or public.can_access_congregation(p_church_id,p_entity_id)) then
      v_description := 'Emissão de relatório de congregações.';
    end if;
  elsif p_module = 'EVENTS' and p_action = 'EXPORT_REPORT' and p_entity_type = 'EVENT'
    and v_scope = 'CHURCH' and 'events.reports.export' = any(v_permissions) then
    select e.name into v_label from public.events e
    where e.id = p_entity_id and e.church_id = p_church_id and e.deleted_at is null;
    if found then
      v_description := case p_metadata->>'report'
        when 'general_registrations' then 'Relatório geral de inscrições exportado em PDF'
        when 'event_participants' then 'Relatório de participantes exportado em PDF'
        when 'event_financial' then 'Relatório financeiro do evento exportado em PDF'
        when 'event_caravans' then 'Relatório de caravanas exportado em PDF'
        else 'Relatório de evento exportado' end;
    end if;
  elsif p_module = 'users' and p_entity_type = 'church_invitation'
    and v_scope = 'CHURCH' and 'users.invite' = any(v_permissions)
    and exists (select from public.church_invitations i where i.church_id = p_church_id
      and i.id = p_entity_id and i.deleted_at is null and i.status = 'PENDING') then
    v_description := case p_action
      when 'INVITATION_RESEND_REQUESTED' then 'Reenvio do convite solicitado.'
      when 'INVITATION_RENEWED' then 'Reenvio aceito pelo serviço de e-mail e novo link ativado.' end;
  end if;
  if v_description is null then raise insufficient_privilege; end if;

  -- Retain only bounded operational fields. Derive identity, scope, labels and
  -- descriptions here. Never copy arbitrary text, before/after images or URLs.
  select jsonb_object_agg(k,v) into v_metadata from jsonb_each(p_metadata) as f(k,v)
  where (k in ('count','row_count','history_count','events_count','region_count','congregation_count',
               'active_filters','total_registrations','total_participants','selected_columns','selected_sections',
               'total_caravans','total_received','total_expenses','balance','width') and jsonb_typeof(v) = 'number')
     or (k in ('filtered','archived','include_history','include_events') and jsonb_typeof(v) = 'boolean')
     or (k in ('format','kind','report','status','organization','intent','congregation_type')
         and jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^[a-zA-Z_]{1,48}$');
  v_metadata := coalesce(v_metadata,'{}'::jsonb) || jsonb_build_object('scope',v_scope);
  if p_action = 'EXPORT_MEMBER_REPORT' and jsonb_typeof(p_metadata->'fields') = 'array' then
    v_metadata := v_metadata || jsonb_build_object('fields',array(
      select field from jsonb_array_elements_text(p_metadata->'fields') field
      where field ~ '^[a-z_]{1,48}$' limit 64
    ));
  elsif p_action = 'EXPORT_CONGREGATION_REPORT' and jsonb_typeof(p_metadata->'fields') = 'object' then
    v_metadata := v_metadata || jsonb_build_object('fields',(
      select jsonb_object_agg(k,v) from jsonb_each(p_metadata->'fields') as f(k,v)
      where k in ('spouse','phone','address','energy','water') and jsonb_typeof(v) = 'boolean'
    ));
  end if;
  perform private.log_audit(p_church_id,p_module,p_action,p_entity_type,p_entity_id,
    v_label,v_description,null,null,v_metadata,'INFO');
end;
$$;
revoke all on function private.record_client_audit(uuid,text,text,text,uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function private.record_client_audit(uuid,text,text,text,uuid,jsonb) to authenticated;

-- Preserve the RPC signature used by existing application versions. The
-- invoker cannot switch to the internal writer without EXECUTE on that writer.
create function public.log_audit(
  p_church_id uuid, p_module text, p_action text, p_entity_type text default null,
  p_entity_id uuid default null, p_entity_label text default null,
  p_description text default null, p_old_values jsonb default null,
  p_new_values jsonb default null, p_metadata jsonb default null,
  p_severity text default 'INFO'
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if p_old_values is not null or p_new_values is not null or p_severity is distinct from 'INFO' then
      raise insufficient_privilege;
    end if;
    perform private.record_client_audit(p_church_id,p_module,p_action,p_entity_type,p_entity_id,p_metadata);
  else
    perform private.log_audit(p_church_id,p_module,p_action,p_entity_type,p_entity_id,
      p_entity_label,p_description,p_old_values,p_new_values,p_metadata,p_severity);
  end if;
end;
$$;
revoke all on function public.log_audit(uuid,text,text,text,uuid,text,text,jsonb,jsonb,jsonb,text)
  from public, anon, authenticated, service_role;
grant execute on function public.log_audit(uuid,text,text,text,uuid,text,text,jsonb,jsonb,jsonb,text)
  to authenticated, service_role;

-- These legacy routines already qualify their relations and helpers. Keep
-- the same function identities and execution plans with a fixed empty path.
alter function public.audit_institution_update() set search_path = '';
alter function public.audit_pastoral_note_mutation() set search_path = '';
alter function public.handle_new_user() set search_path = '';
alter function public.cancel_church_invitation(uuid) set search_path = '';
alter function public.complete_church_onboarding(jsonb) set search_path = '';
alter function public.set_access_permission_override(uuid,text,text) set search_path = '';
alter function public.update_church_access(uuid,text,text,text,uuid,uuid,uuid,text) set search_path = '';

-- Anonymous flows use the server. Preserve the explicit service permissions,
-- storage policies, authenticated reads and column-specific profile updates.
revoke all on all tables in schema public from public, anon;
revoke truncate, references, trigger, maintain on all tables in schema public from authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

-- Remove ordinary writes for which no permissive policy exists.
revoke insert on public.app_settings, public.church_invitations, public.churches,
  public.permissions, public.profiles, public.role_permissions,
  public.user_church_access, public.user_permission_overrides from authenticated;
revoke update on public.administrative_document_tags, public.member_history,
  public.permissions, public.role_permissions, public.user_permission_overrides from authenticated;
revoke delete on public.app_settings, public.church_invitations, public.churches,
  public.event_payment_settings, public.member_documents, public.member_history,
  public.member_import_batches, public.member_import_items, public.member_ministries,
  public.member_pastoral_notes, public.member_roles, public.member_sensitive_identity,
  public.members, public.ministries, public.permissions, public.profiles,
  public.role_permissions, public.user_church_access, public.user_permission_overrides
  from authenticated;

-- Revoke implicit execution, not the application grants on individual RPCs.
-- Triggers execute through their owning table and need no client EXECUTE.
revoke execute on all functions in schema public, private from public, anon;
revoke execute on function public.protect_last_church_admin(), public.set_updated_at(),
  public.touch_updated_at(), public.validate_access_target_tenant(),
  public.validate_congregation_tenant(), public.validate_member_tenant() from authenticated;
grant execute on function public.safe_uuid(text) to authenticated, service_role;

-- No direct API access. Existing internal writers run as the table owner.
alter table private.administrative_document_cleanup_queue enable row level security;
alter table private.event_public_submission_limits enable row level security;
alter table private.session_church_access enable row level security;

-- Only change defaults for objects created by the application's migration
-- owner. PostgreSQL's implicit PUBLIC function grant is global for this owner.
alter default privileges for role postgres in schema public, private
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public, private
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public, private
  revoke execute on functions from public, anon, authenticated;

commit;
