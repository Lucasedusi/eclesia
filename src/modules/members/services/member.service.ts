import "server-only";
import { formatMemberHistoryValue, translateMemberHistoryText } from "../utils/member-formatters";

import { z } from "zod";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { cacheLife, cacheTag } from "next/cache";
import { cacheTags } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";
import { loadMemberFinancialData } from "./member-financial-data.service";
import type { MemberFinancialPage } from "../types/member-finance.types";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { normalizeMemberSearch } from "../utils/member-list-search";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { formatBrazilPhone, formatCpf } from "@/utils/input-masks";
import type { MemberFormInitialData } from "../types/member-form.types";
import type {
  MemberCapabilities,
  MemberCoreDetails,
  MemberDocumentItem,
  MemberEventItem,
  MemberFilters,
  MemberHistoryItem,
  MemberListData,
  MemberListItem,
  MemberListParams,
  MemberListResult,
  MemberStats,
  PaginatedTab,
} from "../types/member.types";
import { toMemberEventItem } from "../utils/member-events";
import { memberSearchQuery } from "./member-search-query";

// Supabase returns relation shapes dynamically because this project does not yet
// use generated Database generics. The casts remain isolated in this service.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>;

const DEFAULT_PARAMS: MemberListParams = {
  page: 1,
  pageSize: 20,
  search: "",
  congregationId: "",
  regionId: "",
  roleId: "",
  status: "ACTIVE",
  memberType: "",
  importBatchId: "",
  archived: false,
  sort: "name_asc",
};

const MEMBER_EDIT_SELECT = [
  "id", "updated_at", "full_name", "gender", "birth_date", "marital_status",
  "nationality", "natural_city", "natural_state", "profession", "education_level",
  "whatsapp", "email", "zip_code", "address", "number", "complement", "district",
  "city", "state", "country", "father_name", "mother_name", "spouse_name",
  "congregation_id", "member_type", "conversion_date", "baptism_date",
  "baptism_church", "has_holy_spirit_baptism", "holy_spirit_baptism_date",
  "previous_church", "received_by", "received_date", "letter_origin_church", "notes",
].join(", ");

function first<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

export function getMemberCapabilities(context: AuthContext): MemberCapabilities {
  const can = (permission: string) => hasPermission(context.permissions, permission);
  return {
    create: can(PERMISSIONS.membersCreate),
    update: can(PERMISSIONS.membersUpdate),
    changeStatus: can(PERMISSIONS.membersChangeStatus),
    transfer: can(PERMISSIONS.membersTransfer),
    archive: can(PERMISSIONS.membersArchive),
    restore: can(PERMISSIONS.membersRestore),
    viewFull: can(PERMISSIONS.membersViewFull),
    viewSensitiveIdentity: can(PERMISSIONS.membersViewSensitiveIdentity),
    manageSensitiveIdentity: can(PERMISSIONS.membersManageSensitiveIdentity),
    viewPastoralNotes: can(PERMISSIONS.membersViewPastoralNotes),
    editPastoralNotes: can(PERMISSIONS.membersEditPastoralNotes),
    viewHistory: can(PERMISSIONS.memberHistoryView),
    createHistory: can(PERMISSIONS.memberHistoryCreate),
    viewSensitiveHistory: can(PERMISSIONS.memberHistoryViewSensitive),
    viewFinance: can(PERMISSIONS.financeView),
    viewEvents: can(PERMISSIONS.eventsView) && can(PERMISSIONS.eventRegistrationsView),
    viewDocuments: can(PERMISSIONS.membersViewFull),
    manageDocuments: can(PERMISSIONS.membersManageDocuments),
    viewSensitiveDocuments: can(PERMISSIONS.membersViewSensitiveDocuments),
    viewRoles: can(PERMISSIONS.memberRolesView),
    manageRoles: can(PERMISSIONS.memberRolesManage),
    import: can(PERMISSIONS.membersImport),
    issueCredential: can(PERMISSIONS.membersCredentialIssue),
    exportSheet: can(PERMISSIONS.membersExport) && can(PERMISSIONS.membersViewBasic) && can(PERMISSIONS.membersViewFull),
  };
}

export function normalizeMemberListParams(value: Partial<MemberListParams>): MemberListParams {
  const pageSize = [20, 50, 100].includes(Number(value.pageSize)) ? Number(value.pageSize) as 20 | 50 | 100 : 20;
  const sorts = ["name_asc", "name_desc", "recent", "oldest", "code"];
  return {
    ...DEFAULT_PARAMS,
    ...value,
    status: value.status ?? (value.archived ? "" : "ACTIVE"),
    page: Math.max(1, Number(value.page) || 1),
    pageSize,
    search: normalizeMemberSearch(String(value.search ?? "")),
    sort: sorts.includes(String(value.sort)) ? value.sort as MemberListParams["sort"] : "name_asc",
    archived: Boolean(value.archived),
  };
}

function memberListQuery(
  supabase: Awaited<ReturnType<typeof createClient>>,
  context: AuthContext,
  params: MemberListParams,
  countOnly: boolean,
) {
  const projections = countOnly
    ? ["id", "congregations!inner(id)"]
    : ["id", "member_code", "full_name", "gender", "member_status", "member_type", "congregation_id",
       "created_at", "updated_at", "deleted_at", "congregations!inner(id,name,region_id,regions(name))",
       "active_roles:member_roles!member_roles_member_id_fkey(status,deleted_at,title_variant,role:roles!member_roles_role_id_fkey(name,female_name))"];
  if (!countOnly && hasPermission(context.permissions, PERMISSIONS.membersViewFull)) projections.push("whatsapp");
  if (params.roleId) projections.push("role_filter:member_roles!member_roles_member_id_fkey!inner(role_id)");
  let query = memberSearchQuery(
    supabase, context.church.id, params.search,
    hasPermission(context.permissions, PERMISSIONS.membersViewSensitiveIdentity),
    projections.join(","), { count: countOnly ? "exact" : undefined, head: countOnly },
  );
  query = params.archived ? query.not("deleted_at", "is", null) : query.is("deleted_at", null);
  if (params.congregationId) query = query.eq("congregation_id", params.congregationId);
  if (params.regionId) query = query.eq("congregations.region_id", params.regionId);
  if (!countOnly) query = query.eq("active_roles.status", "ACTIVE").is("active_roles.deleted_at", null);
  if (params.roleId) {
    query = query
      .eq("role_filter.role_id", params.roleId)
      .eq("role_filter.status", "ACTIVE")
      .is("role_filter.deleted_at", null);
  }
  if (params.status) query = query.eq("member_status", params.status);
  if (params.memberType) query = query.eq("member_type", params.memberType);
  if (params.importBatchId) query = query.eq("source_import_batch_id", params.importBatchId);

  return query;
}

export async function countMembers(context: AuthContext, input: Partial<MemberListParams>): Promise<number | null> {
  const supabase = await createClient();
  const params = normalizeMemberListParams(input);
  const query = memberListQuery(supabase, context, params, true);
  const { count, error } = await measureServerOperation(
    "members.count",
    () => query,
    { supabaseCalls: 1, route: "/membros" },
  );
  return error ? null : count;
}

export async function listMembers(context: AuthContext, input: Partial<MemberListParams>): Promise<MemberListResult> {
  const params = normalizeMemberListParams(input);
  const supabase = await createClient();
  let query = memberListQuery(supabase, context, params, false);
  if (params.sort === "name_desc") query = query.order("full_name", { ascending: false }).order("id");
  else if (params.sort === "recent") query = query.order("created_at", { ascending: false }).order("id");
  else if (params.sort === "oldest") query = query.order("created_at", { ascending: true }).order("id");
  else if (params.sort === "code") query = query.order("member_code", { ascending: true, nullsFirst: false }).order("full_name").order("id");
  else query = query.order("full_name", { ascending: true }).order("id");

  const from = (params.page - 1) * params.pageSize;
  const { data, error } = await measureServerOperation(
    "members.list",
    () => query.range(from, from + params.pageSize),
    { supabaseCalls: 1, route: "/membros" },
  );
  if (error) throw new Error(`Não foi possível carregar os membros: ${error.message}`);
  const rows = (data ?? []) as unknown as AnyRow[];
  const capabilities = getMemberCapabilities(context);

  const items: MemberListItem[] = rows.slice(0, params.pageSize).map((row) => {
    const congregation = first<AnyRow>(row.congregations) ?? {};
    const region = first<AnyRow>(congregation.regions);
    const activeRoleLink = ((row.active_roles ?? []) as AnyRow[]).find(
      (link) => link.status === "ACTIVE" && !link.deleted_at,
    );
    const activeRole = first<AnyRow>(activeRoleLink?.role);
    const useFemaleTitle = activeRoleLink?.title_variant === "FEMALE"
      || (activeRoleLink?.title_variant === "AUTO" && row.gender === "FEMALE");
    const roleName = activeRole
      ? useFemaleTitle && activeRole.female_name
        ? activeRole.female_name
        : activeRole.name
      : null;
    return {
      id: row.id,
      memberCode: row.member_code,
      fullName: row.full_name,
      gender: row.gender,
      memberStatus: row.member_status,
      memberType: row.member_type,
      whatsapp: capabilities.viewFull ? row.whatsapp : null,
      congregationId: row.congregation_id,
      congregationName: congregation.name ?? "Congregação",
      regionName: region?.name ?? null,
      role: roleName,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      archived: Boolean(row.deleted_at),
    };
  });
  return { items, page: params.page, hasNextPage: rows.length > params.pageSize };
}

export function getMemberListData(context: AuthContext, params: Partial<MemberListParams>): MemberListData {
  return {
    rows: listMembers(context, params).catch(() => null),
    total: countMembers(context, params).catch(() => null),
  };
}

export async function getMemberStats(context: AuthContext): Promise<MemberStats | null> {
  const supabase = await createClient();
  const { data, error } = await measureServerOperation(
    "members.stats",
    () => supabase.rpc("get_member_stats", { p_church_id: context.church.id }),
    { supabaseCalls: 1, route: "/membros" },
  );
  if (error || !data) return null;
  const row = data as AnyRow;
  return {
    total: Number(row.total ?? 0) + Number(row.archived ?? 0), active: Number(row.active ?? 0), inactive: Number(row.inactive ?? 0),
    visitors: Number(row.visitors ?? 0), archived: Number(row.archived ?? 0),
  };
}

export async function getMemberFilters(context: AuthContext): Promise<MemberFilters> {
  return loadMemberFilters(context.church.id);
}

async function loadMemberFilters(churchId: string): Promise<MemberFilters> {
  "use cache: private";
  cacheLife("minutes");
  cacheTag(
    cacheTags.memberFilters(churchId),
    cacheTags.regions(churchId),
    cacheTags.congregations(churchId),
    cacheTags.roles(churchId),
  );
  const supabase = await createClient();
  const [congregations, regions, roles] = await measureServerOperation(
    "members.filters",
    () => Promise.all([
      supabase.from("congregations").select("id, name").eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null).order("name"),
      supabase.from("regions").select("id, name").eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null).order("name"),
      supabase.from("roles").select("id, name").eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null).order("display_order").order("name"),
    ]),
    { supabaseCalls: 3, route: "/membros" },
  );
  const map = (rows: { id: string; name: string }[] | null) => (rows ?? []).map((row) => ({ value: row.id, label: row.name }));
  return { congregations: map(congregations.data), regions: map(regions.data), roles: map(roles.data) };
}

export async function getMemberEditData(context: AuthContext, memberId: string): Promise<MemberFormInitialData | null> {
  const supabase = await createClient();
  const { data: row } = await supabase.from("members").select(MEMBER_EDIT_SELECT).eq("id", memberId).eq("church_id", context.church.id).is("deleted_at", null).maybeSingle();
  if (!row) return null;
  const capabilities = getMemberCapabilities(context);
  const [identity, pastoral, role] = await Promise.all([
    capabilities.manageSensitiveIdentity ? supabase.from("member_sensitive_identity").select("cpf, rg, issuing_agency").eq("member_id", memberId).is("deleted_at", null).maybeSingle() : Promise.resolve({ data: null }),
    capabilities.editPastoralNotes ? supabase.from("member_pastoral_notes").select("notes").eq("member_id", memberId).is("deleted_at", null).maybeSingle() : Promise.resolve({ data: null }),
    capabilities.manageRoles ? supabase.from("member_roles").select("role_id, start_date").eq("member_id", memberId).eq("status", "ACTIVE").is("deleted_at", null).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const value = row as AnyRow;
  const text = (key: string) => String(value[key] ?? "");
  return {
    id: value.id, updated_at: value.updated_at, full_name: text("full_name"),
    gender: text("gender"), birth_date: text("birth_date"), marital_status: text("marital_status"),
    nationality: text("nationality") || "Brasileira", natural_city: text("natural_city"), natural_state: text("natural_state"),
    cpf: formatCpf(String((identity.data as AnyRow | null)?.cpf ?? "")), rg: String((identity.data as AnyRow | null)?.rg ?? ""),
    issuing_agency: String((identity.data as AnyRow | null)?.issuing_agency ?? ""), profession: text("profession"), education_level: text("education_level"),
    whatsapp: formatBrazilPhone(text("whatsapp")), email: text("email"), zip_code: text("zip_code"),
    address: text("address"), number: text("number"), complement: text("complement"), district: text("district"), city: text("city"),
    state: text("state"), country: text("country") || "Brasil", father_name: text("father_name"), mother_name: text("mother_name"),
    spouse_name: text("spouse_name"), congregation_id: text("congregation_id"), member_type: text("member_type"),
    main_role_id: String((role.data as AnyRow | null)?.role_id ?? ""), role_start_date: String((role.data as AnyRow | null)?.start_date ?? ""),
    conversion_date: text("conversion_date"), baptism_date: text("baptism_date"), baptism_church: text("baptism_church"),
    has_holy_spirit_baptism: Boolean(value.has_holy_spirit_baptism), holy_spirit_baptism_date: text("holy_spirit_baptism_date"),
    previous_church: text("previous_church"), received_by: text("received_by"), received_date: text("received_date"),
    letter_origin_church: text("letter_origin_church"), notes: text("notes"), pastoral_notes: String((pastoral.data as AnyRow | null)?.notes ?? ""),
  };
}

export async function getMemberCoreDetails(memberId: string): Promise<MemberCoreDetails | null> {
  if (!z.uuid().safeParse(memberId).success) return null;

  let member: MemberCoreDetails | null = null;
  await requireAccessContext(PERMISSIONS.membersViewBasic, async (supabase, preferredChurchId) => {
    const payload = await measureServerOperation("members.details", async () => {
      const { data, error } = await supabase.rpc("get_member_details_with_access_context", {
        p_member_id: memberId,
        p_preferred_church_id: preferredChurchId,
      });
      if (error || !data) throw new Error("Não foi possível carregar a ficha.");
      return data as { member: MemberCoreDetails | null; access_context: unknown };
    }, { supabaseCalls: 1, route: "/membros" });
    member = payload.member;
    return payload.access_context;
  });
  return formatMemberDetails(member);
}

function formatMemberDetails(member: MemberCoreDetails | null): MemberCoreDetails | null {
  if (!member) return null;
  return {
    ...member,
    landline: member.landline ? formatBrazilPhone(member.landline) : null,
    whatsapp: member.whatsapp === null ? null : formatBrazilPhone(member.whatsapp),
    cpf: member.cpf ? formatCpf(member.cpf) : null,
  };
}

type MemberClient = Awaited<ReturnType<typeof createClient>>;
type HistoryRole = { name: string; female_name: string | null };
type SheetHistory = {
  gender: string | null;
  roles: Map<string, HistoryRole>;
  variants: Map<string, string>;
};
const SHEET_INITIAL_SIZE = 500;
const SHEET_PAGE_SIZE = 1000;

// Created only after the sheet service checks the member and the selected scope.
export function createMemberSheetReaders(client: MemberClient, context: AuthContext, memberId: string, gender: string | null) {
  const history: SheetHistory = { gender, roles: new Map(), variants: new Map() };
  const access = getMemberCapabilities(context);
  return {
    history(page: number) {
      if (!access.exportSheet || !access.viewHistory) throw new Error("MEMBER_HISTORY_PERMISSION_DENIED");
      return readHistoryPage(client, context, memberId, page, false, history);
    },
    events(page: number) {
      if (!access.exportSheet || !access.viewEvents) throw new Error("MEMBER_EVENTS_PERMISSION_DENIED");
      return readSheetEventsPage(client, context, memberId, page);
    },
  };
}

export async function getMemberHistory(context: AuthContext, memberId: string, page = 1, includeSensitive = true): Promise<PaginatedTab<MemberHistoryItem>> {
  return readHistoryPage(await createClient(), context, memberId, page, includeSensitive);
}

async function readHistoryPage(
  supabase: MemberClient, context: AuthContext, memberId: string, page: number, includeSensitive: boolean, sheet?: SheetHistory,
): Promise<PaginatedTab<MemberHistoryItem>> {
  const pageSize = sheet ? SHEET_PAGE_SIZE : 20;
  const from = (Math.max(1, page) - 1) * pageSize;
  const firstBatch = Boolean(sheet) && page === 1;
  function load(start: number, end: number, exact: boolean) {
    let query = supabase.from("member_history")
      .select("id, history_type, title, description, old_value, new_value, metadata, event_date, is_sensitive, created_at", exact ? { count: "exact" } : {})
      .eq("member_id", memberId).eq("church_id", context.church.id).is("deleted_at", null)
      .neq("history_type", "MEMBER_CREATED");
    if (!includeSensitive) query = query.eq("is_sensitive", false);
    return query.order("event_date", { ascending: false }).order("created_at", { ascending: false })
      .order("id", { ascending: false }).range(start, end);
  }
  const { data, count, error } = await load(from, firstBatch ? SHEET_INITIAL_SIZE - 1 : from + pageSize - 1, !firstBatch);
  if (error) throw new Error(error.message);
  if (sheet && (!data || (!firstBatch && count === null))) throw new Error("MEMBER_HISTORY_LOAD_FAILED");
  const rows = (data ?? []) as unknown as AnyRow[];
  let total = firstBatch ? rows.length : count ?? 0;
  // A short first read fits below PostgREST's max_rows. For larger sections,
  // count while filling the rest of the page and verify the overlapping ID.
  if (firstBatch && rows.length === SHEET_INITIAL_SIZE) {
    const last = SHEET_INITIAL_SIZE - 1;
    const check = await load(last, pageSize - 1, true);
    if (check.error || check.count === null || check.count < SHEET_INITIAL_SIZE || !check.data
      || check.data.length !== Math.min(check.count, pageSize) - last
      || check.data[0].id !== rows[last].id) throw new Error("MEMBER_HISTORY_LOAD_FAILED");
    rows.push(...check.data.slice(1));
    total = check.count;
  }
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const roleIds = new Set<string>();
  const linkIds = new Set<string>();
  const roleMap = sheet?.roles ?? new Map<string, HistoryRole>();
  const variants = sheet?.variants ?? new Map<string, string>();
  let gender = sheet?.gender ?? null;
  for (const row of rows) {
    if (!String(row.history_type).startsWith("ROLE_")) continue;
    for (const side of ["old", "new"]) {
      const roleId = row[`${side}_value`];
      if (typeof roleId !== "string" || !uuid.test(roleId)) continue;
      if (!roleMap.has(roleId)) roleIds.add(roleId);
      const metadata = row.metadata ?? {};
      const linkId = metadata[`${side}_link_id`] ?? metadata.member_role_id;
      if (sheet && !metadata[`${side}_title_variant`] && !metadata.title_variant && typeof linkId === "string"
        && uuid.test(linkId) && !variants.has(linkId)) linkIds.add(linkId);
    }
  }

  // Keep PostgREST URLs bounded even when a batch contains many different legacy role IDs.
  async function loadRoles(ids: string[]) {
    for (let i = 0; i < ids.length; i += 100) {
      const roles = await supabase.from("roles").select("id, name, female_name")
        .eq("church_id", context.church.id).in("id", ids.slice(i, i + 100));
      if (roles.error) throw new Error("MEMBER_HISTORY_LOAD_FAILED");
      for (const role of roles.data ?? []) roleMap.set(role.id, role);
    }
  }
  async function loadVariants(ids: string[]) {
    for (let i = 0; i < ids.length; i += 100) {
      const links = await supabase.from("member_roles").select("id, title_variant")
        .eq("church_id", context.church.id).eq("member_id", memberId).in("id", ids.slice(i, i + 100));
      if (links.error) throw new Error("MEMBER_HISTORY_LOAD_FAILED");
      for (const link of links.data ?? []) variants.set(link.id, link.title_variant);
    }
  }
  if (sheet) {
    await Promise.all([loadRoles([...roleIds]), loadVariants([...linkIds])]);
  } else if (roleIds.size) {
    const [member, links] = await Promise.all([
      supabase.from("members").select("gender").eq("church_id", context.church.id).eq("id", memberId).maybeSingle(),
      supabase.from("member_roles").select("id, title_variant").eq("church_id", context.church.id).eq("member_id", memberId),
      loadRoles([...roleIds]),
    ]);
    if (member.error || links.error) throw new Error("MEMBER_HISTORY_LOAD_FAILED");
    gender = member.data?.gender ?? null;
    for (const link of links.data ?? []) variants.set(link.id, link.title_variant);
  }
  const items = rows.map((row) => {
    const metadata = (row.metadata ?? {}) as AnyRow;
    function roleValue(value: string | null, side: "old" | "new") {
      if (!value || !uuid.test(value) || !String(row.history_type).startsWith("ROLE_")) return formatMemberHistoryValue(value);
      const role = roleMap.get(value);
      const variant = metadata[`${side}_title_variant`] ?? metadata.title_variant ?? variants.get(metadata[`${side}_link_id`] ?? metadata.member_role_id) ?? "AUTO";
      return role ? (variant === "FEMALE" || (variant === "AUTO" && gender === "FEMALE")) && role.female_name || role.name : "Cargo não disponível";
    }
    return { id: row.id, type: row.history_type, title: translateMemberHistoryText(row.title), description: row.description ? translateMemberHistoryText(row.description) : null,
      oldValue: roleValue(row.old_value, "old"), newValue: roleValue(row.new_value, "new"), eventDate: row.event_date, sensitive: row.is_sensitive, createdAt: row.created_at };
  });
  return { items, total, page, pageCount: Math.ceil(total / pageSize) };
}

export async function getMemberFinance(context: AuthContext, memberId: string, page = 1, filters: unknown = {}, incomeOnly = false): Promise<MemberFinancialPage> {
  const data = await loadMemberFinancialData(context, memberId, filters, { incomeOnly });
  page = Number.isSafeInteger(page) ? Math.max(1, page) : 1;
  const pageCount = Math.ceil(data.items.length / 20);
  page = Math.min(page, pageCount || 1);
  return { items: data.items.slice((page - 1) * 20, page * 20), total: data.items.length, page, pageCount, summary: data.summary, period: data.period, category: data.category, categories: data.categories };
}

export async function getMemberEvents(context: AuthContext, memberId: string, page = 1): Promise<PaginatedTab<MemberEventItem>> {
  if (!getMemberCapabilities(context).viewEvents) throw new Error("MEMBER_EVENTS_PERMISSION_DENIED");

  const supabase = await createClient();
  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("id")
    .eq("id", memberId)
    .eq("church_id", context.church.id)
    .maybeSingle();
  if (memberError) throw new Error(memberError.message);
  if (!member) throw new Error("MEMBER_NOT_FOUND");

  return readEventsPage(supabase, context, memberId, page, "tab");
}

async function readSheetEventsPage(
  supabase: MemberClient, context: AuthContext, memberId: string, page: number,
): Promise<PaginatedTab<MemberEventItem>> {
  if (page === 1) {
    // Start from this member's registrations so unrelated church events do not
    // dominate the sheet. An inner join still applies event visibility and RLS.
    const { data, error } = await supabase.from("event_registrations")
      .select<string, { event: Parameters<typeof toMemberEventItem>[0] }>(
        "event:events!event_registrations_event_id_fkey!inner(id, name, starts_at, location_name, city, state)")
      .eq("church_id", context.church.id).eq("member_id", memberId)
      .in("payment_status", ["PAID", "NOT_REQUIRED"])
      .is("event_group_id", null).is("deleted_at", null)
      .eq("event.church_id", context.church.id).is("event.deleted_at", null)
      .order("event(starts_at)", { ascending: false }).order("event_id", { ascending: false })
      .order("id", { ascending: false }).range(0, SHEET_INITIAL_SIZE - 1);
    if (error || !data) throw new Error("MEMBER_EVENTS_LOAD_FAILED");
    if (data.length < SHEET_INITIAL_SIZE) {
      const events = new Map<string, MemberEventItem>();
      for (const { event } of data) {
        if (!event?.id) throw new Error("MEMBER_EVENTS_LOAD_FAILED");
        events.set(event.id, toMemberEventItem(event));
      }
      return { items: [...events.values()], total: events.size, page, pageCount: events.size ? 1 : 0 };
    }
  }
  // Multiple registrations may represent one event. Page and count by event
  // when the first batch fills so duplicates never affect the export limit.
  return readEventsPage(supabase, context, memberId, page, "sheet");
}

async function readEventsPage(
  supabase: MemberClient, context: AuthContext, memberId: string, page: number, target: "sheet" | "tab",
): Promise<PaginatedTab<MemberEventItem>> {
  const pageSize = target === "sheet" ? SHEET_PAGE_SIZE : 20;
  const safePage = Math.max(1, page);
  const from = (safePage - 1) * pageSize;
  const registrationFields = target === "sheet" ? "" : "church_id, member_id, event_group_id, deleted_at";
  const { data, count, error } = await supabase
    .from("events")
    .select(`id, name, starts_at, location_name, city, state, registrations:event_registrations!event_registrations_event_id_fkey!inner(${registrationFields})`, { count: "exact" })
    .eq("church_id", context.church.id)
    .eq("registrations.church_id", context.church.id)
    .eq("registrations.member_id", memberId)
    .in("registrations.payment_status", ["PAID", "NOT_REQUIRED"])
    .is("registrations.event_group_id", null)
    .is("registrations.deleted_at", null)
    .is("deleted_at", null)
    .order("starts_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + pageSize - 1);
  if (error) throw new Error(error.message);
  if (count === null || !data) throw new Error("MEMBER_EVENTS_LOAD_FAILED");
  const items = (data as unknown as AnyRow[]).map((row) => toMemberEventItem({
    id: row.id,
    name: row.name,
    starts_at: row.starts_at,
    location_name: row.location_name,
    city: row.city,
    state: row.state,
  }));
  return { items, total: count, page: safePage, pageCount: Math.ceil(count / pageSize) };
}

export async function getMemberDocuments(context: AuthContext, memberId: string): Promise<MemberDocumentItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("member_documents")
    .select("id, document_type, title, description, file_name, mime_type, file_size, is_sensitive, uploaded_at")
    .eq("member_id", memberId).eq("church_id", context.church.id).is("deleted_at", null).order("uploaded_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({ id: row.id, type: row.document_type, title: row.title, description: row.description,
    fileName: row.file_name, mimeType: row.mime_type, fileSize: row.file_size == null ? null : Number(row.file_size), sensitive: row.is_sensitive, uploadedAt: row.uploaded_at }));
}
