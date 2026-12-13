"use client";

import { Clock3 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { logoutAction } from "../actions/auth.actions";
import { isPublicPath } from "../utils/public-path";
import { monitorSession, notifyLoginPage, type SessionNotice } from "../utils/session-monitor";
import styles from "./session-guard.module.css";

export function SessionGuard() {
  const pathname = usePathname();
  const visitedFinance = useRef(false);
  useEffect(() => {
    if (pathname === "/login") notifyLoginPage();
    if (pathname === "/financeiro" || pathname.startsWith("/financeiro/")) {
      visitedFinance.current = true;
    } else if (visitedFinance.current && [
      "/login", "/acesso-indisponivel", "/acesso-negado", "/aguardando-liberacao", "/onboarding",
    ].includes(pathname)) {
      // A soft redirect can retain the original financial RSC payload in the
      // document even after the visible page and previous layout are gone.
      visitedFinance.current = false;
      window.location.reload();
    }
  }, [pathname]);
  return isPublicPath(pathname) ? null : <ProtectedSession />;
}

function ProtectedSession() {
  const [notice, setNotice] = useState<SessionNotice | null>(null);
  useEffect(() => monitorSession(setNotice), []);
  return notice ? <SessionDialog notice={notice} /> : null;
}

function SessionDialog({ notice }: { notice: SessionNotice }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const { seconds, absolute, failed, pending } = notice;
  const locked = seconds === 0;
  const clock = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-locked={locked}
      aria-labelledby="session-title"
      aria-describedby="session-description"
      onCancel={event => event.preventDefault()}
      onKeyDown={event => event.stopPropagation()}
    >
      <span className={styles.icon}><Clock3 aria-hidden="true" size={26} /></span>
      <h2 id="session-title">{locked ? "Sessão bloqueada" : "Sua sessão está prestes a expirar"}</h2>
      <p id="session-description">
        {locked ? (pending ? "Verificando se a sessão ainda está ativa…" : "Confira sua conexão para tentar novamente.")
          : absolute ? "Você está perto do limite de 8 horas. Salve seu trabalho antes de entrar novamente."
          : "Não detectamos atividade recente. Para manter esta página aberta, confirme que deseja continuar."}
      </p>
      {!locked && <div role="timer" aria-label="Tempo restante" className={styles.time}>{clock}</div>}
      {failed && <p role="alert">Não foi possível confirmar sua sessão. Tente novamente.</p>}
      <div className={styles.actions}>
        <Button loading={pending} onClick={notice.proceed}>
          {locked ? "Verificar sessão" : absolute ? "Voltar e salvar" : "Continuar conectado"}
        </Button>
        {notice.id && (
          <form action={logoutAction}>
            <input type="hidden" name="sessionId" value={notice.id} />
            <Button fullWidth variant="outline" type="submit" disabled={pending}>Encerrar sessão</Button>
          </form>
        )}
      </div>
    </dialog>
  );
}
