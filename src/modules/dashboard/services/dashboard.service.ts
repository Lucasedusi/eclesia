import "server-only";
import { z } from "zod";
import { getRenderClient } from "@/lib/supabase/render-client";
import { measureServerOperation } from "@/lib/performance/server-performance";
import type { BirthdayRange } from "@/modules/members/validations/member-birthdays";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { dashboardAudience } from "../dashboard";

const count = z.number().int().nonnegative();
const ranking = z.array(z.object({ id: z.uuid(), name: z.string(), count })).nullable();
const summary = z.object({
  total: count, male: count, female: count,
  congregationName: z.string().nullable(), congregations: ranking, regions: ranking, roles: ranking,
  fieldRoles: ranking,
});
export type DashboardSummary = z.infer<typeof summary>;

export async function getDashboardSummary(context: AuthContext) {
  if (!dashboardAudience(context)) return null;
  const client = await getRenderClient();
  const { data, error } = await measureServerOperation("dashboard.summary", () =>
    client.rpc("get_dashboard_member_summary", { p_access_id: context.access.id }), { route: "/", supabaseCalls: 1 });
  if (error) throw new Error("Não foi possível carregar o resumo do Dashboard.");
  return summary.nullable().parse(data);
}

const birthdayPage = z.object({
  church_id: z.uuid(),
  congregation_id: z.uuid().nullable(),
  is_field: z.boolean(),
  view_organization: z.boolean(),
  view_contact: z.boolean(),
  count,
  data: z.array(z.object({
    id: z.uuid(), full_name: z.string(), birthday_mmdd: z.number().int(),
    whatsapp: z.string().nullable(), congregation: z.string().nullable(),
  })).max(20),
});

export async function getDashboardBirthdays(context: AuthContext, ranges: BirthdayRange[], page: number) {
  const audience = dashboardAudience(context);
  if (!audience) return null;
  const days = ranges.flatMap(([start, end]) => Array.from({ length: end - start + 1 }, (_, i) => start + i));
  const client = await getRenderClient();
  const { data, error } = await measureServerOperation("members.birthdays.dashboard", () =>
    client.rpc("get_dashboard_birthday_page", {
      p_church_id: context.church.id, p_access_id: context.access.id, p_days: days, p_page: page,
    }), { route: "/", supabaseCalls: 1 });
  if (error) throw new Error("Não foi possível carregar os aniversariantes.");
  const result = birthdayPage.nullable().parse(data);
  if (!result || result.church_id !== context.church.id || result.is_field !== (audience === "field") ||
      result.congregation_id !== context.access.congregationId) return null;

  const showContact = result.view_contact && context.permissions.includes(PERMISSIONS.membersViewFull);
  const showCongregation = result.is_field && result.view_organization && context.permissions.includes(PERMISSIONS.organizationView);
  return {
    showContact, showCongregation, count: result.count,
    data: result.data.map(row => ({
      ...row, whatsapp: showContact ? row.whatsapp : null, congregation: showCongregation ? row.congregation : null,
    })),
  };
}
