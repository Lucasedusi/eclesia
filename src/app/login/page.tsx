import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { publicLoginCard } from "@/constants/brand-metadata";
import { AuthShell } from "@/modules/auth/components/auth-shell/auth-shell";
import { LoginForm } from "@/modules/auth/components/login-form";
import { LoginFormSkeleton } from "@/modules/auth/components/auth-form-skeleton";
import { MobileWelcome } from "@/modules/auth/components/mobile-welcome";
import styles from "@/modules/auth/components/mobile-welcome.module.css";
import { WELCOME_COOKIE } from "@/modules/auth/constants/auth-entry";
import { getCachedInitialRegistrationAvailability } from "@/modules/auth/services/initial-registration.service";

export const metadata: Metadata = { openGraph: publicLoginCard };

type LoginParams = { next?: string; erro?: string; cadastro?: string; etapa?: string };
type LoginPageProps = { searchParams: Promise<LoginParams> };

async function initialAccountAvailable() {
  try {
    return (await getCachedInitialRegistrationAvailability()).available;
  } catch {
    return null;
  }
}

async function LoginEntry({ searchParams }: LoginPageProps) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const availability = initialAccountAvailable();
  const form = (
    <LoginForm
      next={params.next}
      sessionExpired={params.erro === "sessao-expirada"}
      linkError={params.erro === "link-invalido"}
      availability={availability}
      registrationStatus={
        params.cadastro === "encerrado"
          ? "closed"
          : params.cadastro === "indisponivel"
            ? "unavailable"
            : undefined
      }
    />
  );
  const firstVisit = !cookieStore.has(WELCOME_COOKIE) && params.etapa !== "entrar"
    && !params.erro && !params.cadastro && (!params.next || params.next === "/");

  if (!firstVisit) return form;

  return (
    <>
      <MobileWelcome availability={availability} />
      <div className={styles.desktopForm}>{form}</div>
    </>
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <AuthShell entry>
      <Suspense fallback={<LoginFormSkeleton />}>
        <LoginEntry searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
