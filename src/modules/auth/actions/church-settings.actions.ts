"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { cacheTags } from "@/lib/cache-tags";
import { institutionFields, preferenceFields } from "../constants/church-settings";
import { requireAccessContext } from "../services/access-context.service";
import { PERMISSIONS, hasPermission } from "../constants/permissions";
import type { ActionState } from "../types/auth.types";

const changesSchema = z.strictObject({
  name: z.string().trim().min(3, "Informe o nome da igreja."),
  legal_name: z.string().trim().max(180),
  document: z.string().trim().max(24),
  email: z.string().trim().refine(value => !value || z.email().safeParse(value).success, "Informe um e-mail válido."),
  phone: z.string().trim().max(24),
  whatsapp: z.string().trim().max(24),
  senior_pastor_name: z.string().trim().max(180),
  senior_pastor_spouse_name: z.string().trim().max(180),
  display_church_name: z.string().trim().min(2, "Informe o nome de exibição."),
  member_code_prefix: z.string().trim().regex(/^[A-Za-z0-9]{1,8}$/, "Use de 1 a 8 letras ou números."),
  member_code_padding: z.string().regex(/^(?:[1-9]|10)$/, "Informe de 1 a 10 dígitos.").transform(Number),
}).partial();

export async function updateChurchSettingsAction(expectedAccessId: string, formData: FormData): Promise<ActionState> {
  const context = await requireAccessContext(PERMISSIONS.settingsView);
  if (context.access.id !== expectedAccessId) {
    return { status: "error", message: "Seu vínculo mudou. Recarregue a página antes de salvar." };
  }
  const parsed = changesSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Revise os campos destacados.", fieldErrors: parsed.error.flatten().fieldErrors };
  const fields = Object.keys(parsed.data);
  if (!fields.length) return { status: "error", message: "Altere um campo para salvar." };
  const editsInstitution = fields.some(field => Object.hasOwn(institutionFields, field));
  const editsPreferences = fields.some(field => Object.hasOwn(preferenceFields, field));
  if ((editsInstitution && !hasPermission(context.permissions, PERMISSIONS.churchUpdate)) ||
      (editsPreferences && !hasPermission(context.permissions, PERMISSIONS.settingsUpdate))) {
    return { status: "error", message: "Seu vínculo não permite salvar estes campos." };
  }

  const supabase: SupabaseClient<Database> = await createClient();
  const { data, error } = await supabase.rpc("update_church_settings", {
    p_church_id: context.church.id, p_access_id: context.access.id, p_changes: parsed.data,
  });
  if (error || data !== true) return { status: "error", message: "Não foi possível salvar as alterações. Tente novamente." };
  if (editsPreferences) updateTag(cacheTags.appSettings(context.church.id));
  if (editsInstitution) updateTag(cacheTags.church(context.church.id));
  revalidatePath("/", "layout");
  return { status: "success", message: "Configurações atualizadas com sucesso." };
}
