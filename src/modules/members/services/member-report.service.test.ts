import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { MemberReportDocument, MemberRoleReportDocument } from "../types/member-report.types";
import { memberReportRequestSchema, memberReportSchema } from "../validations/member-report.schemas";
import { birthdayReportSchema } from "../validations/member-birthdays";
import { loadMemberReportDocument, generateMemberReportDownload } from "./member-report.service";

vi.hoisted(() => { vi.stubEnv("PERFORMANCE_TELEMETRY_ENABLED", "true"); });
afterAll(() => { vi.unstubAllEnvs(); });
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ client: vi.fn(), logo: vi.fn(), preparedLogo: vi.fn(), pdf: vi.fn(), workbook: vi.fn() }));
vi.mock("@/modules/organization/services/organization-report-logo.service", () => ({ loadOrganizationReportLogo: mocks.preparedLogo }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/modules/auth/services/church-logo.service", () => ({ loadChurchLogoDataUri: mocks.logo }));
vi.mock("./member-report-pdf.service", () => ({ createMemberReportPdf: mocks.pdf }));
vi.mock("./member-report-workbook.service", () => ({ createMemberReportWorkbook: mocks.workbook }));
const church = "00000000-0000-4000-8000-000000000001", region = "00000000-0000-4000-8000-000000000002", congregation = "00000000-0000-4000-8000-000000000003";
const context = { church: { id: church, name: "Igreja de Teste", logoUrl: null }, access: { scope: "CHURCH", regionId: null, congregationId: null, ministryId: null }, permissions: Object.values(PERMISSIONS) } as AuthContext;
const simple = memberReportSchema.parse({ kind: "simplified", format: "pdf" });
type Row = Record<string, unknown>;
const role = { id: "00000000-0000-4000-8000-000000000005", church_id: church, deleted_at: null, name: "Diácono", female_name: "Diaconisa" };
const link = { church_id: church, status: "ACTIVE", deleted_at: null, start_date: "2020-01-01", title_variant: "AUTO", role_id: role.id };
const member: Row = { id: "member-1", church_id: church, congregation_id: congregation, member_code: "00001", full_name: "Ana de Teste", gender: "FEMALE", deleted_at: null,
  member_status: "ACTIVE", member_type: "MEMBER", whatsapp: "11999998888", birth_date: "1990-02-10", nationality: "Brasileira", natural_city: "Goiânia", natural_state: "GO", profession: "Professora", education_level: "Superior", notes: "OBSERVACAO_GERAL", pastoral_notes: "SEGREDO_PASTORAL",
  congregations: { id: congregation, church_id: church, name: "Central", region_id: region, deleted_at: null, regions: { name: "Regional Central", church_id: church, deleted_at: null } },
  active_roles: [link],
  identity: { church_id: church, member_id: "member-1", deleted_at: null, cpf: "00000000191", rg: "RG-TESTE", issuing_agency: "SSP" },
};
function database(rows: Row[] = [member], mode: "normal" | "error" | "changed" | "duplicate" | "boundary" | "growth" | "audit" | "roleError" | "member_roles" | "member_sensitive_identity" = "normal", roles: Row[] = [role]) {
  const calls: { table: string; select: string; filters: [string, string, unknown][]; range?: [number, number]; count?: string; or?: string }[] = [];
  function from(table: string) {
    const call: typeof calls[number] = { table, select: "", filters: [] }; calls.push(call);
    const get = (row: Row, key: string): unknown => key.split(".").reduce<unknown>((v, part) => v && typeof v === "object" ? (v as Row)[part] : undefined, row);
    const result = () => {
      let data = table === "roles" ? roles : table === "members" ? rows.map((row) => ({ ...row })) : table === "churches" ? [{ id: church, name: "Igreja de Teste", senior_pastor_name: "Paulo", senior_pastor_spouse_name: "Ana", deleted_at: null }] : [];
      if (table === "member_sensitive_identity") data = rows.flatMap((row) => row.identity ? [row.identity as Row] : []).reverse();
      if (table === "member_roles") data = rows.flatMap((row) =>
        ((row.active_roles ?? []) as Row[]).map((item) => ({ ...item, member_id: row.id }))).reverse();
      const expression = call.or;
      if (expression) {
        const text = expression.match(/full_name\.ilike\."%(.*?)%",/)?.[1].toLowerCase();
        if (!text) throw new Error("Unexpected search expression");

        const digits = text.replace(/\D/g, "");
        data = data.filter((row) => [row.full_name, row.member_code].some((v) => String(v).toLowerCase().includes(text))
          || (expression.includes("cpf_match.not.is.null") && digits.length >= 2 && String(get(row, "identity.cpf")).includes(digits)));
      }
      if (mode === "changed" && call.range?.[0]) data.pop();
      if (mode === "boundary" && call.range?.[0]) data[call.range[0]] = { ...data[call.range[0]], id: "replacement" };
      if (mode === "growth" && call.range?.[0]) data.push({ ...member, id: "extra" });
      for (const [key, op, expected] of call.filters) {
        if (key === "active_roles.role_id" && call.select.includes("member_roles_member_id_fkey!inner")) {
          data = data.filter((row) => get(row, "active_roles.0.role_id") === expected);
        }
        if (key.startsWith("active_roles.") || key.startsWith("identity.") || key.startsWith("cpf_match.") || key.startsWith("ministry_scope.")) continue;
        if (key.startsWith("congregations.") && !call.select.includes("congregations!inner")) continue;
        data = data.filter((row) => {
          const value = get(row, key);
          if (op === "in" && Array.isArray(expected)) return expected.includes(value);
          return op === "not" ? value !== expected : value === expected;
        });
      }
      const count = call.count ? data.length : null;
      if (call.range) data = mode === "duplicate" && call.range[0] ? data.slice(0, 500) : data.slice(call.range[0], call.range[1] + 1);
      if (table === "members") for (const row of data) {
        if (!call.select.includes("identity:")) delete row.identity;
        if (!call.select.includes("active_roles:")) delete row.active_roles;
      }
      return { data, count, error: mode === "error" || table === mode || (table === "roles" && mode === "roleError") ? { message: "PRIVATE" } : null };
    };
    const q = { select: (select: string, options?: { count?: string }) => { call.select = select; call.count = options?.count; return q; }, eq: (key: string, value: unknown) => { call.filters.push([key, "eq", value]); return q; },
      or: (expr: string) => { call.or = expr; return q; }, ilike: () => q,
      in: (key: string, values: string[]) => { call.filters.push([key, "in", values]); return q; },
      is: (key: string, value: unknown) => { call.filters.push([key, "is", value]); return q; }, not: (key: string, _op: string, value: unknown) => { call.filters.push([key, "not", value]); return q; },
      order: () => q, limit: () => q, returns: () => q, range: (start: number, end: number) => { call.range = [start, end]; return q; },
      maybeSingle: async () => { const r = result(); return { ...r, data: r.data[0] ?? null }; }, then: (resolve: (value: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve) };
    return q;
  }
  const rpc = vi.fn(async () => ({ error: mode === "audit" ? { message: "PRIVATE" } : null }));
  mocks.client.mockResolvedValue({ from, rpc }); return { calls, rpc, from };
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.logo.mockResolvedValue(null);
  mocks.preparedLogo.mockResolvedValue({ logoDataUri: null });
  mocks.pdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
  mocks.workbook.mockResolvedValue(Buffer.from("xlsx"));
});

describe("member report data", () => {
  it("summarizes the current titles by congregation ID, counting each person once and auditing only totals", async () => {
    const ordinary = { ...role, id: "ordinary", name: "Membro", female_name: null };
    const db = database([
      member,
      { ...member, id: "male", active_roles: [{ ...link, title_variant: "DEFAULT" }] },
      { ...member, id: "ordinary", active_roles: [{ ...link, role_id: ordinary.id }] },
      { ...member, id: "no-role", active_roles: [] },
      { ...member, id: "same-name", congregation_id: "second", gender: "MALE",
        congregations: { ...member.congregations as Row, id: "second" }, active_roles: [{ ...link, title_variant: "FEMALE" }] },
      { ...member, id: "inactive", member_status: "INACTIVE" },
      { ...member, id: "archived", deleted_at: "2026-01-01" },
      { ...member, id: "deleted-unit", congregations: { ...member.congregations as Row, deleted_at: "2026-01-01" } },
      { ...member, id: "foreign", church_id: "other" },
    ], "normal", [role, ordinary]);
    const result = await generateMemberReportDownload(context, memberReportRequestSchema.parse({ kind: "roles", format: "xlsx" }));
    expect(result.fileName).toBe("cargos-por-congregacao.xlsx");
    const [doc] = mocks.workbook.mock.calls[0] as [MemberRoleReportDocument];
    expect(doc.memberCount).toBe(5);
    expect(doc.sections.map(section => section.title)).toEqual(["Central", "Central", "Consolidado geral"]);
    expect(doc.sections[0].rows.map(row => [row.role, row.quantity, row.percentage])).toEqual([
      ["Diaconisa", 1, .25], ["Diácono", 1, .25], ["Membro", 1, .25], ["Sem cargo", 1, .25], ["Total", 4, 1],
    ]);
    expect(doc.sections[2].rows).toContainEqual({ order: 1, role: "Diaconisa", quantity: 2, percentage: .4 });
    expect(doc.sections[2].rows.at(-1)).toMatchObject({ role: "Total", quantity: 5, percentage: 1 });
    expect(db.calls[0].select).not.toMatch(/full_name|member_code|identity|cpf|whatsapp|notes/);
    expect(JSON.stringify(doc)).not.toMatch(/Ana de Teste|member-1|11999998888/);
    expect(db.rpc).toHaveBeenCalledWith("log_audit", expect.objectContaining({
      p_metadata: expect.objectContaining({ count: 5, kind: "roles", archived: false }),
    }));
    expect(JSON.stringify(db.rpc.mock.calls)).not.toMatch(/Central|Diaconisa|member-1/);
  });

  it("applies all four role filters and the active access before counting, without disclosing unavailable titles", async () => {
    const db = database([member, { ...member, id: "without", active_roles: [] },
      { ...member, id: "inactive", member_status: "INACTIVE" },
      { ...member, id: "other", congregation_id: "other", member_status: "INACTIVE" }]);
    const local = { ...context, access: { ...context.access, scope: "CONGREGATION" as const, congregationId: congregation } };
    const options = memberReportRequestSchema.parse({ kind: "roles", format: "pdf", filters: {
      status: "INACTIVE", regionId: region, roleId: role.id, congregationId: congregation,
    } });
    await generateMemberReportDownload(local, options);
    const [doc] = mocks.pdf.mock.calls[0] as [MemberRoleReportDocument];
    expect(doc.memberCount).toBe(1);
    expect(doc.sections).toHaveLength(1);
    expect(doc.sections[0].rows[0]).toMatchObject({ role: "Diaconisa", quantity: 1 });
    expect(db.calls[0].filters).toEqual(expect.arrayContaining([
      ["congregations.region_id", "eq", region], ["congregation_id", "eq", congregation],
      ["member_status", "eq", "INACTIVE"], ["active_roles.role_id", "eq", role.id],
    ]));
    database([member], "normal", [{ ...role, deleted_at: "2026-01-01" }]);
    await generateMemberReportDownload(context, memberReportRequestSchema.parse({ kind: "roles", format: "pdf", filters: { roleId: role.id } }));
    expect(mocks.pdf.mock.calls[1][0]).toMatchObject({ memberCount: 0, sections: [] });
  });

  it("keeps totals across batch boundaries and counts only active visible links", async () => {
    const db = database([...Array.from({ length: 1000 }, (_, i) => ({ ...member, id: String(i) })),
      { ...member, id: "last", active_roles: [{ ...link, status: "INACTIVE" }] },
    ]);
    await generateMemberReportDownload(context, memberReportRequestSchema.parse({ kind: "roles", format: "pdf" }));
    const [doc] = mocks.pdf.mock.calls[0] as [MemberRoleReportDocument];
    expect(doc.sections[0].rows.map(row => row.quantity)).toEqual([1000, 1, 1001]);
    expect(db.calls.filter(call => call.table === "members")).toHaveLength(2);
  });

  it.each(["", region])("denies a role summary without access before reading any rows (regional %s)", async (regionId) => {
    database();
    const options = memberReportRequestSchema.parse({ kind: "roles", format: "pdf", filters: { regionId } });
    for (const denied of [PERMISSIONS.memberRolesView, PERMISSIONS.organizationView]) {
      await expect(generateMemberReportDownload({ ...context, permissions: context.permissions.filter(p => p !== denied) }, options))
        .rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED");
    }
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it("starts the header before the second batch and reuses the authorized PNG", async () => {
    const db = database(Array.from({ length: 1001 }, (_, i) => ({ ...member, id: String(i) })));
    const pdfLogoPng = new Uint8Array([1, 2]);
    mocks.preparedLogo.mockResolvedValue({ logoDataUri: null, pdfLogoPng });
    const doc = await loadMemberReportDocument({ ...context, church: { ...context.church, logoUrl: "logo" } }, simple);
    expect(db.calls.map((call) => call.table)).toEqual(["members", "churches", "app_settings", "members", "member_roles", "roles"]);
    expect(db.calls[0].select).not.toMatch(/roles!member_roles_role_id_fkey|start_date/);
    expect(db.calls[3].select).not.toContain("member_roles");
    expect(db.calls[4].filters).toContainEqual(["member_id", "in", ["1000"]]);
    expect(db.calls[4].select).not.toContain("start_date");
    expect(db.calls[5].filters).toEqual(expect.arrayContaining([
      ["church_id", "eq", church], ["deleted_at", "is", null], ["id", "in", [role.id]],
    ]));
    expect(doc.rows[1000].values.role).toBe("Diaconisa");
    expect(mocks.preparedLogo).toHaveBeenCalledWith("logo", church, expect.anything(), "pdf");
    expect(doc.church.pdfLogoPng).toBe(pdfLogoPng);
  });

  it("uses the same active link to filter and display a role before counting and paging", async () => {
    const db = database([{ ...member, id: "without", active_roles: [] }, member]);
    const doc = await loadMemberReportDocument(context, { ...simple, filters: { ...simple.filters, roleId: role.id } });
    expect(db.calls[0].select).toContain("active_roles:member_roles!member_roles_member_id_fkey!inner(");
    expect(db.calls[0].select).not.toContain("role_filter:");
    expect(db.calls[0].filters).toEqual(expect.arrayContaining([
      ["active_roles.role_id", "eq", role.id], ["active_roles.status", "eq", "ACTIVE"],
      ["active_roles.church_id", "eq", church], ["active_roles.deleted_at", "is", null],
    ]));
    expect(doc.rows.map((row) => [row.id, row.values.role])).toEqual([["member-1", "Diaconisa"]]);
  });

  it("resolves titles per member, even across distinct role batches, without reordering the export", async () => {
    const roles = Array.from({ length: 101 }, (_, i) => ({ ...role, id: `r${i}`, name: `Cargo ${i}`, female_name: i ? null : role.female_name }));
    const db = database([
      ...roles.map((r) => ({ ...member, id: r.id, active_roles: [{ ...link, role_id: r.id }] })),
      { ...member, id: "default", active_roles: [{ ...link, title_variant: "DEFAULT", role_id: "r0" }] },
      { ...member, id: "female", gender: "MALE", active_roles: [{ ...link, title_variant: "FEMALE", role_id: "r0" }] },
      { ...member, id: "without", active_roles: [] },
    ], "normal", [...roles].reverse());
    const doc = await loadMemberReportDocument(context, simple);
    const batches = db.calls.filter((c) => c.table === "roles").map((c) => c.filters.find(([, op]) => op === "in")?.[2]);
    expect(batches).toEqual([roles.slice(0, 100).map((r) => r.id), ["r100"]]);
    expect(doc.rows.slice(-4).map((r) => r.values.role)).toEqual(["Cargo 100", "Cargo 0", "Diaconisa", ""]);
  });

  it("keeps dates private for hidden roles and avoids reading titles when only dates are requested", async () => {
    const db = database([member], "normal", []);
    const options = memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: ["role_start_date"] });
    const doc = await loadMemberReportDocument(context, options);
    expect(db.calls[0].select).not.toMatch(/title_variant|gender/);
    expect(db.calls.find((c) => c.table === "roles")?.select).not.toContain("name");
    expect(doc.rows[0].values.role_start_date).toBe("");
  });

  it("never reuses roles across exports or displays a date for a deleted or foreign role", async () => {
    const options = memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: ["role", "role_start_date"] });
    database();
    expect((await loadMemberReportDocument(context, options)).rows[0].values)
      .toMatchObject({ role: "Diaconisa", role_start_date: "01/01/2020" });
    for (const invalid of [{ ...role, deleted_at: "2026-01-01" }, { ...role, church_id: "other" }]) {
      const db = database([member], "normal", [invalid]);
      expect((await loadMemberReportDocument(context, options)).rows[0].values)
        .toMatchObject({ role: "", role_start_date: "" });
      expect(db.calls.filter((c) => c.table === "roles")).toHaveLength(1);
    }
  });

  it("discards invalid links and never resolves a role for members without an eligible link", async () => {
    const db = database([{ church_id: "other" }, { status: "INACTIVE" }, { deleted_at: "2026-01-01" }]
      .map((change, i) => ({ ...member, id: String(i), active_roles: [{ ...link, ...change }] })));
    const doc = await loadMemberReportDocument(context, simple);
    expect(doc.rows.map((r) => r.values.role)).toEqual(["", "", ""]);
    expect(db.calls.some((c) => c.table === "roles")).toBe(false);
  });

  it("fails before rendering or auditing if the role query fails", async () => {
    const db = database([member], "roleError");
    await expect(generateMemberReportDownload(context, simple)).rejects.toThrow("MEMBER_REPORT_LOAD_FAILED");
    expect(mocks.pdf).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("skips images and unused relations for Excel while preserving role filters", async () => {
    const db = database();
    const options = memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: [], filters: { roleId: region } });
    await loadMemberReportDocument(context, options);
    expect(db.calls[0].select).toContain("role_filter:");
    expect(db.calls[0].select).not.toMatch(/active_roles|congregations|gender/);
    expect(db.calls[0].filters).toContainEqual(["role_filter.role_id", "eq", region]);
    expect(db.calls.some((c) => c.table === "roles")).toBe(false);
    expect(db.calls.slice(1).map((call) => call.select).join(",")).not.toMatch(/logo_url|phone|document|address/);
    expect(mocks.logo).not.toHaveBeenCalled();
    expect(mocks.preparedLogo).not.toHaveBeenCalled();
  });

  it("measures the header, logo, file and audit without member data", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      database();
      await generateMemberReportDownload(context, simple);
      const records = info.mock.calls.map(([, fields]) => fields);
      expect(records.map((fields) => fields.operation)).toEqual(expect.arrayContaining([
        "members.report.header", "members.report.logo", "members.report.read-roles", "members.report.audit", "members.report.render.pdf",
      ]));
      expect(records).toContainEqual(expect.objectContaining({ rows: 1, outputBytes: 4 }));
      expect(JSON.stringify(records)).not.toMatch(/Ana de Teste|11999998888|member-1|Diaconisa/);
      expect(JSON.stringify(records)).not.toContain(role.id);
    } finally { info.mockRestore(); }
  });

  it("measures birthday PDF batches and rendering without recording members", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      database([{ ...member, birthday_mmdd: 210 }]);
      await generateMemberReportDownload(context, birthdayReportSchema.parse({ kind: "birthdays", format: "pdf", filters: { period: "all" } }));
      expect(info.mock.calls.map(([, fields]) => fields)).toEqual([
        expect.objectContaining({ operation: "members.birthdays.report.read-batch", route: "/api/members/reports", supabaseCalls: 1 }),
        expect.objectContaining({ operation: "members.birthdays.report.render.pdf", route: "/api/members/reports", status: "success" }),
      ]);
      expect(JSON.stringify(info.mock.calls)).not.toMatch(/Ana de Teste|11999998888|member-1/);
    } finally { info.mockRestore(); }
  });

  it("denies malformed birthday scopes before starting the report header", async () => {
    database();
    const options = birthdayReportSchema.parse({ kind: "birthdays", format: "pdf", filters: { period: "all" } });
    const denied = { ...context, access: { ...context.access, scope: "CONGREGATION" as const, congregationId: null } };
    await expect(generateMemberReportDownload(denied, options)).rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED");
    expect(mocks.client).not.toHaveBeenCalled();
    expect(mocks.preparedLogo).not.toHaveBeenCalled();
  });

  it("inclui 10.000 aniversariantes e interrompe o excedente antes de renderizar", async () => {
    const rows = Array.from({ length: 10_001 }, (_, i) => ({ ...member, id: String(i), birthday_mmdd: 210 }));
    const options = birthdayReportSchema.parse({ kind: "birthdays", format: "pdf", filters: { period: "all" } });
    database(rows.slice(0, 10_000));
    await generateMemberReportDownload(context, options);
    const [document] = mocks.pdf.mock.calls[0] as [MemberReportDocument];
    expect(document.rows).toHaveLength(10_000);
    database(rows);
    await expect(generateMemberReportDownload(context, options)).rejects.toThrow("MEMBER_REPORT_TOO_LARGE");
    expect(mocks.pdf).toHaveBeenCalledTimes(1);
  });

  it("counts birthday exports once and still rejects missing or duplicate members", async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({ ...member, id: `m${i}`, birthday_mmdd: 210 }));
    const db = database(rows);
    const options = birthdayReportSchema.parse({ kind: "birthdays", format: "pdf", filters: { period: "all" } });
    await generateMemberReportDownload({ ...context, church: { ...context.church, logoUrl: "logo" } }, options);
    expect(db.calls.slice(0, 4).map(call => call.table)).toEqual(["members", "churches", "app_settings", "members"]);
    expect(mocks.preparedLogo).toHaveBeenCalledWith("logo", church, expect.anything(), "pdf");
    expect(mocks.logo).not.toHaveBeenCalled();
    expect(db.calls.filter((call) => call.table === "members").map((call) => call.count)).toEqual(["exact", undefined, undefined]);
    const [document] = mocks.pdf.mock.calls[0] as [MemberReportDocument];
    expect(document.rows).toHaveLength(1001);
    for (const mode of ["changed", "duplicate"] as const) {
      database(rows, mode);
      await expect(generateMemberReportDownload(context, options)).rejects.toThrow("MEMBER_REPORT_LOAD_FAILED");
    }
  });

  it("exports the new year week in calendar order across batches", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-31T15:00:00Z"));
      const db = database([
        ...Array.from({ length: 500 }, (_, i) => ({ ...member, id: `jan${i}`, birth_date: "1990-01-01", birthday_mmdd: 101 })),
        { ...member, id: "dec", birth_date: "1990-12-31", birthday_mmdd: 1231 },
      ]);
      await generateMemberReportDownload(context, birthdayReportSchema.parse({ kind: "birthdays", format: "pdf", filters: { period: "week" } }));
      const [document] = mocks.pdf.mock.calls[0] as [MemberReportDocument];
      expect(document.rows.map((row) => row.id)).toEqual(["dec", ...Array.from({ length: 500 }, (_, i) => `jan${i}`)]);
      expect(db.calls.filter((call) => call.table === "members").map((call) => call.count)).toEqual(["exact", undefined]);
    } finally { vi.useRealTimers(); }
  });

  it("omits matrícula from birthday PDFs and places birth date immediately before WhatsApp", async () => {
    database([{ ...member, birthday_mmdd: 210 }]);
    const options = birthdayReportSchema.parse({ kind: "birthdays", format: "pdf", filters: { period: "all" } });
    await generateMemberReportDownload(context, options);
    const [document] = mocks.pdf.mock.calls[0] as [MemberReportDocument];
    expect(document.columns.map((column) => column.key)).toEqual(["full_name", "congregation", "region", "role", "birth_date", "whatsapp"]);
    expect(document.rows[0].values).not.toHaveProperty("member_code");
    expect(document.rows[0].values).toMatchObject({ birth_date: "10/02/1990", whatsapp: "(11) 99999-8888" });
  });

  it("exports only selected fields and preserves church and archive boundaries", async () => {
    const db = database([member, { ...member, id: "other", church_id: "other" }, { ...member, id: "archived", deleted_at: "2026-01-01" }]);
    const doc = await loadMemberReportDocument(context, simple);
    expect(doc.rows).toHaveLength(1);
    expect(doc.rows[0].values).toEqual({ member_code: "00001", full_name: "Ana de Teste", congregation: "Central", whatsapp: "(11) 99999-8888", role: "Diaconisa" });
    expect(db.calls[0].select).not.toMatch(/identity|cpf|notes|nationality|\*/);
    expect(doc.church.pastorNames).toEqual(["Paulo", "Ana"]);
    expect(JSON.stringify(doc)).not.toMatch(/SEGREDO|OBSERVACAO|RG-TESTE/);
  });
  it.each(["members.export", "members.view_basic", "members.view_full"])("requires %s before reads", async (permission) => {
    database(); await expect(loadMemberReportDocument({ ...context, permissions: context.permissions.filter((p) => p !== permission) }, simple)).rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED"); expect(mocks.client).not.toHaveBeenCalled();
  });
  it("omits forbidden complete columns and rejects a forged custom identity column", async () => {
    const db = database(); const limited = { ...context, permissions: ["members.export", "members.view_basic", "members.view_full"] };
    const full = await loadMemberReportDocument(limited, memberReportSchema.parse({ kind: "complete", format: "xlsx" }));
    expect(full.columns.map((c) => c.key)).not.toContain("cpf"); expect(full.columns.map((c) => c.key)).not.toContain("role");
    expect(db.calls[0].select).not.toMatch(/identity|active_roles|pastoral/);
    await expect(loadMemberReportDocument(limited, memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: ["cpf"] }))).rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED");
    expect((await loadMemberReportDocument(limited, simple)).rows[0].values.role).toBe("Informação restrita");
    expect(db.calls.some((c) => c.table === "roles")).toBe(false);
    await expect(loadMemberReportDocument(limited, { ...simple, filters: { ...simple.filters, roleId: role.id } }))
      .rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED");
  });
  it("includes complete current registration, general notes and authorized identity only", async () => {
    database(); const full = await loadMemberReportDocument(context, memberReportSchema.parse({ kind: "complete", format: "xlsx" }));
    expect(full.rows[0].values).toMatchObject({ cpf: "000.000.001-91", role_start_date: "01/01/2020", nationality: "Brasileira", notes: "OBSERVACAO_GERAL" });
    expect(JSON.stringify(full)).not.toContain("SEGREDO_PASTORAL");
  });
  it.each([PERMISSIONS.memberRolesView, PERMISSIONS.membersViewSensitiveIdentity])("omits the protected data source without %s", async (denied) => {
    const db = database();
    const limited = { ...context, permissions: context.permissions.filter((p) => p !== denied) };
    const doc = await loadMemberReportDocument(limited, memberReportSchema.parse({ kind: "complete", format: "xlsx" }));
    expect(db.calls.some((c) => c.table === "member_roles" || c.table === "member_sensitive_identity")).toBe(false);
    if (denied === PERMISSIONS.memberRolesView) {
      expect(db.calls[0].select).not.toContain("member_roles");
      expect(doc.rows[0].values.role).toBeUndefined();
      expect(doc.rows[0].values.rg).toBe("RG-TESTE");
    } else {
      expect(db.calls[0].select).not.toContain("member_sensitive_identity");
      expect(doc.rows[0].values.rg).toBeUndefined();
      expect(doc.rows[0].values.role).toBe("Diaconisa");
    }
  });
  it.each(["simplified", "complete"] as const)("keeps two detail reads in flight and the original order for %s", async (kind) => {
    const rows = Array.from({ length: 1201 }, (_, i) => ({
      ...member, id: `m${i}`, identity: { ...member.identity as Row, member_id: `m${i}`, rg: `RG-${i}` },
    }));
    const db = database(rows);
    let pending = 0, peak = 0;
    mocks.client.mockResolvedValue({
      from(table: string) {
        const query = db.from(table);
        if (table === "member_roles" || table === "member_sensitive_identity") {
          const then = query.then;
          query.then = async (resolve) => {
            peak = Math.max(peak, ++pending);
            await new Promise<void>(done => setImmediate(done));
            pending--;
            return then(resolve);
          };
        }
        return query;
      },
    });
    const doc = await loadMemberReportDocument(context, memberReportSchema.parse({ kind, format: "xlsx" }));
    expect(peak).toBe(2);
    expect(doc.rows.map(row => row.id)).toEqual(rows.map(row => row.id));
    expect(doc.rows.at(-1)?.values.role).toBe("Diaconisa");
    if (kind === "complete") expect(doc.rows.at(-1)?.values.rg).toBe("RG-1200");
  });

  it("loads complete Excel details only for selected members, in bounded batches and in member order", async () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({
      ...member, id: `m${i}`, identity: i === 1 ? null : { ...member.identity as Row, member_id: `m${i}`, rg: `RG-${i}` },
      active_roles: i === 2 ? [] : [{ ...link, title_variant: i === 1 ? "DEFAULT" : "AUTO" }],
    }));
    const db = database([...rows, { ...member, id: "hidden", congregation_id: region }]);
    const doc = await loadMemberReportDocument(context, memberReportSchema.parse({
      kind: "complete", format: "xlsx", filters: { congregationId: congregation },
    }));
    expect(db.calls[0].select).not.toMatch(/member_sensitive_identity|member_roles|congregation_id/);
    expect(db.calls[0].filters).toContainEqual(["church_id", "eq", church]);
    for (const table of ["member_sensitive_identity", "member_roles"]) {
      const calls = db.calls.filter((c) => c.table === table);
      expect(calls.map((c) => c.filters.find(([, op]) => op === "in")?.[2])).toEqual([rows.slice(0, 100).map((r) => r.id), ["m100"]]);
      for (const call of calls) {
        expect(call.filters).toEqual(expect.arrayContaining([["church_id", "eq", church], ["deleted_at", "is", null]]));
        if (table === "member_roles") expect(call.filters).toContainEqual(["status", "eq", "ACTIVE"]);
        expect(call.select).not.toMatch(/\*|notes/);
      }
    }
    expect(doc.rows.map((r) => r.id)).toEqual(rows.map((r) => r.id));
    expect(doc.rows[1].values).toMatchObject({ cpf: "", rg: "", issuing_agency: "", role: "Diácono" });
    expect(doc.rows[2].values).toMatchObject({ rg: "RG-2", role: "", role_start_date: "" });
    expect(doc.rows[100].values).toMatchObject({ rg: "RG-100", role: "Diaconisa", role_start_date: "01/01/2020" });
    expect(db.calls.filter((c) => c.table === "roles")).toHaveLength(1);
  });
  it("keeps the filtered role on the member query and skips additional reads for empty selections", async () => {
    const db = database();
    const options = memberReportSchema.parse({ kind: "complete", format: "xlsx", filters: { roleId: role.id } });
    const doc = await loadMemberReportDocument(context, options);
    expect(db.calls[0].select).toContain("active_roles:member_roles!member_roles_member_id_fkey!inner(");
    expect(doc.rows[0].values).toMatchObject({ rg: "RG-TESTE", role: "Diaconisa" });
    expect(db.calls.some((c) => c.table === "member_roles")).toBe(false);
    const empty = database([]);
    await loadMemberReportDocument(context, memberReportSchema.parse({ kind: "complete", format: "xlsx" }));
    expect(empty.calls.map((c) => c.table)).toEqual(["members", "churches", "app_settings"]);
  });
  it.each(["member_roles", "member_sensitive_identity"] as const)("fails before rendering or auditing when %s cannot load", async (table) => {
    const db = database([member], table);
    await expect(generateMemberReportDownload(context, memberReportSchema.parse({ kind: "complete", format: "xlsx" })))
      .rejects.toThrow("MEMBER_REPORT_LOAD_FAILED");
    expect(mocks.workbook).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("keeps authorized members when congregation metadata is hidden and supports combined naturality", async () => {
    const db = database([{ ...member, congregations: null }]);
    const doc = await loadMemberReportDocument(context, simple);
    expect(doc.rows).toHaveLength(1); expect(doc.rows[0].values.congregation).toBe("Informação indisponível");
    expect(db.calls[0].select).not.toContain("congregations!inner");
    const custom = await loadMemberReportDocument(context, memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: ["natural_origin"] }));
    expect(custom.rows[0].values.natural_origin).toBe("Goiânia / GO");
  });
  it("applies text/CPF searches without the screen's 100-result cutoff", async () => {
    database(Array.from({ length: 120 }, (_, i) => ({ ...member, id: `m${i}`, identity: { ...(member.identity as Row), member_id: `m${i}` } })));
    const options = memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: [], filters: { search: "000000001" } });
    expect((await loadMemberReportDocument(context, options)).rows).toHaveLength(120);
    const noIdentity = { ...context, permissions: context.permissions.filter((p) => p !== PERMISSIONS.membersViewSensitiveIdentity) };
    expect((await loadMemberReportDocument(noIdentity, options)).rows).toHaveLength(0);
    const shortSearch = await loadMemberReportDocument(context, { ...simple, filters: { ...simple.filters, search: "An" } });
    expect(shortSearch.rows).toHaveLength(120);
    expect(shortSearch.filters).toContain("Busca aplicada");
  });
  it("applies the export limit to matching members and keeps search-only CPF off the wire", async () => {
    const unrelated = Array.from({ length: 10_001 }, (_, i) => ({ ...member, id: `m${i}`, full_name: "Outra pessoa" }));
    const db = database([member, ...unrelated]);
    const options = { ...simple, filters: { ...simple.filters, search: "Ana" } };
    expect((await loadMemberReportDocument(context, options)).rows.map((row) => row.id)).toEqual(["member-1"]);
    expect(db.calls[0].or).toContain("full_name.ilike");
    expect(db.calls[0].count).toBe("exact");
    expect(db.calls[0].select).not.toContain("identity");
  });
  it("applies regional/congregational scope and all structured filters", async () => {
    const db = database();
    await loadMemberReportDocument({ ...context, access: { ...context.access, scope: "REGION", regionId: region } }, { ...simple, filters: { ...simple.filters, congregationId: congregation, status: "ACTIVE", memberType: "MEMBER" } });
    expect(db.calls[0].filters).toEqual(expect.arrayContaining([["congregations.region_id", "eq", region], ["congregation_id", "eq", congregation], ["member_status", "eq", "ACTIVE"], ["member_type", "eq", "MEMBER"]]));
    expect((await loadMemberReportDocument({ ...context, access: { ...context.access, scope: "CONGREGATION", congregationId: "other" } }, simple)).rows).toHaveLength(0);
  });
  it("requires restore for archives and validates ministry scope before reading", async () => {
    database(); const limited = { ...context, permissions: ["members.export", "members.view_basic", "members.view_full"] };
    await expect(loadMemberReportDocument(limited, { ...simple, filters: { ...simple.filters, archived: true } })).rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED");
    await expect(loadMemberReportDocument({ ...context, access: { ...context.access, scope: "MINISTRY" } }, simple)).rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED");
    const db = database(); const ministryId = "00000000-0000-4000-8000-000000000009";
    await loadMemberReportDocument({ ...context, access: { ...context.access, scope: "MINISTRY", ministryId } }, simple);
    expect(db.calls[0].select).toContain("ministry_scope:member_ministries!");
    expect(db.calls[0].filters).toContainEqual(["ministry_scope.ministry_id", "eq", ministryId]);
  });
  it.each([[500, 1], [501, 1], [1000, 1], [1001, 2], [1998, 2], [5000, 6], [10000, 11]])(
    "keeps all %i tied names in database order with %i member reads", async (size, requests) => {
      const rows = Array.from({ length: size }, (_, i) => ({ id: `m${i}`, church_id: church, deleted_at: null, full_name: "Mesmo nome" }));
      const db = database(rows);
      const options = memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: ["email"] });
      const doc = await loadMemberReportDocument(context, options);
      expect(doc.rows.map((row) => row.id)).toEqual(rows.map((row) => row.id));
      const pages = db.calls.filter((call) => call.table === "members");
      expect(pages).toHaveLength(requests);
      expect(pages.filter((q) => q.count === "exact")).toHaveLength(1);
      expect(pages.every((q) => q.range && q.range[1] - q.range[0] < 1000)).toBe(true);
      expect(pages[0].range).toEqual([0, 999]);
      if (requests > 1) expect(pages[1].range?.[0]).toBe(999);
      expect(db.calls.some((q) => q.table === "member_sensitive_identity" || q.table === "member_roles")).toBe(false);
    },
  );
  it("fetches only requested details on subsequent pages and keeps the role filter on every page", async () => {
    const rows = Array.from({ length: 1002 }, (_, i) => ({
      ...member, id: `m${i}`, identity: { ...member.identity as Row, member_id: `m${i}`, rg: `RG-${i}` },
    }));
    const db = database(rows);
    const options = memberReportSchema.parse({ kind: "custom", format: "xlsx", fields: ["rg", "role"], filters: { roleId: role.id } });
    const doc = await loadMemberReportDocument(context, options);
    const pages = db.calls.filter((q) => q.table === "members");
    expect(pages).toHaveLength(2);
    for (const page of pages) {
      expect(page.select).toContain("member_roles_member_id_fkey!inner");
      expect(page.filters).toContainEqual(["active_roles.role_id", "eq", role.id]);
    }
    expect(pages[1].select).not.toContain("identity:");
    expect(db.calls.some((q) => q.table === "member_roles")).toBe(false);
    const identity = db.calls.find((q) => q.table === "member_sensitive_identity")!;
    expect(identity.select.split(",")).toEqual(["member_id", "church_id", "deleted_at", "rg"]);
    expect(identity.filters).toContainEqual(["member_id", "in", ["m1000", "m1001"]]);
    expect(doc.rows.at(-1)?.values).toMatchObject({ rg: "RG-1001", role: "Diaconisa" });
  });
  it("stops before rendering when later role links fail", async () => {
    const db = database(Array.from({ length: 1001 }, (_, i) => ({ ...member, id: String(i) })), "member_roles");
    await expect(generateMemberReportDownload(context, simple)).rejects.toThrow("MEMBER_REPORT_LOAD_FAILED");
    expect(mocks.pdf).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it.each(["boundary", "growth"] as const)("rejects %s on a full final page before fetching details or auditing", async (mode) => {
    const db = database(Array.from({ length: 1998 }, (_, i) => ({ ...member, id: String(i) })), mode);
    await expect(generateMemberReportDownload(context, simple)).rejects.toThrow("MEMBER_REPORT_LOAD_FAILED");
    expect(db.calls.filter((q) => q.table === "members").map((q) => q.range)).toEqual([[0, 999], [999, 1998]]);
    expect(db.calls.some((q) => q.table === "member_roles")).toBe(false);
    expect(mocks.pdf).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("never loads restricted identity or role details past the first page", async () => {
    const limited = { ...context, permissions: [PERMISSIONS.membersExport, PERMISSIONS.membersViewBasic, PERMISSIONS.membersViewFull] };
    const db = database(Array.from({ length: 1001 }, (_, i) => ({ ...member, id: String(i) })));
    const doc = await loadMemberReportDocument(limited, memberReportSchema.parse({ kind: "complete", format: "xlsx" }));
    expect(doc.rows.at(-1)?.values).not.toHaveProperty("cpf");
    expect(doc.rows.at(-1)?.values).not.toHaveProperty("role");
    expect(db.calls.some((q) => q.table === "member_roles" || q.table === "member_sensitive_identity")).toBe(false);
    for (const q of db.calls) expect(q.select).not.toMatch(/member_sensitive_identity|member_roles/);
  });
  it("reads all pages and rejects inconsistent or excessive exports", async () => {
    const many = Array.from({ length: 1001 }, (_, i) => ({ ...member, id: `m${i}` }));
    const db = database(many);
    expect((await loadMemberReportDocument(context, simple)).rows).toHaveLength(1001);
    expect(db.calls.filter((call) => call.table === "members").map((call) => call.count)).toEqual(["exact", undefined]);
    for (const mode of ["changed", "duplicate", "error"] as const) { database(many, mode); await expect(loadMemberReportDocument(context, simple)).rejects.toThrow("MEMBER_REPORT_LOAD_FAILED"); }
    database(Array.from({ length: 10001 }, (_, i) => ({ ...member, id: `m${i}` }))); await expect(loadMemberReportDocument(context, simple)).rejects.toThrow("MEMBER_REPORT_TOO_LARGE");
  });
  it("audits without personal values, fails closed and returns the selected format", async () => {
    const db = database(); const result = await generateMemberReportDownload(context, { ...simple, format: "xlsx" });
    expect(result.contentType).toContain("spreadsheetml"); expect(result.fileName).toBe("lista-membros-simplificada.xlsx");
    expect(db.rpc).toHaveBeenCalledWith("log_audit", expect.objectContaining({ p_action: "EXPORT_MEMBER_REPORT", p_church_id: church }));
    expect(JSON.stringify(db.rpc.mock.calls)).not.toMatch(/Ana de Teste|11999998888|00000000191/);
    database([member], "audit"); await expect(generateMemberReportDownload(context, simple)).rejects.toThrow("MEMBER_REPORT_AUDIT_FAILED");
  });
});
