"use client";

import Link from "next/link";
import { LOGIN_FORM_URL } from "../constants/auth-entry";
import { useActionState } from "react";
import { forgotPasswordAction, updatePasswordAction } from "../actions/auth.actions";
import { INITIAL_ACTION_STATE } from "../types/auth.types";
import { AuthFormCard } from "./auth-shell/auth-shell";
import { PasswordField } from "./password-field";
import * as S from "./auth-shell/auth-shell.styles";

export function ForgotPasswordForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState(forgotPasswordAction, INITIAL_ACTION_STATE);
  if (state.status === "success") {
    return (
      <AuthFormCard title="Confira seu e-mail">
        <S.Alert role="status" $success>{state.message}</S.Alert>
        <S.SwitchText><Link href={LOGIN_FORM_URL}>Voltar para o login</Link></S.SwitchText>
      </AuthFormCard>
    );
  }
  return (
    <AuthFormCard title="Esqueceu a senha?" description="Informe seu e-mail para solicitar um link de recuperação.">
      <S.Form action={action} noValidate>
        {notice && <S.Alert role="status">{notice}</S.Alert>}
        {state.status === "error" && <S.Alert role="alert">{state.message}</S.Alert>}
        <S.Field>
          <S.Label htmlFor="recovery-email">E-mail</S.Label>
          <S.Input
            id="recovery-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@igreja.com.br"
            $invalid={Boolean(state.fieldErrors?.email)}
            aria-invalid={Boolean(state.fieldErrors?.email)}
            aria-describedby={state.fieldErrors?.email ? "recovery-email-error" : undefined}
            required
          />
          {state.fieldErrors?.email?.[0] && <S.FieldError id="recovery-email-error">{state.fieldErrors.email[0]}</S.FieldError>}
        </S.Field>
        <S.Submit disabled={pending}>
          {pending && <S.Spinner />}{pending ? "Enviando..." : "Enviar instruções"}
        </S.Submit>
      </S.Form>
      <S.SwitchText><Link href={LOGIN_FORM_URL}>Voltar para o login</Link></S.SwitchText>
    </AuthFormCard>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePasswordAction, INITIAL_ACTION_STATE);
  if (state.status === "success") {
    return (
      <AuthFormCard title="Senha alterada">
        <S.Alert role="status" $success>{state.message}</S.Alert>
        <S.SwitchText><Link href={state.redirectTo ?? "/"}>Continuar</Link></S.SwitchText>
      </AuthFormCard>
    );
  }
  return (
    <AuthFormCard title="Defina uma nova senha" description="Use ao menos 8 caracteres, incluindo letras e números.">
      <S.Form action={action} noValidate>
        {state.status === "error" && <S.Alert role="alert">{state.message}</S.Alert>}
        {state.status === "error" && state.redirectTo && <Link href={state.redirectTo}>Solicitar novo link</Link>}
        <PasswordField name="password" label="Nova senha" autoComplete="new-password" error={state.fieldErrors?.password?.[0]} />
        <PasswordField name="passwordConfirmation" label="Confirmar nova senha" autoComplete="new-password" error={state.fieldErrors?.passwordConfirmation?.[0]} />
        <S.Submit disabled={pending}>
          {pending && <S.Spinner />}{pending ? "Salvando..." : "Salvar nova senha"}
        </S.Submit>
      </S.Form>
    </AuthFormCard>
  );
}
