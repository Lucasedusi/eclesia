-- Evaluated for both role permissions and overrides on the selected access.
create or replace function private.scope_allows_permission(p_scope text, p_key text)
returns boolean language sql immutable strict security invoker set search_path = '' as $$
  select p_scope = 'CHURCH' or (
    p_key not like 'events.%' and p_key not like 'users.%' and p_key not in (
      'church.update', 'settings.update', 'audit.view', 'regions.manage',
      'positions.manage', 'documents.manage', 'finance.settings.manage'
    )
  );
$$;
