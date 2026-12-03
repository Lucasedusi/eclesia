import { Suspense } from "react";
import { AuthShell } from "@/modules/auth/components/auth-shell/auth-shell";
import { ForgotPasswordForm } from "@/modules/auth/components/password-recovery-forms";

type Props = { searchParams: Promise<{ erro?: string }> };

async function RecoveryContent({ searchParams }: Props) {
  const { erro } = await searchParams;
  const notice = erro === "link-invalido" ? "Este link é inválido ou expirou. Solicite outro abaixo."
    : erro === "sem-sessao" ? "Para definir uma nova senha, abra o link recebido por e-mail ou solicite outro abaixo."
    : undefined;
  return <ForgotPasswordForm notice={notice} />;
}

export default function ForgotPasswordPage(props: Props) {
  return (
    <AuthShell>
      <Suspense fallback={<p role="status">Preparando recuperação de senha…</p>}>
        <RecoveryContent {...props} />
      </Suspense>
    </AuthShell>
  );
}
