begin;
set local lock_timeout = '5s';

create or replace function public.get_member_import_duplicate_candidates(p_church_id uuid, p_candidates jsonb)
returns table(candidate_key text, member_id uuid, full_name text, birth_date date, congregation_id uuid, archived boolean)
language sql stable security invoker set search_path = ''
as $$
  with candidates as (
    select distinct nullif(btrim(c.name_key), '') as name_key, c.birth_date
    from jsonb_to_recordset(coalesce(p_candidates, '[]'::jsonb)) as c(name_key text, birth_date date)
  ), matches as materialized (
    -- RLS filters the member read. Apply the additional member access check only to actual matches.
    select c.name_key, m.id, m.full_name, m.birth_date, m.congregation_id, m.deleted_at
    from candidates c join public.members m
      on m.church_id = p_church_id
      and public.normalize_member_import_name(m.full_name) = c.name_key
      and (c.birth_date is null or m.birth_date is null or m.birth_date = c.birth_date)
    where c.name_key is not null and (select public.has_permission(p_church_id, 'members.import'))
  )
  select m.name_key, m.id, m.full_name, m.birth_date, m.congregation_id, m.deleted_at is not null
  from matches m
  where public.can_access_member(p_church_id, m.id, m.congregation_id);
$$;

create function public.get_member_import_cpf_matches(p_church_id uuid, p_cpfs text[])
returns table(cpf text, member_id uuid, full_name text)
language sql stable security invoker set search_path = ''
as $$
  select hit.cpf, hit.member_id, (
    select m.full_name from public.members m where m.church_id = p_church_id and m.id = hit.member_id
  )
  from (select distinct c.cpf from unnest(p_cpfs) as c(cpf) where c.cpf <> '') requested
  cross join lateral (
    -- The partial unique index permits one active identity per church and nonempty CPF.
    select i.cpf, i.member_id from public.member_sensitive_identity i
    where i.church_id = p_church_id and i.cpf = requested.cpf and i.cpf <> '' and i.deleted_at is null
    limit 1
  ) hit
  where cardinality(p_cpfs) between 1 and 500 and (select public.has_permission(p_church_id, 'members.import'));
$$;

revoke all on function public.get_member_import_cpf_matches(uuid,text[]) from public, anon;
grant execute on function public.get_member_import_cpf_matches(uuid,text[]) to authenticated;

notify pgrst, 'reload schema';
commit;
