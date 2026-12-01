"use client";

import Link from "next/link";
import { LOGIN_FORM_URL } from "../constants/auth-entry";
import { useActionState } from "react";
import { signUpAction } from "../actions/auth.actions";
import { INITIAL_ACTION_STATE } from "../types/auth.types";
import { RegistrationHeader } from "./auth-shell/auth-shell";
import { PasswordField } from "./password-field";
import * as S from "./auth-shell/auth-shell.styles";

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(
    signUpAction,
    INITIAL_ACTION_STATE,
  );

  return (
    <>
      <RegistrationHeader />

      <S.Form action={formAction} noValidate>
        {state.status !== "idle" ? (
          <S.Alert role="status" $success={state.status === "success"}>
            {state.message}
          </S.Alert>
        ) : null}
        <S.Field>
          <S.Label htmlFor="fullName">Nome completo</S.Label>
          <S.Input
            data-entry-start
            id="fullName"
            name="fullName"
            placeholder="Nome completo"
            autoComplete="name"
            $invalid={Boolean(state.fieldErrors?.fullName)}
            aria-invalid={Boolean(state.fieldErrors?.fullName)}
            aria-describedby={state.fieldErrors?.fullName ? "fullName-error" : undefined}
            required
          />
          {state.fieldErrors?.fullName?.[0] ? (
            <S.FieldError id="fullName-error">{state.fieldErrors.fullName[0]}</S.FieldError>
          ) : null}
        </S.Field>
        <S.Field>
          <S.Label htmlFor="signup-email">E-mail</S.Label>
          <S.Input
            id="signup-email"
            name="email"
            type="email"
            placeholder="E-mail"
            autoComplete="email"
            $invalid={Boolean(state.fieldErrors?.email)}
            aria-invalid={Boolean(state.fieldErrors?.email)}
            aria-describedby={state.fieldErrors?.email ? "signup-email-error" : undefined}
            required
          />
          {state.fieldErrors?.email?.[0] ? (
            <S.FieldError id="signup-email-error">{state.fieldErrors.email[0]}</S.FieldError>
          ) : null}
        </S.Field>
        <PasswordField
          name="password"
          label="Senha"
          placeholder="Senha"
          autoComplete="new-password"
          error={state.fieldErrors?.password?.[0]}
        />
        <PasswordField
          name="passwordConfirmation"
          label="Confirmar senha"
          placeholder="Confirmar senha"
          autoComplete="new-password"
          error={state.fieldErrors?.passwordConfirmation?.[0]}
        />
        <S.CheckRow>
          <input type="checkbox" name="acceptedTerms" required
            aria-invalid={Boolean(state.fieldErrors?.acceptedTerms)}
            aria-describedby={state.fieldErrors?.acceptedTerms ? "signup-terms-error" : undefined} />
          <span>
            Li e aceito os <a href="#">Termos de Uso</a> e a{" "}
            <a href="#">Política de Privacidade</a>.
          </span>
        </S.CheckRow>
        {state.fieldErrors?.acceptedTerms?.[0] ? (
          <S.FieldError id="signup-terms-error">{state.fieldErrors.acceptedTerms[0]}</S.FieldError>
        ) : null}
        <S.Submit type="submit" disabled={pending}>
          {pending ? <S.Spinner /> : null}
          {pending ? "Criando conta..." : "Criar minha conta"}
        </S.Submit>
      </S.Form>
      <S.SwitchText>
        <S.DesktopDescription>Já possui uma conta? </S.DesktopDescription><Link href={LOGIN_FORM_URL}>Entrar no sistema</Link>
      </S.SwitchText>
    </>
  );
}
