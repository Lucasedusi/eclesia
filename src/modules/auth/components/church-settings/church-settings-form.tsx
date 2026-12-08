"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { AdministrativeInput } from "@/styles/administrative-controls";
import { updateChurchSettingsAction } from "../../actions/church-settings.actions";
import { institutionFields, preferenceFields, type InstitutionValues, type PreferenceValues } from "../../constants/church-settings";
import { INITIAL_ACTION_STATE, type ActionState } from "../../types/auth.types";

type Props = {
  accessId: string;
  institution: InstitutionValues | null;
  preferences: PreferenceValues | null;
  canUpdateInstitution: boolean;
  canUpdatePreferences: boolean;
};

export function ChurchSettingsForm({ accessId, institution, preferences, canUpdateInstitution, canUpdatePreferences }: Props) {
  const router = useRouter();
  const [retrying, retry] = useTransition();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const values: Record<string, string | number | null> = { ...institution, ...preferences };
  const [state, action, pending] = useActionState(async (_previous: ActionState, submitted: FormData) => {
    const changes = new FormData();
    for (const [field, value] of submitted) {
      if (Object.hasOwn(draft, field) && value !== String(values[field] ?? "")) changes.set(field, value);
    }
    const result = await updateChurchSettingsAction(accessId, changes);
    if (result.status === "success") setDraft({});
    return result;
  }, INITIAL_ACTION_STATE);

  const canSave = (institution && canUpdateInstitution) || (preferences && canUpdatePreferences);
  const hasChanges = Object.entries(draft).some(([field, value]) =>
    Object.hasOwn(values, field) && value !== String(values[field] ?? "") &&
    (Object.hasOwn(institutionFields, field) ? canUpdateInstitution : canUpdatePreferences));

  function fields(labels: Record<string, string>, editable: boolean) {
    return <fieldset disabled={!editable || pending} className="grid gap-5 md:grid-cols-2">
      {Object.entries(labels).map(([name, label]) => <label key={name} className="grid gap-2">
        <span className="text-[calc(11px+var(--eclesia-font-size-adjustment))] font-semibold text-slate-600">{label}</span>
        <AdministrativeInput name={name} type={name === "email" ? "email" : name === "member_code_padding" ? "number" : "text"}
          aria-invalid={Boolean(state.fieldErrors?.[name]?.length)}
          value={draft[name] ?? String(values[name] ?? "")}
          onChange={event => {
            const value = event.target.value;
            setDraft(previous => ({ ...previous, [name]: value }));
          }} />
        {state.fieldErrors?.[name]?.[0] && <small className="font-semibold text-red-500">{state.fieldErrors[name][0]}</small>}
      </label>)}
    </fieldset>;
  }

  function readError(message: string) {
    return <div role="alert" className="rounded-xl bg-slate-50 p-4 text-sm">
      <p>{message}</p>
      <button type="button" className="mt-2 underline" disabled={retrying || pending}
        onClick={() => retry(() => router.refresh())}>{retrying ? "Recarregando..." : "Tentar novamente"}</button>
    </div>;
  }

  return <form action={action} className="rounded-[20px] border border-[#EAECF0] bg-white p-6 shadow-[var(--shadow-card)]">
    {state.status !== "idle" && <div role="status" className={`mb-5 rounded-[10px] border px-4 py-3 text-xs font-semibold ${state.status === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>{state.message}</div>}
    <section aria-label="Identificação institucional">
      <div className="mb-6"><h2 className="m-0 text-base font-bold text-slate-900">Identificação institucional</h2>
        <p className="mt-1 text-xs text-slate-500">Dados principais exibidos no ambiente e nos relatórios.</p></div>
      {institution ? fields(institutionFields, canUpdateInstitution) : readError("Não foi possível carregar os dados da igreja.")}
    </section>
    <section aria-label="Preferências da igreja" className="mt-7 border-t border-[#EAECF0] pt-6">
      <h2 className="mb-5 text-base font-bold text-slate-900">Preferências da igreja</h2>
      {preferences ? <>
        {fields({ display_church_name: preferenceFields.display_church_name }, canUpdatePreferences)}
        <h3 className="my-5 text-sm font-bold text-slate-900">Código automático dos membros</h3>
        {fields({ member_code_prefix: preferenceFields.member_code_prefix, member_code_padding: preferenceFields.member_code_padding }, canUpdatePreferences)}
      </> : readError("Não foi possível carregar as preferências da igreja.")}
    </section>
    {canSave ? <div className="mt-6 flex justify-end"><button className="app-button-primary" disabled={!hasChanges || pending || retrying} type="submit">
      <Save size={16} />{pending ? "Salvando..." : "Salvar configurações"}</button></div>
      : !canUpdateInstitution && !canUpdatePreferences && <p className="mt-6 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Seu acesso permite apenas consultar estas configurações.</p>}
  </form>;
}
