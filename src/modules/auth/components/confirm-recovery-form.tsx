"use client";

import { useFormStatus } from "react-dom";
import { confirmRecoveryAction } from "../actions/auth.actions";
import { AuthFormCard } from "./auth-shell/auth-shell";
import * as S from "./auth-shell/auth-shell.styles";

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <S.Submit disabled={pending}>
      {pending && <S.Spinner />}{pending ? "Verificando…" : "Continuar"}
    </S.Submit>
  );
}

export function ConfirmRecoveryForm() {
  async function confirm(formData: FormData) {
    // Link previews only see the page. Send the fragment after an explicit confirmation.
    formData.set("token_hash", window.location.hash.slice(1));
    window.history.replaceState(window.history.state, "", window.location.pathname);
    await confirmRecoveryAction(formData);
  }

  return (
    <AuthFormCard title="Redefinir senha" description="Se você solicitou a recuperação da sua conta, continue para escolher uma nova senha.">
      <S.Form action={confirm}>
        <ConfirmButton />
      </S.Form>
    </AuthFormCard>
  );
}
