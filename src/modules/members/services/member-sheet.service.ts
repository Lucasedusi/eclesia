import "server-only";

import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { measureServerOperation } from "@/lib/performance/server-performance";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { formatBrazilPhone, formatBrazilZipCode, formatCpf } from "@/utils/input-masks";
import { MemberSheetError, type MemberSheetDocument, type MemberSheetOptions } from "../types/member-sheet.types";
import type { MemberStatus, PaginatedTab } from "../types/member.types";
import { formatDateOnly, formatGender, formatMaritalStatus, formatMemberHistoryValue, memberStatusLabels, receivedByLabels } from "../utils/member-formatters";
import { createMemberSheetReaders } from "./member.service";
import { loadMemberExportChurch, SHEET_ROUTE } from "./member-export-church.service";

// Explicit projection: internal notes, document metadata and finance are never loaded.
const MEMBER_SELECT = [
  "id", "congregation_id", "full_name", "member_code", "gender", "member_status",
  "nationality", "natural_city", "natural_state", "profession", "education_level",
  "birth_date", "marital_status", "whatsapp", "email", "address", "number", "complement", "district", "city", "state", "zip_code",
  "father_name", "mother_name", "spouse_name", "conversion_date", "baptism_date", "baptism_church",
  "has_holy_spirit_baptism", "holy_spirit_baptism_date", "received_by", "received_date", "congregations!inner(name)",
].join(", ");

type Row = Record<string, unknown>;
const value = (row: Row, key: string) => typeof row[key] === "string" ? row[key] as string : "";
function first(value: unknown): Row {
  const row = Array.isArray(value) ? value[0] : value;
  return row && typeof row === "object" ? row as Row : {};
}
const text = (value: string | null | undefined) => value?.trim() || "Não informado";
const date = (value: string) => text(formatDateOnly(value));
const eventDate = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

export async function generateMemberSheetDownload(context: AuthContext, memberId: string, options: MemberSheetOptions) {
  const [document, { createMemberSheetPdf }] = await Promise.all([
    loadMemberSheetDocument(context, memberId, options),
    import("./member-sheet-pdf.service"),
  ]);
  const body = await measureServerOperation("members.sheet.render.pdf", () => createMemberSheetPdf(document, context.church.id), {
    route: SHEET_ROUTE, rows: 1 + (document.history?.length ?? 0) + (document.events?.length ?? 0),
  });
  async function audit() {
    const supabase = await createClient();
    const { error } = await supabase.rpc("log_audit", {
      p_church_id: context.church.id,
      p_module: "members",
      p_action: "EXPORT_MEMBER_SHEET",
      p_entity_type: "member",
      p_entity_id: memberId,
      p_description: "Emissão de ficha do membro em PDF.",
      p_metadata: {
        format: "pdf",
        include_history: options.includeHistory,
        include_events: options.includeEvents,
        history_count: document.history?.length ?? 0,
        events_count: document.events?.length ?? 0,
      },
      p_severity: "INFO",
    });
    if (error) throw error;
  }
  try {
    await measureServerOperation("members.sheet.audit", audit, { route: SHEET_ROUTE, supabaseCalls: 1 });
  } catch {
    throw new MemberSheetError("MEMBER_SHEET_AUDIT_FAILED");
  }
  return { body, fileName: document.fileName };
}

function assertPermissions(context: AuthContext, options: MemberSheetOptions) {
  const required: string[] = [PERMISSIONS.membersViewBasic, PERMISSIONS.membersViewFull, PERMISSIONS.membersExport];
  if (options.includeHistory) required.push(PERMISSIONS.memberHistoryView);
  if (options.includeEvents) required.push(PERMISSIONS.eventsView, PERMISSIONS.eventRegistrationsView);
  if (required.some((permission) => !hasPermission(context.permissions, permission))) {
    throw new MemberSheetError("MEMBER_SHEET_PERMISSION_DENIED");
  }
}

async function allPages<T extends { id: string }>(load: (page: number) => Promise<PaginatedTab<T>>): Promise<T[]> {
  const firstPage = await load(1);
  // Never silently truncate an export when the history grows beyond a safe request size.
  if (firstPage.total > 10_000) throw new MemberSheetError("MEMBER_SHEET_TOO_LARGE");
  const items = [...firstPage.items];
  for (let page = 2; page <= firstPage.pageCount; page += 1) {
    const next = await load(page);
    if (!next.items.length || next.total !== firstPage.total) throw new MemberSheetError("MEMBER_SHEET_LOAD_FAILED");
    items.push(...next.items);
  }
  if (items.length !== firstPage.total || new Set(items.map((item) => item.id)).size !== items.length) {
    throw new MemberSheetError("MEMBER_SHEET_LOAD_FAILED");
  }
  return items;
}

export async function loadMemberSheetDocument(
  context: AuthContext,
  memberId: string,
  options: MemberSheetOptions,
): Promise<MemberSheetDocument> {
  assertPermissions(context, options);
  try {
    const supabase = await createClient();
    const member = await measureServerOperation("members.sheet.member", async () => {
      const { scope, congregationId } = context.access;
      if (scope === "CONGREGATION" && !congregationId) throw new MemberSheetError("MEMBER_SHEET_NOT_FOUND");
      const unit = scope === "CONGREGATION" ? congregationId : null;
      let query = supabase.from("members").select(MEMBER_SELECT)
        .eq("id", memberId).eq("church_id", context.church.id).is("deleted_at", null);
      if (unit) query = query.eq("congregation_id", unit);
      const checkScope = (id: string | null) => supabase.rpc("can_access_member", {
        p_church_id: context.church.id, p_member_id: memberId, p_congregation_id: id,
      });
      // A null congregation requires church-wide access. For local access, bind
      // both reads to the authenticated congregation and check the returned row.
      const [result, checked] = await Promise.all([
        query.maybeSingle(),
        scope === "CHURCH" || scope === "CONGREGATION" ? checkScope(unit) : null,
      ]);
      if (result.error) throw new MemberSheetError("MEMBER_SHEET_LOAD_FAILED");
      if (!result.data) throw new MemberSheetError("MEMBER_SHEET_NOT_FOUND");
      const row = result.data as unknown as Row;
      if (unit && row.congregation_id !== unit) throw new MemberSheetError("MEMBER_SHEET_NOT_FOUND");
      const access = checked ?? await checkScope(value(row, "congregation_id"));
      if (access.error) throw new MemberSheetError("MEMBER_SHEET_LOAD_FAILED");
      if (access.data !== true) throw new MemberSheetError("MEMBER_SHEET_NOT_FOUND");
      return row;
    }, { route: SHEET_ROUTE, supabaseCalls: 2 });

    const canIdentity = hasPermission(context.permissions, PERMISSIONS.membersViewSensitiveIdentity);
    const canRoles = hasPermission(context.permissions, PERMISSIONS.memberRolesView);
    const readers = createMemberSheetReaders(supabase, context, memberId, value(member, "gender"));
    const sectionMeta = { route: SHEET_ROUTE, supabaseCalls: null };
    const [church, identityResult, rolesResult, history, events] = await Promise.all([
      loadMemberExportChurch(supabase, context, "sheet"),
      canIdentity ? supabase.from("member_sensitive_identity").select("cpf, rg, issuing_agency")
        .eq("church_id", context.church.id).eq("member_id", memberId).is("deleted_at", null).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      canRoles ? supabase.from("member_roles").select("status, title_variant, role:roles!member_roles_role_id_fkey(name, female_name)")
        .eq("church_id", context.church.id).eq("member_id", memberId).eq("status", "ACTIVE").is("deleted_at", null)
        .order("start_date", { ascending: false }).order("id", { ascending: false }).limit(1)
        : Promise.resolve({ data: [], error: null }),
      options.includeHistory ? measureServerOperation("members.sheet.history", () => allPages(readers.history), sectionMeta) : null,
      options.includeEvents ? measureServerOperation("members.sheet.events", () => allPages(readers.events), sectionMeta) : null,
    ]);
    if (identityResult.error || rolesResult.error) {
      throw new MemberSheetError("MEMBER_SHEET_LOAD_FAILED");
    }
    const identity = first(identityResult.data);
    const roleLink = first(rolesResult.data);
    const role = first(roleLink.role);
    const femaleTitle = roleLink.title_variant === "FEMALE" || (roleLink.title_variant === "AUTO" && member.gender === "FEMALE");
    const memberCode = value(member, "member_code") || null;
    const field = (label: string, content: string) => ({ label, value: text(content) });
    return {
      issuedAt: new Date().toISOString(),
      fileName: `ficha-membro-${(memberCode || memberId).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || memberId}.pdf`,
      church,
      member: {
        fullName: value(member, "full_name"), memberCode,
        role: (femaleTitle ? value(role, "female_name") : "") || value(role, "name") || null,
        congregationName: value(first(member.congregations), "name") || "Não informada",
      },
      groups: [
        { title: "Identificação e vínculo", fields: [
          field("Situação", memberStatusLabels[value(member, "member_status") as MemberStatus]),
          field("Nascimento", date(value(member, "birth_date"))),
          field("Sexo", formatGender(value(member, "gender"))),
          field("Estado civil", formatMaritalStatus(value(member, "marital_status"), value(member, "gender"))),
          field("CPF", canIdentity ? formatCpf(value(identity, "cpf")) : "Informação restrita"),
          field("RG / órgão", canIdentity ? [value(identity, "rg"), value(identity, "issuing_agency")].filter(Boolean).join(" / ") : "Informação restrita"),
          field("Nacionalidade", value(member, "nationality")),
          field("Naturalidade / UF", [value(member, "natural_city"), value(member, "natural_state")].map((part) => part.trim()).filter(Boolean).join(" / ")),
          field("Profissão", value(member, "profession")),
          field("Escolaridade", value(member, "education_level")),
        ] },
        { title: "Contato e família", fields: [
          field("WhatsApp", formatBrazilPhone(value(member, "whatsapp"))), field("E-mail", value(member, "email")),
          field("Pai", value(member, "father_name")), field("Mãe", value(member, "mother_name")), field("Cônjuge", value(member, "spouse_name")),
        ] },
        { title: "Endereço", fields: [
          field("Logradouro e número", [value(member, "address"), value(member, "number")].map((part) => part.trim()).filter(Boolean).join(", ")),
          ...(value(member, "complement").trim() ? [field("Complemento", value(member, "complement"))] : []),
          field("Bairro", value(member, "district")), field("Cidade", value(member, "city")),
          field("Estado", value(member, "state")), field("CEP", formatBrazilZipCode(value(member, "zip_code"))),
        ] },
        { title: "Histórico de fé", fields: [
          field("Conversão", date(value(member, "conversion_date"))), field("Batismo nas águas", date(value(member, "baptism_date"))),
          field("Igreja do batismo", value(member, "baptism_church")),
          field("Batismo com Espírito Santo", member.has_holy_spirit_baptism ? value(member, "holy_spirit_baptism_date") ? date(value(member, "holy_spirit_baptism_date")) : "Sim · Data não informada" : "Não informado"),
          field("Recebido por", receivedByLabels[value(member, "received_by")]), field("Data de recebimento", date(value(member, "received_date"))),
        ] },
      ],
      history: history?.filter((item) => !item.sensitive).map((item) => ({
        date: date(item.eventDate), title: item.title,
        change: [formatMemberHistoryValue(item.oldValue), formatMemberHistoryValue(item.newValue)].filter(Boolean).join(" → ") || null,
        description: item.description,
      })) ?? null,
      events: events?.map((item) => ({ name: item.name, location: item.location,
        date: eventDate.format(new Date(item.startsAt)),
      })) ?? null,
    };
  } catch (error) {
    if (error instanceof MemberSheetError) throw error;
    throw new MemberSheetError("MEMBER_SHEET_LOAD_FAILED");
  }
}
