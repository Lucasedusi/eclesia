"use server";

import { memberCatalogQueries, memberCatalogScope } from "../services/member-form-options.service";
import { getAuthorizedMemberList } from "../services/authorized-member-list.service";
import { memberListActionSchema, memberListRequestSchema } from "../validations/member-list.schemas";
import { normalizeMemberSearch } from "../utils/member-list-search";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import {
  getMemberCoreDetails,
  getMemberDocuments,
  getMemberEvents,
  getMemberFinance,
  getMemberHistory,
} from "../services/member.service";
import type {
  MemberActionResponse,
  MemberLifecycleInput,
  MemberListParams,
} from "../types/member.types";

function friendlyError(message: string) {
  if (message.includes("MEMBER_PERMISSION_DENIED")) return "Seu acesso não permite realizar esta operação.";
  if (message.includes("MEMBER_REASON_REQUIRED")) return "Informe o motivo desta movimentação.";
  if (message.includes("MEMBER_DESTINATION_REQUIRED")) return "Informe a igreja de destino.";
  if (message.includes("MEMBER_CONGREGATION_INVALID")) return "Selecione uma Congregação válida dentro do seu escopo.";
  if (message.includes("MEMBER_EVENT_DATE_INVALID")) return "Informe uma data válida que não esteja no futuro.";
  if (message.includes("MEMBER_EXPECTED_END_DATE_INVALID")) return "A previsão de encerramento deve ser igual ou posterior ao início da disciplina.";
  if (message.includes("MEMBER_DISCIPLINE_END_DATE_INVALID")) return "A data de encerramento não pode ser anterior ao início da disciplina.";
  if (message.includes("MEMBER_STATUS_TRANSITION_INVALID")) return "Esta movimentação não é permitida para a situação atual do membro.";
  if (message.includes("MEMBER_STATUS_FINAL")) return "Membros transferidos ou falecidos não aceitam novas movimentações de situação.";
  if (message.includes("MEMBER_NOT_FOUND")) return "Membro não encontrado ou fora do seu escopo.";
  return "Não foi possível concluir a operação agora.";
}

export async function listMembersAction(params: MemberListParams, request: { accessId: string; scopeKey: string; recount: boolean }) {
  const filters = memberListActionSchema.parse(params);
  return getAuthorizedMemberList({ ...filters, search: normalizeMemberSearch(filters.search) }, memberListRequestSchema.parse(request));
}

export async function getMemberRoleOptionsAction() {
  const context = await requireAccessContext(PERMISSIONS.memberRolesManage);
  if (!hasPermission(context.permissions, PERMISSIONS.membersViewBasic)) return null;
  const { roles } = await memberCatalogQueries(memberCatalogScope(context));
  const { data, error } = await roles;
  if (error) return null;
  return { roles: data.map(role => ({ value: role.id, label: role.name })) };
}

export async function getMemberDetailsAction(memberId: string) {
  const data = await getMemberCoreDetails(memberId);
  return data ? { success: true as const, data } : { success: false as const, message: "Membro não encontrado." };
}

export async function getMemberHistoryAction(memberId: string, page = 1) {
  const context = await requireAccessContext(PERMISSIONS.memberHistoryView);
  try {
    return { success: true as const, data: await getMemberHistory(context, memberId, page) };
  } catch {
    return { success: false as const, message: "Não foi possível carregar o histórico." };
  }
}

export async function getMemberFinanceAction(memberId: string, page = 1, filters: unknown = {}, incomeOnly = false) {
  const context = await requireAccessContext(PERMISSIONS.financeView);
  try {
    if (typeof incomeOnly !== "boolean") return { success: false as const, message: "Filtro de lançamentos inválido." };
    return { success: true as const, data: await getMemberFinance(context, memberId, page, filters, incomeOnly) };
  } catch (error) {
    return { success: false as const, message: error instanceof Error && error.message === "TOO_LARGE" ? "Selecione um período menor ou uma categoria para consultar até 10.000 lançamentos." : "Não foi possível carregar os lançamentos financeiros. Revise os filtros e tente novamente." };
  }
}

export async function getMemberEventsAction(memberId: string, page = 1) {
  const context = await requireAccessContext(PERMISSIONS.membersViewBasic);
  try {
    return { success: true as const, data: await getMemberEvents(context, memberId, page) };
  } catch {
    return { success: false as const, message: "Não foi possível carregar os eventos." };
  }
}

export async function getMemberDocumentsAction(memberId: string) {
  const context = await requireAccessContext(PERMISSIONS.membersViewFull);
  try {
    return { success: true as const, data: await getMemberDocuments(context, memberId) };
  } catch {
    return { success: false as const, message: "Não foi possível carregar os documentos." };
  }
}

export async function changeMemberLifecycleAction(input: MemberLifecycleInput): Promise<MemberActionResponse> {
  const context = await requireAccessContext(PERMISSIONS.membersViewBasic);
  const allowed =
    (["MOVE_CONGREGATION", "TRANSFER"] as string[]).includes(input.action)
      ? hasPermission(context.permissions, PERMISSIONS.membersTransfer)
      : input.action === "ARCHIVE"
        ? hasPermission(context.permissions, PERMISSIONS.membersArchive)
        : input.action === "RESTORE"
          ? hasPermission(context.permissions, PERMISSIONS.membersRestore)
          : hasPermission(context.permissions, PERMISSIONS.membersChangeStatus);
  if (!allowed) return { success: false, message: "Seu acesso não permite esta movimentação." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("change_member_lifecycle_v2", {
    p_member_id: input.memberId,
    p_action: input.action,
    p_event_date: input.eventDate || new Date().toISOString().slice(0, 10),
    p_reason: input.reason.trim() || null,
    p_target_congregation_id: input.targetCongregationId || null,
    p_destination_church: input.destinationChurch?.trim() || null,
    p_end_roles: input.endRoles ?? true,
    p_sensitive: ["DISCIPLINE", "END_DISCIPLINE"].includes(input.action),
    p_expected_end_date: input.expectedEndDate || null,
    p_reactivate_role: input.reactivateRole ?? true,
  });
  if (error) return { success: false, message: friendlyError(error.message) };
  revalidatePath("/membros");
  const lifecycleResult = data as { role_reactivated?: boolean; role_ended?: boolean } | null;
  if (input.action === "END_DISCIPLINE") {
    return {
      success: true,
      message: lifecycleResult?.role_reactivated
        ? "Disciplina encerrada e Cargo suspenso reativado."
        : lifecycleResult?.role_ended
          ? "Disciplina encerrada e Cargo suspenso encerrado."
          : "Disciplina encerrada e membro reativado.",
    };
  }
  return { success: true, message: "Movimentação registrada no histórico do membro." };
}

export async function addMemberHistoryNoteAction(input: {
  memberId: string;
  title: string;
  description: string;
  eventDate: string;
  sensitive: boolean;
}): Promise<MemberActionResponse> {
  const context = await requireAccessContext(PERMISSIONS.memberHistoryCreate);
  if (!input.title.trim() || !input.eventDate) return { success: false, message: "Informe o título e a data do evento." };
  if (input.sensitive && !hasPermission(context.permissions, PERMISSIONS.memberHistoryViewSensitive)) {
    return { success: false, message: "Seu acesso não permite criar eventos sensíveis." };
  }
  const supabase = await createClient();
  const { data: member } = await supabase.from("members").select("congregation_id").eq("id", input.memberId).eq("church_id", context.church.id).maybeSingle();
  if (!member) return { success: false, message: "Membro não encontrado." };
  const { error } = await supabase.from("member_history").insert({
    church_id: context.church.id,
    member_id: input.memberId,
    congregation_id: member.congregation_id,
    history_type: "GENERAL_NOTE",
    title: input.title.trim(),
    description: input.description.trim() || null,
    event_date: input.eventDate,
    is_sensitive: input.sensitive,
    created_by: context.profile.id,
  });
  if (error) return { success: false, message: "Não foi possível registrar o evento." };
  return { success: true, message: "Evento adicionado ao histórico." };
}

export async function manageMemberRoleAction(input: {
  memberId: string;
  operation: "SET";
  roleId?: string;
  startDate?: string;
  notes?: string;
}): Promise<MemberActionResponse> {
  await requireAccessContext(PERMISSIONS.memberRolesManage);
  const supabase = await createClient();
  const { error } = await supabase.rpc("manage_member_role", {
    p_member_id: input.memberId,
    p_operation: input.operation,
    p_role_id: input.roleId || null,
    p_link_id: null,
    p_start_date: input.startDate || null,
    p_end_date: null,
    p_notes: input.notes?.trim() || null,
    p_is_primary: true,
  });
  if (error) return { success: false, message: friendlyError(error.message) };
  revalidatePath("/membros");
  return { success: true, message: "Cargo do membro atualizado." };
}
