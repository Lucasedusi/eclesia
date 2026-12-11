begin;

-- Auth claims and the set of churches the caller manages are constant for a statement.
alter policy access_select_authorized on public.user_church_access using (
  profile_id=(select auth.uid()) or church_id in (
    select s.church_id from private.administrative_read_scopes() s where s.permission_key='users.view')
);
alter policy profiles_select_authorized on public.profiles using (
  id=(select auth.uid()) or id in (
    select target.profile_id from public.user_church_access target where target.deleted_at is null
      and target.church_id in (select s.church_id from private.administrative_read_scopes() s
        where s.permission_key='users.view'))
);
alter policy overrides_select_authorized on public.user_permission_overrides using (
  deleted_at is null and access_id in (
    select a.id from public.user_church_access a where a.profile_id=(select auth.uid())
      or a.church_id in (select s.church_id from private.administrative_read_scopes() s
        where s.permission_key='users.view'))
);
alter policy invitations_select_authorized on public.church_invitations using (
  deleted_at is null and (church_id in (select s.church_id from private.administrative_read_scopes() s
    where s.permission_key='users.view') or email_normalized=lower(coalesce((select auth.jwt())->>'email','')))
);

-- The previous permissive policies were combined by OR. Retain each exception,
-- including platform-wide visibility and the separate church membership rule.
alter policy app_settings_select_access on public.app_settings using (
  (deleted_at is null and public.can_access_church(church_id))
  or church_id in (select a.church_id from public.user_church_access a
    where a.profile_id=(select auth.uid()) and a.status='ACTIVE' and a.deleted_at is null and a.role<>'ACCOUNTANT')
  or exists (select from public.profiles p where p.id=(select auth.uid())
    and p.is_platform_admin and p.status='ACTIVE' and p.deleted_at is null)
);
drop policy "Church users can view app settings" on public.app_settings;
drop policy "Platform admins can view all app settings" on public.app_settings;

alter policy "Authenticated users can create audit logs" on public.audit_logs
  with check ((select auth.uid())=actor_profile_id);
alter policy audit_select_permission on public.audit_logs using (
  church_id in (select s.church_id from private.administrative_read_scopes() s where s.permission_key='audit.view')
  or exists (select from public.profiles p where p.id=(select auth.uid())
    and p.is_platform_admin and p.status='ACTIVE' and p.deleted_at is null)
);
drop policy "Platform admins can view audit logs" on public.audit_logs;

alter policy congregation_documents_select on public.congregation_documents using (
  private.is_church_admin(church_id) and public.can_access_congregation(church_id,congregation_id)
  and (
    (deleted_at is null and upload_status='ACTIVE' and church_id in (
      select s.church_id from private.administrative_read_scopes() s where s.permission_key='congregation_documents.view'))
    or ((deleted_at is not null or upload_status in ('ACTIVE','PENDING')) and church_id in (
      select s.church_id from private.administrative_read_scopes() s where s.permission_key='congregation_documents.manage'))
  )
);
drop policy congregation_documents_select_archived_managers on public.congregation_documents;
commit;
