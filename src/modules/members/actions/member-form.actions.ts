"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { isValidCpf, normalizeBrazilPhone } from "@/utils/input-masks";
import { initialMemberFormData, memberFormSteps } from "../constants/member-form-options";
import type { MemberEditSubmission, MemberFormData, MemberFormErrors, MemberFormStepId } from "../types/member-form.types";
import { hasValidationErrors, validateAllMemberFormSteps } from "../utils/member-form-validation";
import { getMemberFormCatalog } from "../services/member-form-options.service";
import type { MemberFormCatalog } from "../types/member-form.types";

export type MemberFormActionResult = {
  success: boolean;
  message: string;
  uncertain?: boolean;
  memberId?: string;
  memberCode?: string | null;
  updatedAt?: string;
  fieldErrors?: MemberFormErrors;
};

function validate(data: MemberFormData): MemberFormErrors {
  return validateAllMemberFormSteps(
    memberFormSteps.map((step) => step.id) as MemberFormStepId[],
    data,
  );
}

function errorMessage(error: { message?: string; code?: string }) {
  const value = error.message ?? "";
  if (value.includes("MEMBER_INTENT_CHANGED")) return "O cadastro anterior foi confirmado com outros dados. Confira a lista antes de iniciar um novo cadastro.";
  if (value.includes("MEMBER_INTENT_UNAVAILABLE")) return "Não é possível consultar o cadastro anterior neste vínculo. Confira seu acesso antes de continuar.";
  if (value.includes("MEMBER_CONFLICT")) return "Este cadastro foi alterado por outra pessoa. Atualize a página antes de salvar novamente.";
  if (value.includes("MEMBER_CPF_INVALID") || value.includes("member_sensitive_identity_cpf_valid_chk")) return "O CPF informado é inválido.";
  if (value.includes("MEMBER_WHATSAPP_INVALID")) return "Informe o WhatsApp no formato (00) 00000-0000.";
  if (value.includes("MEMBER_CONGREGATION_INVALID")) return "A Congregação selecionada não pertence ao seu escopo de acesso.";
  if (value.includes("MEMBER_SENSITIVE_PERMISSION_DENIED")) return "Seu acesso não permite alterar CPF ou RG.";
  if (value.includes("MEMBER_PASTORAL_PERMISSION_DENIED")) return "Seu acesso não permite alterar observações pastorais.";
  if (value.includes("MEMBER_ROLE_PERMISSION_DENIED")) return "Seu acesso não permite alterar o Cargo.";
  if (error.code === "23505" && value.toLowerCase().includes("cpf")) return "Já existe um membro com este CPF.";
  if (error.code === "23505") return "Já existe um cadastro com um dos identificadores informados.";
  return "Não foi possível salvar o membro agora. Tente novamente.";
}

function securePayload(data: MemberEditSubmission, permissions: readonly string[], includeRole = true) {
  const payload: Record<string, string | boolean> = {};
  for (const key of Object.keys(initialMemberFormData) as (keyof MemberFormData)[]) {
    const value = data[key];
    if (value !== undefined) payload[key] = value;
  }
  payload.whatsapp = data.whatsapp ? normalizeBrazilPhone(data.whatsapp) : "";
  if (data.cpf !== undefined) payload.cpf = data.cpf.replace(/\D/g, "");
  if (!hasPermission(permissions, PERMISSIONS.membersManageSensitiveIdentity)) {
    delete payload.cpf;
    delete payload.rg;
    delete payload.issuing_agency;
  }
  if (!hasPermission(permissions, PERMISSIONS.membersEditPastoralNotes)) {
    delete payload.pastoral_notes;
  }
  if (!includeRole || !hasPermission(permissions, PERMISSIONS.memberRolesManage)) {
    delete payload.main_role_id;
    delete payload.role_start_date;
  }
  return payload;
}

const accessChanged = "Seu vínculo de acesso mudou. Reabra o cadastro para continuar.";

export async function getNewMemberCatalogAction(expectedAccessId: string): Promise<MemberFormCatalog> {
  const context = await requireAccessContext(PERMISSIONS.membersCreate);
  if (context.access.id !== expectedAccessId) {
    return { congregations: [], roles: [], loadErrorMessage: accessChanged };
  }
  return getMemberFormCatalog(context);
}

export async function checkMemberCpfAvailabilityAction(cpf: string, memberId: string | undefined, expectedAccessId: string) {
  const context = await requireAccessContext(PERMISSIONS.membersManageSensitiveIdentity);
  if (context.access.id !== expectedAccessId || !hasPermission(context.permissions, memberId ? PERMISSIONS.membersUpdate : PERMISSIONS.membersCreate)) {
    return { success: false as const, message: accessChanged };
  }
  const normalizedCpf = cpf.replace(/\D/g, "");
  if (!isValidCpf(normalizedCpf)) {
    return { success: false as const, message: "Informe um CPF válido." };
  }

  const supabase = await createClient();
  let query = supabase
    .from("member_sensitive_identity")
    .select("member_id")
    .eq("church_id", context.church.id)
    .eq("cpf", normalizedCpf)
    .is("deleted_at", null)
    .limit(1);
  if (memberId) query = query.neq("member_id", memberId);
  const { data, error } = await query;
  if (error) return { success: false as const, message: "Não foi possível verificar o CPF agora." };
  return { success: true as const, available: (data ?? []).length === 0 };
}

export async function checkMemberCreationAction(expectedAccessId: string, requestId: string) {
  const context = await requireAccessContext(PERMISSIONS.membersCreate);
  if (context.access.id !== expectedAccessId || !z.uuid().safeParse(requestId).success) return "unknown";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_member_creation", {
    p_church_id: context.church.id, p_access_id: context.access.id, p_request_id: requestId,
  });
  if (error || !Array.isArray(data)) return "unknown";
  return data[0]?.member_id ? "confirmed" : "missing";
}

export async function createMemberAction(
  data: MemberFormData, expectedAccessId: string, requestId: string,
): Promise<MemberFormActionResult> {
  const context = await requireAccessContext(PERMISSIONS.membersCreate);
  if (context.access.id !== expectedAccessId) return { success: false, message: accessChanged };
  if (!z.uuid().safeParse(requestId).success) return { success: false, message: "Identificação do cadastro inválida." };
  const fieldErrors = validate(data);
  if (hasValidationErrors(fieldErrors)) {
    return { success: false, message: "Revise os campos destacados antes de salvar.", fieldErrors };
  }

  const supabase = await createClient();
  const { data: result, error } = await supabase.rpc("save_member_creation", {
    p_church_id: context.church.id,
    p_access_id: context.access.id,
    p_request_id: requestId,
    p_payload: securePayload(data, context.permissions),
  });
  if (error && (error.code || error.message?.includes("MEMBER_"))) {
    return { success: false, message: errorMessage(error) };
  }
  const row = Array.isArray(result) ? result[0] : result;
  if (error || !row?.member_id) {
    return { success: false, message: "Não foi possível confirmar a gravação. Confira a lista antes de repetir.", uncertain: true };
  }
  // A navegação para a lista já consulta os membros e os totais atualizados.
  return {
    success: true,
    message: "Membro cadastrado com sucesso.",
    memberId: row?.member_id,
    memberCode: row?.member_code ?? null,
  };
}

export async function updateMemberAction(
  memberId: string,
  expectedUpdatedAt: string,
  data: MemberEditSubmission,
  expectedAccessId: string,
): Promise<MemberFormActionResult> {
  const context = await requireAccessContext(PERMISSIONS.membersUpdate);
  if (context.access.id !== expectedAccessId) return { success: false, message: accessChanged };
  const identity = [data.cpf, data.rg, data.issuing_agency];
  if (identity.some(value => value !== undefined) && !identity.every(value => typeof value === "string")) {
    return { success: false, message: "Revise os dados de identificação antes de salvar." };
  }
  const fieldErrors = validate({ cpf: "", rg: "", issuing_agency: "", pastoral_notes: "", ...data });
  if (hasValidationErrors(fieldErrors)) {
    return { success: false, message: "Revise os campos destacados antes de salvar.", fieldErrors };
  }

  const supabase = await createClient();
  const { data: updatedAt, error } = await supabase.rpc("update_member_form", {
    p_church_id: context.church.id,
    p_member_id: memberId,
    p_expected_updated_at: expectedUpdatedAt,
    p_payload: securePayload(data, context.permissions, false),
  });
  if (error) return { success: false, message: errorMessage(error) };

  return { success: true, message: "Cadastro atualizado com sucesso.", memberId, updatedAt };
}
