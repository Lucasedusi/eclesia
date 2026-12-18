import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

export default async function SupabaseTestPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const context = await requireAccessContext(PERMISSIONS.settingsView);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("churches")
    .select("id", { head: true, count: "exact" })
    .eq("id", context.church.id)
    .is("deleted_at", null);

  return (
    <main style={{ padding: "40px", fontFamily: "Arial, sans-serif" }}>
      <h1>Teste de conexão com Supabase</h1>
      <p role="status">{!error && count === 1 ? "Conexão confirmada." : "Conexão indisponível."}</p>
    </main>
  );
}
