import "server-only";
import { canViewBirthdays } from "../utils/birthday-access";
import { canExportMembers, canExportRoleSummary } from "../utils/member-report-access";
import { normalizeMemberSearch } from "../utils/member-list-search";

import { measureServerOperation } from "@/lib/performance/server-performance";
import type { Tables } from "@/lib/supabase/database.types";
import { memberSearchQuery } from "./member-search-query";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { loadMemberExportChurch, REPORT_ROUTE } from "./member-export-church.service";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { formatBrazilPhone, formatBrazilZipCode, formatCpf } from "@/utils/input-masks";
import { birthdayCalendar, type BirthdayReportOptions } from "../validations/member-birthdays";
import { memberReportFiltersSchema, type MemberReportRequest, type MemberRoleReportOptions } from "../validations/member-report.schemas";
import { birthdayMember, birthdayQuery, crossesNewYear } from "./member-birthdays.service";
import { MEMBER_REPORT_FIELDS, MEMBER_ROLE_REPORT_COLUMNS, canUseMemberReportField, getMemberReportColumns, type MemberReportFieldKey } from "../constants/member-report-fields";
import { MemberReportError, type MemberReportDocument, type MemberReportOptions, type MemberRoleReportDocument, type PrintableMemberReport } from "../types/member-report.types";
import { formatDateOnly, formatGender, formatMaritalStatus, memberStatusLabels, memberTypeLabels, receivedByLabels } from "../utils/member-formatters";
import { createMemberReportPdf } from "./member-report-pdf.service";

const MEMBER_BATCH_SIZE = 1000, BIRTHDAY_BATCH_SIZE = 500, LIMIT = 10_000;
const ID_BATCH_SIZE = 100;
type Row = Record<string, unknown>;
type ReportRole = Pick<Tables<"roles">, "id" | "church_id" | "deleted_at">
  & Partial<Pick<Tables<"roles">, "name" | "female_name">>;
const value = (row: Row, key: string) => typeof row[key] === "string" ? row[key].trim() : "";
const first = (input: unknown): Row => (Array.isArray(input) ? input[0] : input) as Row ?? {};
const addressKeys = ["address", "number", "complement", "district", "city", "state", "zip_code", "country"];
const computed = new Set(["congregation", "region", "role", "role_start_date", "cpf", "rg", "issuing_agency", "full_address", "natural_origin"]);

// The partial unique index allows one non-deleted active link per church and member.
function activeRoleLink(row: Row, churchId: string) {
  const link = first(row.active_roles);
  return link.church_id === churchId && link.status === "ACTIVE" && link.deleted_at === null ? link : {};
}

function roleTitle(row: Row, link: Row, role: ReportRole | undefined) {
  const female = link.title_variant === "FEMALE" || (link.title_variant === "AUTO" && row.gender === "FEMALE");
  return (female && role?.female_name?.trim()) || role?.name?.trim() || "";
}

function summarizeRoles(rows: Row[], roles: Map<string, ReportRole> | null, churchId: string, roleId: string) {
  type Counts = Map<string, number>;
  type Section = MemberRoleReportDocument["sections"][number];
  const groups = new Map<string, { title: string; counts: Counts }>();
  const overall: Counts = new Map();
  let memberCount = 0;
  for (const row of rows) {
    const congregation = first(row.congregations);
    const id = value(congregation, "id");
    if (!id || congregation.church_id !== churchId || congregation.deleted_at !== null) continue;
    const link = activeRoleLink(row, churchId);
    const role = roles?.get(value(link, "role_id"));
    if (roleId && role?.id !== roleId) continue;
    const title = roleTitle(row, link, role);
    const group = groups.get(id) ?? { title: value(congregation, "name"), counts: new Map<string, number>() };
    groups.set(id, group);
    group.counts.set(title, (group.counts.get(title) ?? 0) + 1);
    overall.set(title, (overall.get(title) ?? 0) + 1);
    memberCount++;
  }

  const collator = new Intl.Collator("pt-BR", { numeric: true });
  function section(title: string, counts: Counts): Section {
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    const entries = [...counts].sort(([a], [b]) => Number(!a) - Number(!b) || collator.compare(a, b));
    const rows: Section["rows"] = entries.map(([role, quantity], index) => ({
      order: index + 1, role: role || "Sem cargo", quantity, percentage: quantity / total,
    }));
    rows.push({ order: null, role: "Total", quantity: total, percentage: 1 });
    return { title, rows };
  }
  const sections = [...groups.values()].sort((a, b) => collator.compare(a.title, b.title))
    .map(group => section(group.title, group.counts));
  if (sections.length > 1) sections.push(section("Consolidado geral", overall));
  return { sections, memberCount };
}

async function readReportBatches<T>(
  items: T[], start: number, concurrency: 1 | 2, read: (batch: T[]) => Promise<void>,
) {
  for (let i = start; i < items.length; i += ID_BATCH_SIZE * concurrency) {
    const tasks = [read(items.slice(i, i + ID_BATCH_SIZE))];
    if (concurrency === 2 && i + ID_BATCH_SIZE < items.length) {
      tasks.push(read(items.slice(i + ID_BATCH_SIZE, i + ID_BATCH_SIZE * 2)));
    }
    await Promise.all(tasks);
  }
}

async function loadReportRoles(
  client: Awaited<ReturnType<typeof createClient>>, churchId: string, rows: Row[], withTitles: boolean,
) {
  // Bound the PostgREST URL and resolve each distinct role only once per export, across all pages.
  const ids = [...new Set(rows.map((row) => value(activeRoleLink(row, churchId), "role_id")).filter(Boolean))];
  const roles = new Map<string, ReportRole>();
  const fields = withTitles ? "id,church_id,deleted_at,name,female_name" : "id,church_id,deleted_at";
  await readReportBatches(ids, 0, 2, async batch => {
    const data = await measureServerOperation("members.report.read-roles", async () => {
      const result = await client.from("roles").select<string, ReportRole>(fields)
        .eq("church_id", churchId).is("deleted_at", null).in("id", batch);
      if (result.error || !result.data) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
      return result.data;
    }, { route: REPORT_ROUTE, supabaseCalls: 1, rows: batch.length });
    for (const role of data) {
      if (role.church_id === churchId && role.deleted_at === null) roles.set(role.id, role);
    }
  });
  return roles;
}

async function attachReportDetails(
  client: Awaited<ReturnType<typeof createClient>>, churchId: string, rows: Row[],
  start: number, identityKeys: string[], roleFields: string[],
) {
  if (!identityKeys.length && !roleFields.length) return rows;
  // A batch with both fields already uses two parallel queries.
  const concurrency = identityKeys.length && roleFields.length ? 1 : 2;
  await readReportBatches(rows, start, concurrency, async batch => {
    const ids = batch.map((row) => value(row, "id"));
    const meta = { route: REPORT_ROUTE, supabaseCalls: 1, rows: ids.length };
    const [identities, links] = await Promise.all([
      identityKeys.length ? measureServerOperation("members.report.read-identities", async () => {
        const { data, error } = await client.from("member_sensitive_identity")
          .select<string, Row>(["member_id", "church_id", "deleted_at", ...identityKeys].join(","))
          .eq("church_id", churchId).is("deleted_at", null).in("member_id", ids);
        if (error || !data) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
        return new Map(data.map((identity) => [identity.member_id, identity]));
      }, meta) : null,
      roleFields.length ? measureServerOperation("members.report.read-role-links", async () => {
        const { data, error } = await client.from("member_roles")
          .select<string, Row>(["member_id", ...roleFields].join(","))
          .eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null).in("member_id", ids);
        if (error || !data) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
        return new Map(data.map((link) => [link.member_id, link]));
      }, meta) : null,
    ]);
    for (const row of batch) {
      const id = value(row, "id");
      if (identities) row.identity = identities.get(id);
      if (links) row.active_roles = links.get(id);
    }
  });
  return rows;
}

async function allRows<T extends Row>(
  kind: "members" | "birthdays",
  load: (start: number, end: number, needCount: boolean) => PromiseLike<{ data: T[] | null; count: number | null; error: unknown }>,
) {
  const rows: T[] = [], ids = new Set<string>();
  let total: number | undefined;
  do {
    // Recheck the previous boundary ID. Reserve one more slot for unexpected
    // growth on a full final page, keeping every range within PostgREST's cap.
    const overlap = kind === "members" && rows.length > 0 ? 1 : 0;
    const size = kind === "birthdays" ? BIRTHDAY_BATCH_SIZE : MEMBER_BATCH_SIZE - 2 * overlap;
    const checkTail = total !== undefined && total - rows.length === size;
    const result = await load(rows.length - overlap, rows.length + size - 1 + Number(checkTail), total === undefined);
    if (result.error || !Array.isArray(result.data)) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
    const count = result.count ?? total;
    if (count === undefined) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
    if (count > LIMIT) throw new MemberReportError("MEMBER_REPORT_TOO_LARGE");
    total ??= count;
    if (count !== total || result.data.length !== Math.min(size, total - rows.length) + overlap
      || (overlap && result.data[0].id !== rows.at(-1)?.id)) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
    for (let i = overlap; i < result.data.length; i++) {
      const row = result.data[i];
      const id = value(row, "id");
      if (!id || ids.has(id)) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
      ids.add(id); rows.push(row);
    }
    if (rows.length > total) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
  } while (rows.length < total);
  return rows;
}

type ListingOptions = MemberReportOptions | MemberRoleReportOptions;
export function loadMemberReportDocument(context: AuthContext, options: MemberReportOptions): Promise<MemberReportDocument>;
export function loadMemberReportDocument(context: AuthContext, options: ListingOptions): Promise<PrintableMemberReport>;
export async function loadMemberReportDocument(context: AuthContext, options: ListingOptions): Promise<PrintableMemberReport> {
  const permitted = (p: string) => hasPermission(context.permissions, p);
  const deny = () => { throw new MemberReportError("MEMBER_REPORT_PERMISSION_DENIED"); };
  const summary = options.kind === "roles";
  if (!(summary ? canExportRoleSummary(context) : canExportMembers(context))) deny();
  const { scope, regionId, congregationId, ministryId } = context.access;
  const access = { viewRoles: permitted(PERMISSIONS.memberRolesView), viewSensitiveIdentity: permitted(PERMISSIONS.membersViewSensitiveIdentity) };
  const filters = summary ? memberReportFiltersSchema.parse(options.filters) : options.filters;
  if (filters.archived && !permitted(PERMISSIONS.membersRestore)) deny();
  if (filters.roleId && !access.viewRoles) deny();
  if (scope !== "CHURCH" && !(scope === "REGION" && regionId) && !(scope === "CONGREGATION" && congregationId) && !(scope === "MINISTRY" && ministryId && permitted(PERMISSIONS.ministriesView))) deny();
  const columns = summary ? [] : getMemberReportColumns(options, access);
  if (options.kind === "custom" && columns.some((field) => !canUseMemberReportField(field, access))) deny();
  const keys = new Set<MemberReportFieldKey>(summary ? ["congregation", "role"] : columns.map((f) => f.key));
  const search = normalizeMemberSearch(filters.search);
  const identityKeys = ["cpf", "rg", "issuing_agency"].filter((key) => keys.has(key as MemberReportFieldKey));
  const withTitles = access.viewRoles && keys.has("role");
  const withRoleDates = access.viewRoles && keys.has("role_start_date");
  const withRoles = withTitles || withRoleDates;
  const roleAlias = withRoles ? "active_roles" : "role_filter";
  const roleFields = withRoles ? ["role_id", "church_id", "status", "deleted_at"] : ["role_id"];
  if (withTitles) roleFields.push("title_variant");
  if (withRoleDates) roleFields.push("start_date");
  const fields = new Set(summary ? ["id"] : ["id", "member_code", "full_name"]);
  for (const key of keys) if (!computed.has(key)) fields.add(key);
  if (keys.has("full_address")) addressKeys.forEach((key) => fields.add(key));
  if (keys.has("natural_origin")) { fields.add("natural_city"); fields.add("natural_state"); }
  if (withTitles || keys.has("marital_status")) fields.add("gender");
  // A ministry member may be readable while their congregation is hidden by RLS.
  // Regional constraints and summaries require a visible, active congregation.
  const constrainRegion = scope === "REGION" || Boolean(filters.regionId);
  const withCongregation = constrainRegion || keys.has("congregation") || keys.has("region");
  if (constrainRegion && !permitted(PERMISSIONS.organizationView)) deny();
  // A role filter must use the same link for selection, counting and display.
  const parallelDetails = options.kind === "complete" && access.viewSensitiveIdentity && access.viewRoles && !filters.roleId;
  const baseProjection = [...fields,
    ...(withCongregation ? [`congregations${constrainRegion || summary ? "!inner" : ""}(${summary ? "id," : ""}church_id,name,deleted_at${keys.has("region") ? ",regions(name,church_id,deleted_at)" : ""})`] : []),
    ...(scope === "MINISTRY" ? ["ministry_scope:member_ministries!member_ministries_member_id_fkey!inner(member_id)"] : []),
  ];
  try {
    const client = await createClient(), churchId = context.church.id;
    const selection = allRows("members", (start, end, needCount) => {
      // Avoid evaluating optional joins for rows skipped by OFFSET. A role
      // filter still needs the same active link for selection and display.
      const includeDetails = start === 0 && !parallelDetails;
      const embedRoles = Boolean(filters.roleId) || (includeDetails && withRoles);
      const embedIdentity = includeDetails && identityKeys.length > 0;
      const projection = [...baseProjection,
        ...(embedRoles ? [`${roleAlias}:member_roles!member_roles_member_id_fkey${filters.roleId ? "!inner" : ""}(${roleFields.join(",")})`] : []),
        ...(embedIdentity ? [`identity:member_sensitive_identity!member_sensitive_identity_member_id_fkey(church_id,member_id,deleted_at,${identityKeys.join(",")})`] : []),
      ].join(",");
      let query = memberSearchQuery(client, churchId, search, access.viewSensitiveIdentity, projection, needCount ? { count: "exact" } : {});
      if (withCongregation) query = query.eq("congregations.church_id", churchId).is("congregations.deleted_at", null);
      query = filters.archived ? query.not("deleted_at", "is", null) : query.is("deleted_at", null);
      if (scope === "REGION") query = query.eq("congregations.region_id", regionId!);
      if (scope === "CONGREGATION") query = query.eq("congregation_id", congregationId!);
      if (scope === "MINISTRY") query = query.eq("ministry_scope.church_id", churchId).eq("ministry_scope.ministry_id", ministryId!).eq("ministry_scope.status", "ACTIVE").is("ministry_scope.deleted_at", null);
      if (filters.congregationId) query = query.eq("congregation_id", filters.congregationId);
      if (filters.regionId) query = query.eq("congregations.region_id", filters.regionId);
      if (filters.status) query = query.eq("member_status", filters.status);
      if (filters.memberType) query = query.eq("member_type", filters.memberType);
      if (filters.importBatchId) query = query.eq("source_import_batch_id", filters.importBatchId);
      if (embedRoles) {
        query = query.eq(`${roleAlias}.church_id`, churchId).eq(`${roleAlias}.status`, "ACTIVE").is(`${roleAlias}.deleted_at`, null);
        if (filters.roleId) query = query.eq(`${roleAlias}.role_id`, filters.roleId);
      }
      if (embedIdentity) query = query.eq("identity.church_id", churchId).is("identity.deleted_at", null);
      const sort = filters.sort;
      if (!summary) query = sort === "recent" || sort === "oldest" ? query.order("created_at", { ascending: sort === "oldest" }) : sort === "code" ? query.order("member_code") : query.order("full_name", { ascending: sort !== "name_desc" });
      return measureServerOperation("members.report.read-batch", async () => {
        const batch = await query.order("id").range(start, end).returns<Row[]>();
        if (batch.error) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
        return batch;
      }, { route: "/api/members/reports", supabaseCalls: 1 });
    });
    const readRows = selection.then((rows) => attachReportDetails(client, churchId, rows,
      parallelDetails ? 0 : MEMBER_BATCH_SIZE, identityKeys, withRoles && !filters.roleId ? roleFields : []));
    const [rows, church, roles] = await Promise.all([
      readRows,
      loadMemberExportChurch(client, context, options.format),
      withRoles ? readRows.then((rows) => loadReportRoles(client, churchId, rows, withTitles)) : null,
    ]);
    const scopeLabel = scope === "CHURCH" ? "" : "Visão restrita: somente membros autorizados para o seu acesso.";
    if (summary) {
      const labels = [filters.status ? `Situação: ${memberStatusLabels[filters.status]}` : "Todas as situações"];
      if (filters.regionId) labels.push("Regional selecionada");
      if (filters.roleId) labels.push("Cargo selecionado");
      return {
        kind: "roles", issuedAt: new Date().toISOString(), church, scopeLabel, filters: labels,
        columns: MEMBER_ROLE_REPORT_COLUMNS, ...summarizeRoles(rows, roles, churchId, filters.roleId),
      };
    }
    function identityOf(row: Row) {
      const identity = first(row.identity);
      return identity.church_id === churchId && identity.member_id === row.id && identity.deleted_at === null ? identity : {};
    }
    const reportRows = rows.map((row) => {
      const congregation = first(row.congregations), region = first(congregation.regions), identity = identityOf(row);
      const link = activeRoleLink(row, churchId);
      const role = roles?.get(value(link, "role_id"));
      function format(key: MemberReportFieldKey) {
        if (key === "congregation") return congregation.church_id === churchId && congregation.deleted_at === null ? value(congregation, "name") : "Informação indisponível";
        if (key === "region") return region.church_id === churchId && region.deleted_at === null ? value(region, "name") : "";
        if (key === "role") {
          if (!access.viewRoles) return "Informação restrita";
          return roleTitle(row, link, role);
        }
        if (key === "role_start_date") return role ? formatDateOnly(value(link, "start_date")) : "";
        if (key === "cpf") return formatCpf(value(identity, key));
        if (key === "rg" || key === "issuing_agency") return value(identity, key);
        if (key === "whatsapp") return formatBrazilPhone(value(row, key));
        if (key === "zip_code") return formatBrazilZipCode(value(row, key));
        if (key === "gender") return formatGender(value(row, key));
        if (key === "marital_status") return formatMaritalStatus(value(row, key), value(row, "gender"));
        if (key === "member_status") return memberStatusLabels[value(row, key) as keyof typeof memberStatusLabels] || "";
        if (key === "member_type") return memberTypeLabels[value(row, key) as keyof typeof memberTypeLabels] || "";
        if (key === "received_by") return receivedByLabels[value(row, key)] || value(row, key);
        if (key === "has_holy_spirit_baptism") return row[key] === true ? "Sim" : row[key] === false ? "Não" : "";
        if (key === "natural_origin") return [value(row, "natural_city"), value(row, "natural_state")].filter(Boolean).join(" / ");
        if (key === "full_address") return [[value(row, "address"), value(row, "number")].filter(Boolean).join(", "), value(row, "complement"), value(row, "district"), [value(row, "city"), value(row, "state")].filter(Boolean).join(" / "), formatBrazilZipCode(value(row, "zip_code")), value(row, "country")].filter(Boolean).join(" · ");
        return value(row, key);
      }
      const values: MemberReportDocument["rows"][number]["values"] = {};
      for (const column of columns) {
        const text = format(column.key);
        values[column.key] = column.format === "date" && column.key !== "role_start_date" ? formatDateOnly(text) : text;
      }
      return { id: value(row, "id"), values };
    });
    const labels = [filters.archived ? "Membros arquivados" : "Membros não arquivados"];
    if (search) labels.push("Busca aplicada");
    if (filters.regionId) labels.push("Regional selecionada");
    if (filters.congregationId) labels.push("Congregação selecionada");
    if (filters.roleId) labels.push("Cargo selecionado");
    if (filters.status) labels.push(`Situação: ${memberStatusLabels[filters.status]}`);
    if (filters.memberType) labels.push(`Tipo: ${memberTypeLabels[filters.memberType]}`);
    if (filters.importBatchId) labels.push("Lote de importação selecionado");
    return { kind: options.kind, issuedAt: new Date().toISOString(), rows: reportRows, columns, filters: labels,
      scopeLabel,
      church,
    };
  } catch (error) {
    if (error instanceof MemberReportError) throw error;
    throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
  }
}

async function birthdayDocument(context: AuthContext, options: BirthdayReportOptions): Promise<MemberReportDocument> {
  if (!canViewBirthdays(context) || ![PERMISSIONS.membersExport, PERMISSIONS.membersViewFull]
    .every((key) => hasPermission(context.permissions, key))) throw new MemberReportError("MEMBER_REPORT_PERMISSION_DENIED");
  const { filters } = options;
  const issuedAt = new Date();
  const calendar = birthdayCalendar(filters, issuedAt);
  const client = await createClient();
  const selection = allRows("birthdays", (start, end, needCount) =>
    measureServerOperation("members.birthdays.report.read-batch", async () => {
      const batch = await birthdayQuery(client, context, filters, calendar.ranges, "list", needCount).range(start, end);
      if (batch.error || !batch.data || (needCount && batch.count === null)) throw new MemberReportError("MEMBER_REPORT_LOAD_FAILED");
      return batch;
    }, { route: "/api/members/reports", supabaseCalls: 1 }));
  const [rows, church] = await Promise.all([selection, loadMemberExportChurch(client, context, "birthdays")]);
  // All batches are now available. Move December ahead of January without reordering ties.
  if (crossesNewYear(calendar.ranges)) {
    const december = rows.findIndex((row) => row.birth_date.slice(5, 7) === "12");
    if (december > 0) rows.push(...rows.splice(0, december));
  }
  const keys: MemberReportFieldKey[] = ["full_name", "congregation", "region"];
  if (hasPermission(context.permissions, PERMISSIONS.memberRolesView)) keys.push("role");
  keys.push("birth_date", "whatsapp");
  const labels = [calendar.label, "Membros e crianças ativos"];
  if (filters.search) labels.push("Busca aplicada");
  const congregation = rows[0]?.congregations;
  if (filters.regionId) labels.push(congregation?.regions?.name ? `Regional: ${congregation.regions.name}` : "Regional selecionada");
  if (filters.congregationId) labels.push(congregation?.name ? `Congregação: ${congregation.name}` : "Congregação selecionada");
  return {
    kind: "birthdays", issuedAt: issuedAt.toISOString(), church,
    scopeLabel: context.access.scope === "CHURCH" ? "" : "Visão restrita ao seu acesso.",
    filters: labels, columns: keys.map((key) => MEMBER_REPORT_FIELDS.find((field) => field.key === key)!),
    rows: rows.map((row) => {
      const member = birthdayMember(row);
      return { id: member.id, values: {
        full_name: member.name, congregation: member.congregation, region: member.region,
        role: member.role ?? "", birth_date: formatDateOnly(member.birthDate), whatsapp: member.whatsapp ?? "",
      } };
    }),
  };
}

export async function generateMemberReportDownload(context: AuthContext, options: MemberReportRequest) {
  const document = options.kind === "birthdays" ? await birthdayDocument(context, options) : await loadMemberReportDocument(context, options);
  const count = document.kind === "roles" ? document.memberCount : document.rows.length;
  const renderOperation = options.kind === "birthdays" ? "members.birthdays.report.render.pdf" : `members.report.render.${options.format}`;
  const body = await measureServerOperation(renderOperation, async () => {
    if (options.format === "pdf") return createMemberReportPdf(document, context.church.id);
    const { createMemberReportWorkbook } = await import("./member-report-workbook.service");
    return createMemberReportWorkbook(document);
  }, { route: REPORT_ROUTE, rows: count });
  async function audit() {
    const client = await createClient();
    const { error } = await client.rpc("log_audit", { p_church_id: context.church.id, p_module: "members", p_action: "EXPORT_MEMBER_REPORT", p_entity_type: "member", p_description: "Emissão de listagem de membros.",
      p_metadata: { kind: options.kind, format: options.format, count, scope: context.access.scope, fields: document.columns.map((c) => c.key), archived: "archived" in options.filters && options.filters.archived,
        filtered: Object.entries(options.filters).some(([key, val]) => key !== "sort" && Boolean(val)) }, p_severity: "INFO" });
    if (error) throw error;
  }
  try {
    if (options.kind === "birthdays") await audit();
    else await measureServerOperation("members.report.audit", audit, { route: REPORT_ROUTE, supabaseCalls: 1 });
  } catch { throw new MemberReportError("MEMBER_REPORT_AUDIT_FAILED"); }
  const names = { simplified: "simplificada", complete: "completa", custom: "personalizada" };
  const fileName = options.kind === "roles" ? `cargos-por-congregacao.${options.format}`
    : options.kind === "birthdays" ? "aniversariantes.pdf" : `lista-membros-${names[options.kind]}.${options.format}`;
  return { body, contentType: options.format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName };
}
