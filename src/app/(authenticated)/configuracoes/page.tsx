import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/ui/page-header";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { ChurchSettingsForm } from "@/modules/auth/components/church-settings/church-settings-form";
import { ChurchCredentialLogoForm } from "@/modules/auth/components/church-settings/church-credential-logo-form";
import { loadChurchLogoDataUri } from "@/modules/auth/services/church-logo.service";

export default async function SettingsPage() {
  const context = await requireAccessContext(PERMISSIONS.settingsView);
  const supabase: SupabaseClient<Database> = await createClient();
  const [church, settings] = await Promise.all([
    supabase.from("churches").select("name, legal_name, document, email, phone, whatsapp, senior_pastor_name, senior_pastor_spouse_name, logo_url")
      .eq("id", context.church.id).is("deleted_at", null).single(),
    supabase.from("app_settings").select("display_church_name, member_code_prefix, member_code_padding, logo_url")
      .eq("church_id", context.church.id).is("deleted_at", null).single(),
  ]);
  const institution = church.error ? null : church.data;
  const preferences = settings.error ? null : settings.data;
  const canUpdatePreferences = hasPermission(context.permissions, PERMISSIONS.settingsUpdate);
  const logoAvailable = preferences && (preferences.logo_url || institution);
  const logoDataUri = logoAvailable
    ? await loadChurchLogoDataUri(preferences.logo_url || institution?.logo_url || null, context.church.id, supabase)
    : null;
  return <>
    <PageHeader title="Configurações da igreja" subtitle="Revise a identidade institucional e as preferências iniciais definidas no onboarding." badge="Administração" />
    <ChurchSettingsForm key={context.access.id} accessId={context.access.id}
      institution={institution && {
        name: institution.name, legal_name: institution.legal_name, document: institution.document, email: institution.email,
        phone: institution.phone, whatsapp: institution.whatsapp, senior_pastor_name: institution.senior_pastor_name,
        senior_pastor_spouse_name: institution.senior_pastor_spouse_name,
      }}
      preferences={preferences && {
        display_church_name: preferences.display_church_name ?? institution?.name ?? context.church.name,
        member_code_prefix: preferences.member_code_prefix ?? "MEM",
        member_code_padding: preferences.member_code_padding,
      }}
      canUpdateInstitution={hasPermission(context.permissions, PERMISSIONS.churchUpdate)}
      canUpdatePreferences={canUpdatePreferences} />
    {logoAvailable && <ChurchCredentialLogoForm logoDataUri={logoDataUri} canUpdate={canUpdatePreferences} />}
  </>;
}
