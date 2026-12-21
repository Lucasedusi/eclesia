"use client";

import { KeyRound, Loader2, LogOut, Save, UserRound } from "lucide-react";
import Link from "next/link";
import { lazy, Suspense, useActionState, useState, useSyncExternalStore, useTransition } from "react";
import { PickerSelect } from "@/components/form/pickers/picker-select";
import { Button } from "@/components/ui/button";
import { APP_CONFIG } from "@/constants/app";
import { logoutAction, updateProfileAction } from "../../actions/auth.actions";
import { INITIAL_ACTION_STATE } from "../../types/auth.types";
import styles from "./profile.module.css";

type Props = {
  readOnly: boolean;
  profile: { fullName: string; displayName: string; email: string; phone: string; whatsapp: string; locale: string; timezone: string };
};

const Modal = lazy(() => import("@/components/ui/modal").then(module => ({ default: module.Modal })));
const mobileProfile = "(max-width: 1023px)";
function subscribeToSize(notify: () => void) {
  const media = window.matchMedia(mobileProfile);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

const labelClass = "text-[calc(11px+var(--eclesia-font-size-adjustment))] font-bold text-slate-600";
const controlClass = "min-w-0 min-h-[50px] rounded-[10px] border border-[#D9DEEA] bg-[#F8F9FC] px-4 text-[calc(13px+var(--eclesia-font-size-adjustment))] font-medium text-slate-700";
const iconClass = "grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[#EEF2FF] text-[#415BA5]";

function ProfileLogout() {
  const [confirming, setConfirming] = useState(false);
  const [opening, startOpening] = useTransition();
  const [pending, startTransition] = useTransition();
  return <Suspense fallback={null}><div className={styles.mobileActions}>
    <button type="button" className={`app-button-secondary ${styles.signOut}`} disabled={opening}
      aria-haspopup="dialog" onClick={() => startOpening(() => setConfirming(true))}>
      {opening ? <Loader2 className="animate-spin" size={17} aria-hidden /> : <LogOut size={17} aria-hidden />}
      Sair do aplicativo
    </button>
    {confirming && <Modal
      size="sm"
      title="Sair do aplicativo?"
      description="Para acessar o Eklesias novamente, você precisará entrar na sua conta."
      onClose={() => setConfirming(false)}
      busy={pending}
      footer={<>
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => setConfirming(false)}>Cancelar</Button>
        <Button size="sm" variant="danger" loading={pending} onClick={() => startTransition(() => logoutAction())}>
          {pending ? "Saindo…" : "Sair"}
        </Button>
      </>}
    />}
    <footer>
      <strong>{APP_CONFIG.name}</strong> · Gestão de Igrejas
      <span>Versão {APP_CONFIG.version}</span>
    </footer>
  </div></Suspense>;
}

export function ProfileForm({ profile, readOnly }: Props) {
  const [state, action, pending] = useActionState(updateProfileAction, INITIAL_ACTION_STATE);
  const mobile = useSyncExternalStore(subscribeToSize, () => window.matchMedia(mobileProfile).matches, () => false);

  function field(name: "fullName" | "displayName" | "phone" | "whatsapp", label: string) {
    const desktopOnly = name === "phone";
    const error = state.fieldErrors?.[name]?.[0];
    return <label className={`grid min-w-0 gap-2 ${desktopOnly ? styles.desktopField : ""}`}>
      <span className={labelClass}>{label}</span>
      <input className={`${controlClass} outline-none transition focus:border-[#415BA5] focus:bg-white focus:ring-4 focus:ring-[#415BA5]/10`}
        name={name} readOnly={readOnly} disabled={desktopOnly && mobile} defaultValue={profile[name]} />
      {error && <small className="font-semibold text-red-500">{error}</small>}
    </label>;
  }

  return <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[1fr_.36fr]">
    <form action={readOnly ? undefined : action} className="rounded-[20px] border border-[#EAECF0] bg-white p-6 shadow-[var(--shadow-card)]">
      <div className="mb-6 flex items-center gap-3 border-b border-[#EAECF0] pb-5">
        <span className={iconClass}><UserRound size={20} aria-hidden /></span>
        <div>
          <h2 className="m-0 text-base font-bold text-slate-900">Dados pessoais</h2>
          <p className="mt-1 text-xs font-normal text-slate-500">Informações exibidas dentro do sistema.</p>
        </div>
      </div>
      {state.status !== "idle" && <div role="status" className={`mb-5 rounded-[10px] border px-4 py-3 text-xs font-semibold ${state.status === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>{state.message}</div>}
      <div className="grid gap-5 md:grid-cols-2">
        {field("fullName", "Nome completo")}
        {field("displayName", "Nome de exibição")}
        {field("phone", "Telefone")}
        {field("whatsapp", "WhatsApp")}
        <label className={`grid gap-2 ${styles.desktopField}`}>
          <span className={labelClass}>Idioma</span>
          <PickerSelect disabled={readOnly || mobile} name="locale" defaultValue={profile.locale} className={controlClass}>
            <option value="pt-BR">Português (Brasil)</option>
          </PickerSelect>
        </label>
        <label className={`grid gap-2 ${styles.desktopField}`}>
          <span className={labelClass}>Fuso horário</span>
          <PickerSelect disabled={readOnly || mobile} name="timezone" defaultValue={profile.timezone} className={controlClass}>
            <option value="America/Sao_Paulo">Brasília / São Paulo</option>
            <option value="America/Manaus">Manaus</option>
            <option value="America/Belem">Belém</option>
          </PickerSelect>
        </label>
      </div>
      {!readOnly && <div className="mt-6 flex justify-end">
        <button disabled={pending} className="app-button-primary max-[850px]:w-full" type="submit">
          {pending ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} {pending ? "Salvando..." : "Salvar perfil"}
        </button>
      </div>}
    </form>
    <aside className="min-w-0 rounded-[20px] border border-[#EAECF0] bg-white p-6 shadow-[var(--shadow-card)]">
      <div className={styles.security}>
        <span className={iconClass}><KeyRound size={20} aria-hidden /></span>
        <div className="min-w-0">
          <h2 className="mt-5 text-base font-bold text-slate-900">Segurança da conta</h2>
          <p className="mt-2 text-xs font-normal leading-6 text-slate-500">E-mail autenticado: <strong className="[overflow-wrap:anywhere] text-slate-700">{profile.email}</strong>. Você pode alterar sua senha nesta sessão.</p>
        </div>
      </div>
      <Link className="app-button-secondary mt-5 w-full border border-[#D9DEEA]" href="/redefinir-senha">Alterar minha senha</Link>
    </aside>
    <ProfileLogout />
  </div>;
}
