import { cookies } from "next/headers";
import { Suspense } from "react";
import { AuthShell } from "@/modules/auth/components/auth-shell/auth-shell";
import { LoginForm } from "@/modules/auth/components/login-form";
import { LoginFormSkeleton } from "@/modules/auth/components/auth-form-skeleton";
import { MobileWelcome } from "@/modules/auth/components/mobile-welcome";
import styles from "@/modules/auth/components/mobile-welcome.module.css";
import { WELCOME_COOKIE } from "@/modules/auth/constants/auth-entry";
import { getCachedInitialRegistrationAvailability } from "@/modules/auth/services/initial-registration.service";

type LoginParams = { next?: string; erro?: string; cadastro?: string; etapa?: string };
type LoginPageProps = { searchParams: Promise<LoginParams> };

async function initialAccountAvailable() {
  try {
    return (await getCachedInitialRegistrationAvailability()).available;
  } catch {
    return null;
  }
}

async function LoginContent({ params, availability }: {
  params: LoginParams;
  availability: Promise<boolean | null>;
}) {
  return (
    <LoginForm
      next={params.next}
      linkError={params.erro === "link-invalido"}
      canCreateInitialAccount={(await availability) === true}
      registrationStatus={
        params.cadastro === "encerrado"
          ? "closed"
          : params.cadastro === "indisponivel"
            ? "unavailable"
            : undefined
      }
    />
  );
}

async function LoginEntry({ searchParams }: LoginPageProps) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const availability = initialAccountAvailable();
  const form = (
    <Suspense fallback={<LoginFormSkeleton />}>
      <LoginContent params={params} availability={availability} />
    </Suspense>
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
