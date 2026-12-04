begin;

-- The context and the projection use the same statement snapshot and the caller's RLS.
create function public.get_member_details_with_access_context(p_member_id uuid, p_preferred_church_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  context jsonb := public.get_my_access_context(p_preferred_church_id);
  permissions jsonb := context->'permissions';
  selected_access jsonb;
  view_full boolean := permissions ? 'members.view_full';
  member jsonb;
begin
  select a into selected_access
  from jsonb_array_elements(context->'accesses') a
  where a->>'id' = context->>'selected_access_id';

  if permissions ? 'members.view_basic' and selected_access->>'role' <> 'ACCOUNTANT' then
    select to_jsonb(details) into member from (
      select m.id, m.member_code as "memberCode", m.full_name as "fullName", m.gender,
        m.birth_date as "birthDate", m.marital_status as "maritalStatus", m.nationality,
        m.natural_city as "naturalCity", m.natural_state as "naturalState", m.profession,
        m.education_level as "educationLevel", c.name as "congregationName", r.name as "regionName",
        m.member_status as "memberStatus", m.member_type as "memberType", m.conversion_date as "conversionDate",
        m.baptism_date as "baptismDate", m.baptism_church as "baptismChurch",
        m.has_holy_spirit_baptism as "hasHolySpiritBaptism", m.holy_spirit_baptism_date as "holySpiritBaptismDate",
        m.previous_church as "previousChurch", m.received_by as "receivedBy", m.received_date as "receivedDate",
        m.letter_origin_church as "letterOriginChurch", m.notes, m.created_at as "createdAt",
        m.updated_at as "updatedAt", (m.deleted_at is not null) as archived,
        case when view_full then m.landline end as landline,
        case when view_full then m.legacy_registration_date end as "legacyRegistrationDate",
        case when view_full then coalesce(m.whatsapp,'') end as whatsapp,
        case when view_full then m.email end as email,
        case when view_full then concat_ws(', ',nullif(m.address,''),nullif(m.number,''),nullif(m.complement,''),
          nullif(m.district,''),nullif(m.city,''),nullif(m.state,''),nullif(m.zip_code,''),nullif(m.country,''))
          else 'Informação restrita' end as address,
        case when view_full then m.father_name end as "fatherName",
        case when view_full then m.mother_name end as "motherName",
        case when view_full then m.spouse_name end as "spouseName",
        identity.cpf, identity.rg, identity.issuing_agency as "issuingAgency", pastoral.notes as "pastoralNotes",
        case when permissions ? 'member_roles.view' then coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', mr.id, 'roleId', mr.role_id, 'status', mr.status, 'startDate', mr.start_date,
            'endDate', mr.end_date, 'notes', mr.notes, 'name', coalesce(
              case when mr.title_variant = 'FEMALE' or (mr.title_variant = 'AUTO' and m.gender = 'FEMALE')
                then nullif(role.female_name,'') end, role.name, 'Cargo'))
            order by mr.status, mr.start_date desc nulls first, mr.id)
          from public.member_roles mr
          left join public.roles role on role.church_id = mr.church_id and role.id = mr.role_id
          where mr.church_id = m.church_id and mr.member_id = m.id and mr.deleted_at is null
        ),'[]'::jsonb) else '[]'::jsonb end as roles
      from public.members m
      join public.congregations c on c.church_id = m.church_id and c.id = m.congregation_id
      left join public.regions r on r.church_id = c.church_id and r.id = c.region_id
      left join public.member_sensitive_identity identity on permissions ? 'members.view_sensitive_identity'
        and identity.church_id = m.church_id and identity.member_id = m.id and identity.deleted_at is null
      left join public.member_pastoral_notes pastoral on permissions ? 'members.view_pastoral_notes'
        and pastoral.church_id = m.church_id and pastoral.member_id = m.id and pastoral.deleted_at is null
      where m.id = p_member_id and m.church_id = (selected_access->>'church_id')::uuid
        and (selected_access->>'access_scope' = 'CHURCH' or
          (selected_access->>'access_scope' = 'CONGREGATION' and m.congregation_id = (selected_access->>'congregation_id')::uuid))
        and (m.deleted_at is null or permissions ? 'members.restore')
    ) details;
  end if;
  return jsonb_build_object('access_context',context,'member',member);
end;
$$;

revoke all on function public.get_member_details_with_access_context(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_member_details_with_access_context(uuid,uuid) to authenticated;

commit;
