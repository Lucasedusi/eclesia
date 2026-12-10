"use client";

import Link from "next/link";
import { Suspense, use, useActionState, useEffect, useId, useRef } from "react";
import { APP_CONFIG } from "@/constants/app";
import { loginAction } from "../actions/auth.actions";
import { INITIAL_ACTION_STATE } from "../types/auth.types";
import { AuthFormCard, loginHeading } from "./auth-shell/auth-shell";
import { PasswordField } from "./password-field";
import { clearLoginSubmission, reportLoginFormReady, startLoginSubmission } from "../utils/login-timings";
import * as S from "./auth-shell/auth-shell.styles";

type LoginFormProps = {
  next?: string;
  linkError?: boolean;
  sessionExpired?: boolean;
  availability: Promise<boolean | null>;
  registrationStatus?: "closed" | "unavailable";
};

function RegistrationLink({ availability }: Pick<LoginFormProps, "availability">) {
  if (!use(availability)) return null;
  return (
    <S.SwitchText>
      <S.DesktopDescription>Primeiro acesso ao {APP_CONFIG.name}? </S.DesktopDescription><Link href="/cadastro">Criar primeira conta</Link>
    </S.SwitchText>
  );
}

export function LoginForm({
  next,
  linkError,
  sessionExpired,
  availability,
  registrationStatus,
}: LoginFormProps) {
  const emailId = useId();
  const emailInput = useRef<HTMLInputElement>(null);
  const [state, formAction, pending] = useActionState(
    loginAction,
    INITIAL_ACTION_STATE,
  );

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_LOGIN_TIMINGS !== "true") return;
    const frame = requestAnimationFrame(() => {
      if (emailInput.current?.getClientRects().length) reportLoginFormReady();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (state.status === "error") clearLoginSubmission();
  }, [state]);

  return (
    <AuthFormCard login {...loginHeading}>

      <S.Form action={formAction} onSubmit={startLoginSubmission} noValidate>
        <input type="hidden" name="next" value={next ?? ""} />
        {sessionExpired ? (
          <S.Alert role="alert">Sua sessão expirou. Entre novamente para continuar.</S.Alert>
        ) : null}
        {linkError ? (
          <S.Alert role="alert">
            Este link é inválido ou expirou.{" "}
            <Link href="/recuperar-senha">Solicitar novo link de recuperação</Link>
          </S.Alert>
        ) : null}
        {registrationStatus === "closed" ? (
          <S.Alert>
            O cadastro inicial já foi concluído. Novos usuários devem entrar por
            convite do Administrador.
          </S.Alert>
        ) : null}
        {registrationStatus === "unavailable" ? (
          <S.Alert>
            O cadastro inicial está temporariamente indisponível. Verifique a
            configuração do servidor.
          </S.Alert>
        ) : null}
        {state.status === "error" ? <S.Alert role="alert">{state.message}</S.Alert> : null}

        <S.Field>
          <S.Label htmlFor={emailId}>E-mail</S.Label>
          <S.Input
            data-entry-start
            ref={emailInput}
            id={emailId}
            name="email"
            type="email"
            placeholder="E-mail"
            autoComplete="email"
            $invalid={Boolean(state.fieldErrors?.email)}
            aria-invalid={Boolean(state.fieldErrors?.email)}
            aria-describedby={state.fieldErrors?.email ? `${emailId}-error` : undefined}
            required
          />
          {state.fieldErrors?.email?.[0] ? <S.FieldError id={`${emailId}-error`}>{state.fieldErrors.email[0]}</S.FieldError> : null}
        </S.Field>

        <PasswordField
          name="password"
          label="Senha"
          placeholder="Senha"
          error={state.fieldErrors?.password?.[0]}
          labelAction={<S.FieldLink as={Link} href="/recuperar-senha">Esqueci minha senha</S.FieldLink>}
        />

        <S.Submit type="submit" disabled={pending}>
          {pending ? <S.Spinner /> : null}
          {pending ? "Entrando..." : "Entrar"}
        </S.Submit>
      </S.Form>

      <Suspense fallback={null}><RegistrationLink availability={availability} /></Suspense>
    </AuthFormCard>
  );
}
