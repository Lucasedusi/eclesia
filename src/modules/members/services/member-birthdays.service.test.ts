import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { birthdayFiltersSchema } from "../validations/member-birthdays";
import { birthdayMember, birthdayQuery, readBirthdayBatch } from "./member-birthdays.service";

vi.mock("server-only", () => ({}));
const context = {
  church: { id: "church" }, access: { scope: "CONGREGATION", congregationId: "local" },
  permissions: [PERMISSIONS.membersViewBasic],
} as AuthContext;
const filters = birthdayFiltersSchema.parse({});
function database() {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response("[]", { headers: { "content-type": "application/json", "content-range": "*/0" } }));
  return { fetch, client: createClient("http://localhost:54321", "test", { global: { fetch } }) };
}

describe("birthday list and report query", () => {
  it("restricts both fields and records with basic access, even with a different congregation filter", async () => {
    const db = database();
    await birthdayQuery(db.client, context, { ...filters, congregationId: "another" }, [[229, 229]]).range(0, 19);
    const query = new URL(String(db.fetch.mock.calls[0][0])).searchParams;
    expect(query.get("church_id")).toBe("eq.church");
    expect(query.getAll("congregation_id")).toEqual(["eq.local", "eq.another"]);
    expect(query.get("member_type")).toBe("in.(MEMBER,CHILD)");
    expect(query.get("member_status")).toBe("eq.ACTIVE");
    expect(query.get("deleted_at")).toBe("is.null");
    expect(query.getAll("birthday_mmdd")).toEqual(["not.is.null", "gte.229", "lte.229"]);
    expect(query.get("select")).not.toMatch(/whatsapp|active_roles|congregations|notes|cpf/);
    expect(query.get("order")).toBe("birthday_mmdd.asc,full_name.asc,id.asc");
  });

  it.each(["CHURCH", "REGION", "CONGREGATION", "MINISTRY"] as const)("counts only today's eligible members in %s without returning rows", async (scope) => {
    const db = database();
    const access = { ...context.access, scope, regionId: "r", ministryId: "m" };
    const permissions = Object.values(PERMISSIONS);
    await birthdayQuery(db.client, { ...context, access, permissions }, filters, [[1112, 1112]], "count");
    const [url, init] = db.fetch.mock.calls[0];
    const params = new URL(String(url)).searchParams;
    expect(init?.method).toBe("HEAD");
    expect(params.get("select")).not.toMatch(/full_name|birth_date|whatsapp/);
    expect(params.get("church_id")).toBe("eq.church");
    expect(params.get("member_type")).toBe("in.(MEMBER,CHILD)");
    expect(params.get("member_status")).toBe("eq.ACTIVE");
    expect(params.getAll("birthday_mmdd")).toEqual(["not.is.null", "gte.1112", "lte.1112"]);
    if (scope === "REGION") expect(params.get("congregations.region_id")).toBe("eq.r");
    if (scope === "CONGREGATION") expect(params.get("congregation_id")).toBe("eq.local");
    if (scope === "MINISTRY") expect(params.get("membership.ministry_id")).toBe("eq.m");
  });

  it.each([
    [[], "id,full_name"],
    [[PERMISSIONS.organizationView], "id,full_name,congregations(name)"],
    [[PERMISSIONS.membersViewFull], "id,full_name,whatsapp"],
    [[PERMISSIONS.membersViewFull, PERMISSIONS.organizationView], "id,full_name,congregations(name),whatsapp"],
  ] as const)("restricts notification details to authorized fields (%j)", async (extra, expected) => {
    const db = database();
    const permissions = [PERMISSIONS.membersViewBasic, ...extra];
    await birthdayQuery(db.client, { ...context, permissions }, filters, [[1112, 1112]], "notification");
    const params = new URL(String(db.fetch.mock.calls[0][0])).searchParams;
    expect(params.get("select")).toBe(expected);
    expect(params.get("church_id")).toBe("eq.church");
    expect(params.get("congregation_id")).toBe("eq.local");
    expect(params.getAll("birthday_mmdd")).toEqual(["not.is.null", "gte.1112", "lte.1112"]);
  });

  it.each([true, false])("keeps dashboard records scoped and selects WhatsApp only with full access (%s)", async (allowContact) => {
    for (const scope of ["CHURCH", "CONGREGATION"] as const) {
      const db = database();
      const access = { ...context.access, scope };
      const permissions = [PERMISSIONS.membersViewBasic, PERMISSIONS.organizationView, ...(allowContact ? [PERMISSIONS.membersViewFull] : [])];
      await readBirthdayBatch(db.client, { ...context, access, permissions },
        filters, [[101, 101]], 0, 19, "dashboard");
      const params = new URL(String(db.fetch.mock.calls[0][0])).searchParams;
      const fields = ["id", "full_name", "birthday_mmdd"];
      if (scope === "CHURCH") fields.push("congregations(name)");
      if (allowContact) fields.push("whatsapp");
      expect(params.get("select")?.split(",").sort()).toEqual(fields.sort());
      expect(params.get("church_id")).toBe("eq.church");
      if (scope === "CONGREGATION") expect(params.get("congregation_id")).toBe("eq.local");
    }
  });

  it.each([
    [228, "in.(225,226,227,228,301,302,303)"],
    [229, "in.(225,226,227,228,229,301,302)"],
  ] as const)("reads a week ending February on %i in one request with the original search and offset", async (last, days) => {
    const db = database();
    await readBirthdayBatch(db.client, context, { ...filters, period: "week", search: "Ana" },
      [[225, last], [301, last === 228 ? 303 : 302]], 20, 39);
    expect(db.fetch).toHaveBeenCalledTimes(1);
    const params = new URL(String(db.fetch.mock.calls[0][0])).searchParams;
    expect(params.getAll("birthday_mmdd")).toEqual(["not.is.null", days]);
    expect(params.get("or")).toContain("Ana");
    expect(params.get("offset")).toBe("20");
    expect(params.get("limit")).toBe("20");
  });

  it("limits only the nested links to the latest visible role, keeping members without roles", async () => {
    const db = database();
    await readBirthdayBatch(db.client, { ...context, permissions: Object.values(PERMISSIONS) }, filters, [], 0, 19);
    const params = new URL(String(db.fetch.mock.calls[0][0])).searchParams;
    expect(params.get("active_roles.limit")).toBe("1");
    expect(params.get("active_roles.order")).toBe("start_date.desc,id.asc");
    expect(params.get("active_roles.roles.deleted_at")).toBe("is.null");
    expect(params.get("select")).toContain("member_roles!member_roles_member_id_fkey(title_variant,roles!member_roles_role_id_fkey!inner(");
    expect(params.get("limit")).toBe("20");
  });

  it.each([
    [0, 1, ["Dec 30", "Dec 31"]],
    [1, 2, ["Dec 31", "Jan 01"]],
    [2, 3, ["Jan 01", "Jan 02"]],
    [0, 499, ["Dec 30", "Dec 31", "Jan 01", "Jan 02"]],
  ] as const)("paginates the week across the new year from %i to %i", async (start, end, expected) => {
    const db = database();
    db.fetch.mockImplementation(async (url) => {
      const query = new URL(String(url)).searchParams;
      const names = query.getAll("birthday_mmdd").includes("gte.1227") ? ["Dec 30", "Dec 31"] : ["Jan 01", "Jan 02"];
      const offset = Number(query.get("offset"));
      const limit = Number(query.get("limit"));
      const rows = names.slice(offset, offset + limit).map((full_name) => ({ full_name }));
      return new Response(JSON.stringify(rows), { headers: { "content-range": `*/${names.length}` } });
    });
    const response = await readBirthdayBatch(db.client, context, filters, [[1227, 1231], [101, 102]], start, end);
    expect(response.error).toBeNull();
    expect(response.count).toBe(4);
    expect(response.data?.map((row) => row.full_name)).toEqual(expected);
    if (start === 0) expect(db.fetch).toHaveBeenCalledTimes(2);
  });

  it("fails closed for missing scope or permission", () => {
    for (const access of [{ scope: "REGION" }, { scope: "CONGREGATION" }, { scope: "MINISTRY", ministryId: "m" }]) {
      expect(() => birthdayQuery(database().client, { ...context, access: access as AuthContext["access"] }, filters, [])).toThrow("MEMBER_REPORT_PERMISSION_DENIED");
    }
    expect(() => birthdayQuery(database().client, { ...context, permissions: [] }, filters, [])).toThrow("MEMBER_REPORT_PERMISSION_DENIED");
  });

  it("displays the current feminine title and suppresses invalid WhatsApp numbers", () => {
    const row = {
      id: "1", full_name: "Ana", member_code: "0001", birth_date: "2000-02-29", congregations: null, gender: "FEMALE",
      active_roles: [{ title_variant: "AUTO", roles: { name: "Diácono", female_name: "Diaconisa" } }],
    };
    expect(birthdayMember({ ...row, whatsapp: "123" })).toMatchObject({ role: "Diaconisa", whatsapp: null });
    expect(birthdayMember({ ...row, whatsapp: "5511999998888" }).whatsapp).toBe("(11) 99999-8888");
  });
});
