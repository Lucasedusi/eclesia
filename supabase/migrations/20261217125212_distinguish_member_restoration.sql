begin;

-- Preserve previous audit entries. Only future restores receive the distinct action.
create or replace function public.audit_member_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_action text; declare v_description text;
begin
  if current_setting('eclesias.member_import', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    v_action := 'MEMBER_CREATED'; v_description := 'Membro cadastrado.';
    perform public.log_audit(new.church_id, 'members', v_action, 'member', new.id,
      new.full_name, v_description, null,
      jsonb_build_object('congregation_id', new.congregation_id, 'member_status', new.member_status, 'member_type', new.member_type), null, 'INFO');
  else
    if old.deleted_at is not null and new.deleted_at is null then
      v_action := 'MEMBER_RESTORED'; v_description := 'Cadastro de membro restaurado.';
    elsif new.deleted_at is distinct from old.deleted_at then
      v_action := 'MEMBER_ARCHIVED'; v_description := 'Cadastro de membro arquivado.';
    elsif new.congregation_id is distinct from old.congregation_id then
      v_action := 'MEMBER_TRANSFERRED'; v_description := 'Congregação do membro alterada.';
    elsif new.member_status is distinct from old.member_status then
      v_action := 'MEMBER_STATUS_CHANGED'; v_description := 'Situação do membro alterada.';
    else
      v_action := 'MEMBER_UPDATED'; v_description := 'Cadastro de membro atualizado.';
    end if;
    perform public.log_audit(new.church_id, 'members', v_action, 'member', new.id,
      new.full_name, v_description,
      jsonb_build_object('congregation_id', old.congregation_id, 'member_status', old.member_status, 'member_type', old.member_type),
      jsonb_build_object('congregation_id', new.congregation_id, 'member_status', new.member_status, 'member_type', new.member_type), null,
      case when v_action in ('MEMBER_ARCHIVED','MEMBER_TRANSFERRED') then 'WARNING' else 'INFO' end);
  end if;
  return new;
end;
$$;

revoke all on function public.audit_member_mutation() from public, anon, authenticated, service_role;

commit;
