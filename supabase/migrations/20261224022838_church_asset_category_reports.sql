begin;

update public.permissions
set name = 'Emitir fichas e relatórios', description = 'Emitir a ficha de um bem ou a relação de bens da Catedral por categoria'
where key = 'assets.reports.export' and deleted_at is null;

-- A single snapshot covers all pages. Keep the administrative report limit and
-- refuse oversized results rather than returning a partial document.
create function public.get_church_asset_category_report(
  p_church_id uuid, p_headquarters_id uuid, p_category text
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  result jsonb;
begin
  if not exists (
    select from private.church_asset_scopes('assets.reports.export') s
    where s.church_id = p_church_id and s.congregation_id = p_headquarters_id
  ) then return null; end if;

  with items as materialized (
    select a.id, a.revision, a.asset_number, a.name, a.location, a.quantity,
      a.quantity * a.unit_value as amount, a.is_estimated
    from public.church_assets a
    where a.church_id = p_church_id and a.congregation_id = p_headquarters_id
      and a.category = p_category and a.deleted_at is null
    limit 10001
  )
  select case when count(*) > 10000 then jsonb_build_object('tooLarge', true)
    else jsonb_build_object(
      'version', md5(string_agg(id::text || ':' || revision::text, ',' order by id)),
      'units', coalesce(sum(quantity), 0),
      'amount', coalesce(sum(amount), 0)::text,
      'hasEstimates', coalesce(bool_or(is_estimated), false),
      'items', coalesce(jsonb_agg(jsonb_build_object(
        'assetNumber', asset_number::text, 'name', name, 'location', location,
        'quantity', quantity, 'amount', amount::text, 'isEstimated', is_estimated
      ) order by name collate pg_catalog."pt-BR-x-icu", id), '[]'::jsonb)
    ) end into result from items;
  return result;
end;
$$;
revoke all on function public.get_church_asset_category_report(uuid,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.get_church_asset_category_report(uuid,uuid,text) to authenticated;

-- Recheck scope and the complete set of revisions after rendering. Only the
-- database supplies the audit metadata, never the caller or document contents.
create function private.record_church_asset_category_export(
  p_church_id uuid, p_headquarters_id uuid, p_category text, p_format text, p_version text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_version text;
  item_count integer;
begin
  if auth.uid() is null or p_format is null or p_format not in ('pdf','xlsx') or p_version is null
    or not exists (
      select from private.church_asset_scopes('assets.reports.export') s
      where s.church_id = p_church_id and s.congregation_id = p_headquarters_id
    ) then return false; end if;

  select count(*), md5(string_agg(id::text || ':' || revision::text, ',' order by id))
    into item_count, current_version
  from (
    select a.id, a.revision from public.church_assets a
    where a.church_id = p_church_id and a.congregation_id = p_headquarters_id
      and a.category = p_category and a.deleted_at is null
    limit 10001 for share
  ) as items;
  if item_count not between 1 and 10000 or current_version is distinct from p_version then return false; end if;

  perform private.log_audit(
    p_church_id => p_church_id, p_module => 'assets', p_action => 'EXPORT_ASSET_CATEGORY_REPORT',
    p_entity_type => 'church_asset', p_description => 'Relatório de bens por categoria emitido.',
    p_metadata => jsonb_build_object('category', p_category, 'format', p_format, 'asset_count', item_count)
  );
  return true;
end;
$$;
revoke all on function private.record_church_asset_category_export(uuid,uuid,text,text,text) from public, anon, authenticated, service_role;
grant execute on function private.record_church_asset_category_export(uuid,uuid,text,text,text) to authenticated;

create function public.record_church_asset_category_export(
  p_church_id uuid, p_headquarters_id uuid, p_category text, p_format text, p_version text
) returns boolean language sql security invoker set search_path = '' as $$
  select private.record_church_asset_category_export(p_church_id,p_headquarters_id,p_category,p_format,p_version);
$$;
revoke all on function public.record_church_asset_category_export(uuid,uuid,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.record_church_asset_category_export(uuid,uuid,text,text,text) to authenticated;

notify pgrst, 'reload schema';
commit;
