"use client";
import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Copy, MailPlus } from "lucide-react";
import { ACCESS_ROLES, INITIAL_ACTION_STATE, ROLE_LABELS, scopesForRole, SCOPE_LABELS, type AccessRole, type AccessScope } from "@/modules/auth/types/auth.types";
import { cancelInvitationAction, inviteUserAction, resendInvitationAction } from "../actions/user-management.actions";
import { loadInvitationPage } from "../actions/user-directory.actions";
import { DIRECTORY_PAGE_SIZE, type InvitationItem, type InvitationPage, type ScopeOption } from "../types/user-management.types";
import { AccountantUnits } from "./accountant-units";
import * as S from "./user-management.styles";

export function InvitationForm({ congregations }: { congregations: ScopeOption[] }) {
  const [role,setRole] = useState<AccessRole>("SECRETARY");
  const [scope,setScope] = useState<AccessScope>("CONGREGATION");
  const [state,action,pending] = useActionState(inviteUserAction,INITIAL_ACTION_STATE);
  function copyLink(){ if(state.meta?.invitationPath) void navigator.clipboard.writeText(`${window.location.origin}${state.meta.invitationPath}`); }
  return <S.InviteForm action={action}>
    {state.status !== "idle" ? <S.Alert $success={state.status === "success"}>{state.message}{state.meta?.invitationPath?<S.CopyRow><input readOnly value={state.meta.invitationPath}/><S.Button type="button" $secondary onClick={copyLink}><Copy size={14}/></S.Button></S.CopyRow>:null}</S.Alert>:null}
    <S.InviteField><span>Nome completo</span><S.Control name="name" placeholder="Nome do usuário" required/></S.InviteField>
    <S.InviteField><span>E-mail</span><S.Control name="email" type="email" placeholder="usuario@igreja.com.br" required/></S.InviteField>
    <S.InviteField><span>Papel</span><S.Select name="role" value={role} onChange={event => {
      const next = event.target.value as AccessRole;
      setRole(next);
      if (!scopesForRole(next).includes(scope)) setScope(scopesForRole(next)[0]);
    }}>{ACCESS_ROLES.map((role)=><option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</S.Select></S.InviteField>
    <S.InviteField><span>Escopo</span><S.Select name="scope" value={scope} onChange={(event)=>setScope(event.target.value as AccessScope)}>{scopesForRole(role).map((item)=><option key={item} value={item}>{SCOPE_LABELS[item]}</option>)}</S.Select></S.InviteField>
    {role === "ACCOUNTANT" ? <AccountantUnits options={congregations} /> : scope !== "CHURCH" ? <S.InviteField><span>Congregação</span><S.Select name="targetId" defaultValue="" required><option value="">Selecione</option>{congregations.map((option)=><option key={option.id} value={option.id}>{option.name}</option>)}</S.Select></S.InviteField> : <input type="hidden" name="targetId" value=""/>}
    {role === "ACCOUNTANT" && <p>O contador pode consultar o Financeiro, gerar relatórios e exportar os dados das congregações selecionadas.</p>}
    <S.InviteField><span>Observação administrativa</span><S.Textarea name="notes" placeholder="Opcional"/></S.InviteField>
    <S.Button type="submit" disabled={pending}>{pending?<S.Spinner/>:<MailPlus size={16}/>} {pending?"Enviando...":"Enviar convite"}</S.Button>
  </S.InviteForm>;
}

function ResendButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={disabled || pending}>{pending ? "Reenviando…" : "Reenviar"}</button>;
}

function PendingInvitations({ invitations, canInvite }: { invitations: InvitationItem[]; canInvite: boolean }) {
  const [state, manage, pending] = useActionState(async (previous: typeof INITIAL_ACTION_STATE, form: FormData) => {
    const action = form.get("operation") === "cancel" ? cancelInvitationAction : resendInvitationAction;
    return action(previous, form);
  }, INITIAL_ACTION_STATE);
  return <>
    {state.status !== "idle" && !pending &&
      <S.Alert role={state.status === "error" ? "alert" : "status"} $success={state.status === "success"}>{state.message}</S.Alert>}
    <S.PendingList>{invitations.length ? invitations.map(invitation =>
      <S.Pending key={invitation.id}>
        <strong>{invitation.name}</strong>
        <small>{invitation.email} · {ROLE_LABELS[invitation.role]} · {invitation.targetName}</small>
        {canInvite && <div className="actions">
          <form action={manage}>
            <input type="hidden" name="invitationId" value={invitation.id}/>
            <ResendButton disabled={pending}/>
          </form>
          <form action={manage}>
            <input type="hidden" name="operation" value="cancel"/>
            <input type="hidden" name="invitationId" value={invitation.id}/>
            <button type="submit" disabled={pending}>Cancelar</button>
          </form>
        </div>}
      </S.Pending>) : <S.Empty>Nenhum convite pendente.</S.Empty>}</S.PendingList>
  </>;
}

export function InvitationList({ initial, canInvite }: { initial: InvitationPage; canInvite: boolean }) {
  const [selection, setSelection] = useState<{ initial: InvitationPage; value: InvitationPage } | null>(null);
  const [busy, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const current = selection?.initial === initial ? selection.value : initial;
  function change(page: number) {
    start(async () => {
      const value = await loadInvitationPage(page).catch(() => null);
      setFailed(!value);
      if (value) setSelection({ initial, value });
    });
  }
  return <>
    <PendingInvitations invitations={current.items} canInvite={canInvite} />
    {failed && <S.Alert role="alert">Não foi possível carregar a página de convites.</S.Alert>}
    {current.total > DIRECTORY_PAGE_SIZE && <S.Pager aria-label="Páginas de convites">
      <S.Button type="button" $secondary disabled={busy || current.page === 1} onClick={() => change(current.page - 1)}>Anterior</S.Button>
      <span>Página {current.page}</span>
      <S.Button type="button" $secondary disabled={busy || current.page * DIRECTORY_PAGE_SIZE >= current.total} onClick={() => change(current.page + 1)}>Próxima</S.Button>
    </S.Pager>}
  </>;
}
