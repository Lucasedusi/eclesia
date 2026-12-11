import { createElement, type ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import DashboardLayout from "@/app/(authenticated)/(dashboard)/layout";
import DashboardPage from "@/app/(authenticated)/(dashboard)/page";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { getDashboardBirthdays } from "./services/dashboard.service";

const { rpc, authorize } = vi.hoisted(() => ({ rpc: vi.fn(), authorize: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: authorize }));
vi.mock("@/components/ui/page-header", () => ({ PageHeader: () => "Dashboard" }));
vi.mock("./components/birthday-period", () => ({ BirthdayPeriod: ({ children }: { children: ReactNode }) => children }));

const churchId = "10d47cbf-7283-4cf3-b15f-4afb28e30daf";
const context = {
  church: { id: churchId, name: "Campo" },
  access: { id: "28ec5617-1b01-4482-9a5d-f1aae7d8aaeb", role: "ADMIN", scope: "CHURCH", status: "ACTIVE", churchId, congregationId: null },
  permissions: [PERMISSIONS.dashboardView, PERMISSIONS.membersViewBasic, PERMISSIONS.membersViewFull, PERMISSIONS.organizationView],
} as AuthContext;
const scope = { count: 1, data: [{ id: churchId, full_name: "Teste", birthday_mmdd: 101, whatsapp: null, congregation: null }], church_id: churchId, congregation_id: null, is_field: true, view_contact: false, view_organization: false };

beforeEach(() => {
  rpc.mockReset();
  authorize.mockReset().mockResolvedValue(context);
});

function birthdayPage() {
  return createElement(DashboardPage, { searchParams: Promise.resolve({ period: "week" }) });
}

async function html(element: ReactNode) {
  const stream = await renderToReadableStream(element);
  await stream.allReady;
  return new Response(stream).text();
}

it("mantém os aniversariantes quando a consulta de indicadores falha", async () => {
  rpc.mockImplementation((name: string) => name === "get_dashboard_member_summary"
    ? Promise.resolve({ data: null, error: { code: "57014" } })
    : Promise.resolve({ data: scope, error: null }));
  const output = await html(DashboardLayout({ children: birthdayPage() }));
  expect(output).toContain("Não foi possível carregar os indicadores");
  expect(output).toContain("Aniversariantes do período");
});

it("a página de período exige o escopo atual sem consultar o resumo", async () => {
  rpc.mockReturnValue(Promise.resolve({ data: scope, error: null }));
  expect(await html(birthdayPage())).toContain("Aniversariantes do período");
  expect(authorize).toHaveBeenCalledWith(PERMISSIONS.dashboardView);
  expect(rpc).toHaveBeenCalledExactlyOnceWith("get_dashboard_birthday_page", {
    p_access_id: context.access.id, p_church_id: churchId, p_page: 1, p_days: expect.any(Array),
  });
  expect(rpc.mock.calls[0][1].p_days).toHaveLength(7);
  expect(await getDashboardBirthdays(context, [[1231,1231],[101,102]], 2))
    .toMatchObject({ showContact: false, showCongregation: false });
  expect(rpc.mock.calls[1][1]).toMatchObject({ p_days: [1231,101,102], p_page: 2 });
});

it.each([null, { ...scope, church_id: "f7e6416c-91fd-4e4c-b012-2f3debe0638e" }])(
  "omite os aniversários quando o escopo está indisponível ou mudou", async data => {
    rpc.mockReturnValue(Promise.resolve({ data, error: null }));
    expect(await html(birthdayPage())).not.toContain("Aniversariantes do período");
  },
);

it.each([true, false])("respeita a permissão de contato e o escopo local (%s)", async allowed => {
  const local = { ...context, access: { ...context.access, role: "SECRETARY", scope: "CONGREGATION", congregationId: churchId },
    permissions: allowed ? context.permissions : context.permissions.filter(p => p !== PERMISSIONS.membersViewFull) } as AuthContext;
  rpc.mockResolvedValue({ data: { ...scope, is_field: false, congregation_id: churchId, view_contact: true, view_organization: true,
    data: [{ ...scope.data[0], whatsapp: "teste", congregation: "Oculta" }] }, error: null });
  expect(await getDashboardBirthdays(local, [[101,101]], 1)).toMatchObject({
    showContact: allowed, showCongregation: false, data: [{ whatsapp: allowed ? "teste" : null, congregation: null }],
  });
});

it("mantém os indicadores disponíveis se os aniversários falharem", async () => {
  rpc.mockImplementation(async name => name === "get_dashboard_member_summary"
    ? { data: null, error: null } : { data: null, error: { code: "57014" } });
  const output = await html(DashboardLayout({ children: birthdayPage() }));
  expect(output).toContain("Seu perfil não possui indicadores");
  expect(output).toContain("Não foi possível carregar os aniversariantes");
});
