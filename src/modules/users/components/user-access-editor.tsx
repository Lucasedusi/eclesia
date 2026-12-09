"use client";
import { useActionState, useEffect, useState } from "react";
import { Save, ShieldCheck } from "lucide-react";
import { ACCESS_ROLES, canCustomizePermission, scopesForRole, INITIAL_ACTION_STATE, ROLE_LABELS, SCOPE_LABELS, type AccessScope, type AccessRole, type AccessStatus, type ActionState } from "@/modules/auth/types/auth.types";
import type { AccessDetails, PermissionOption } from "../types/user-management.types";
import { setPermissionOverrideAction, updateAccessAction } from "../actions/user-management.actions";
import { UserFinanceAssignmentEditor } from "./user-finance-assignment";
import { useUserEditorTiming } from "../utils/user-editor-timings";
import { permissionLabels } from "@/modules/users/utils/permission-labels";
import { AccountantUnits } from "./accountant-units";
import { UserLoadingStatus } from "./user-loading-status";
import * as S from "./user-management.styles";

const ADMIN_ONLY_PERMISSIONS = new Set([
  "regions.manage",
  "congregations.manage",
  "positions.manage",
  "congregation_documents.view",
  "congregation_documents.manage",
]);

function PermissionEditor({ access, permissions }: { access: AccessDetails; permissions: PermissionOption[] }) {
  const labels = permissionLabels(permissions);
  const availablePermissions = permissions.filter(
    (permission) => canCustomizePermission(access.role, permission.key, access.scope) && (access.role === "ADMIN" || !ADMIN_ONLY_PERMISSIONS.has(permission.key)),
  );
  const [overrides, setOverrides] = useState(access.overrides);
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await setPermissionOverrideAction(previous, form);
    if (result.status === "success") {
      const key = String(form.get("permission"));
      const effect = form.get("effect");
      setOverrides(current => {
        const next = { ...current };
        if (effect === "ALLOW" || effect === "DENY") next[key] = effect;
        else delete next[key];
        return next;
      });
    }
    return result;
  }, INITIAL_ACTION_STATE);
  return <S.PermissionBox>
    <h3>Permissões personalizadas</h3><p>O papel define as permissões herdadas. Use exceções apenas quando necessário.</p>
    <S.OverrideChips>
      {Object.entries(overrides).map(([key, effect]) => (
        <span key={key} data-effect={effect}>
          {effect === "ALLOW" ? "Permitido" : "Negado"}: {labels.get(key) ?? "Permissão indisponível"}
        </span>
      ))}
    </S.OverrideChips>
    {state.status !== "idle" ? <S.Alert $success={state.status === "success"}>{state.message}</S.Alert> : null}
    <form action={action}>
      <input type="hidden" name="accessId" value={access.id} />
      <S.FormGrid>
        <S.Field>
          <span>Permissão</span>
          <S.Select name="permission" defaultValue="">
            {availablePermissions.map(({ key }) => (
              <option key={key} value={key}>{labels.get(key)}</option>
            ))}
          </S.Select>
        </S.Field>
        <S.Field><span>Comportamento</span><S.Select name="effect" defaultValue="INHERIT"><option value="INHERIT">Usar regra do papel</option><option value="ALLOW">Permitir individualmente</option><option value="DENY">Negar individualmente</option></S.Select></S.Field>
        <S.Field><span>&nbsp;</span><S.Button type="submit" disabled={pending}>{pending ? <S.Spinner /> : <ShieldCheck size={15}/>} Aplicar permissão</S.Button></S.Field>
      </S.FormGrid>
    </form>
  </S.PermissionBox>;
}

function useEditorResult<T>(request: Promise<T>, onFailure: T) {
  const [result, setResult] = useState<T>();
  useEffect(() => {
    let current = true;
    const settle = (value: T) => { if (current) setResult(() => value); };
    void request.then(settle, () => settle(onFailure));
    return () => { current = false; };
  }, [request, onFailure]);
  return result;
}

export default function UserAccessEditor({ details, startedAt, onSaved }: {
  details: Promise<AccessDetails | null>; startedAt: number; onSaved: (impact: string | undefined) => void;
}) {
  const access = useEditorResult(details, null);
  if (access === undefined) return <UserLoadingStatus>Carregando detalhes do acesso…</UserLoadingStatus>;
  if (!access) return <S.Alert role="alert">Não foi possível carregar este acesso. Feche e abra o editor para tentar novamente.</S.Alert>;
  return <EditorFields access={access} startedAt={startedAt} onSaved={onSaved} />;
}

function FinanceSection({ finance, startedAt, accessChanged }: {
  finance: NonNullable<AccessDetails["finance"]>; startedAt: number; accessChanged: boolean;
}) {
  const result = useEditorResult(finance, "unavailable");
  if (result === undefined) return <UserLoadingStatus>Carregando operação financeira…</UserLoadingStatus>;
  if (result === "unavailable") return <S.Alert role="alert">Não foi possível carregar a operação financeira. Feche e abra o editor para tentar novamente.</S.Alert>;
  if (!result) return null;
  return <UserFinanceAssignmentEditor {...result} startedAt={startedAt} accessChanged={accessChanged} />;
}

function EditorFields({ access, startedAt, onSaved }: {
  access: AccessDetails; startedAt: number; onSaved: (impact: string | undefined) => void;
}) {
  useUserEditorTiming("users.editor.ready", startedAt);
  const [scope, setScope] = useState<AccessScope>(access.scope);
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await updateAccessAction(previous, form);
    if (result.status === "success") onSaved(result.meta?.impact);
    return result;
  }, INITIAL_ACTION_STATE);
  const initialTargetId = access.congregationId ?? "";
  const [targetId, setTargetId] = useState(initialTargetId);
  const [role, setRole] = useState<AccessRole>(access.role);
  const [status, setStatus] = useState<AccessStatus>(access.status);
  const accessChanged = role !== access.role || status !== access.status || scope !== access.scope || targetId !== initialTargetId;
  return <S.Editor>
      {state.status !== "idle" ? <S.Alert $success={state.status === "success"}>{state.message}</S.Alert> : null}
      {access.canUpdateAccess && <form action={action}>
        <input type="hidden" name="accessId" value={access.id}/>
        {access.accessIds.map(id => <input key={id} type="hidden" name="expectedAccessIds" value={id} />)}
        <input type="hidden" name="previousRole" value={access.role}/>
        <S.FormGrid>
          <S.Field><span>Papel de acesso</span><S.Select name="role" value={role} onChange={event => {
            const next = event.target.value as AccessRole;
            setRole(next);
            if (!scopesForRole(next).includes(scope)) { setScope(scopesForRole(next)[0]); setTargetId(""); }
          }}>{ACCESS_ROLES.map((role)=><option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</S.Select></S.Field>
          <S.Field><span>Escopo</span><S.Select name="scope" value={scope} onChange={(event)=>{setScope(event.target.value as AccessScope); setTargetId("");}}>{scopesForRole(role).map((item)=><option key={item} value={item}>{SCOPE_LABELS[item]}</option>)}</S.Select></S.Field>
          <S.Field><span>Situação</span><S.Select name="status" value={status} onChange={event => setStatus(event.target.value as AccessStatus)}><option value="ACTIVE">Ativo</option><option value="INACTIVE">Inativo</option><option value="BLOCKED">Bloqueado</option></S.Select></S.Field>
          {role === "ACCOUNTANT" ? <AccountantUnits options={access.congregations} selected={access.accountantUnits} /> : scope !== "CHURCH" ? <S.Field><span>Alvo do escopo</span><S.Select name="targetId" value={targetId} onChange={event => setTargetId(event.target.value)}><option value="">Selecione</option>{access.congregations.map((option)=><option key={option.id} value={option.id}>{option.name}</option>)}</S.Select></S.Field> : <input type="hidden" name="targetId" value=""/>}
          <S.Field style={{gridColumn:"1 / -1"}}><span>Observação administrativa</span><S.Textarea name="notes" defaultValue={access.notes ?? ""}/></S.Field>
        </S.FormGrid>
        <S.FormFooter><S.Button type="submit" disabled={pending}>{pending?<S.Spinner/>:<Save size={15}/>} {pending?"Salvando...":"Salvar alterações"}</S.Button></S.FormFooter>
      </form>}
      {access.finance && <FinanceSection finance={access.finance} startedAt={startedAt} accessChanged={accessChanged}/>}
      {access.role !== "ACCOUNTANT" && access.scope === "CONGREGATION" && <S.PermissionBox><h3>Operação financeira</h3><p>Utiliza automaticamente a congregação deste acesso, conforme as permissões concedidas.</p></S.PermissionBox>}
      {access.canManagePermissions && access.role !== "ACCOUNTANT" && <PermissionEditor access={access} permissions={access.permissions}/>}
    </S.Editor>;
}
