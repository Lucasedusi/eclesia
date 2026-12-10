import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { activeSession } from "@/modules/auth/services/active-session";
import { AuthShell } from "@/modules/auth/components/auth-shell/auth-shell";
import { ResetPasswordForm } from "@/modules/auth/components/password-recovery-forms";

async function PasswordContent() {
  await connection();
  const supabase = await createClient();
  if (!await activeSession(supabase)) redirect("/recuperar-senha?erro=sem-sessao");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/recuperar-senha?erro=sem-sessao");

  return <ResetPasswordForm />;
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<p role="status">Verificando sua sessão…</p>}>
        <PasswordContent />
      </Suspense>
    </AuthShell>
  );
}
