import { createElement, type ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import MemberBirthdaysPage from "@/app/(authenticated)/membros/aniversariantes/page";

const { options, controls, access } = vi.hoisted(() => ({ options: vi.fn(), controls: vi.fn(), access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: access }));
vi.mock("../services/member.service", () => ({ getMemberCapabilities: () => ({ viewFull: false, viewRoles: false }) }));
vi.mock("../services/member-birthdays.service", () => ({
  BIRTHDAY_PAGE_SIZE: 20, birthdayCongregations: options,
  listBirthdays: async () => ({ total: 1, items: [{}], outOfRange: false }),
}));
vi.mock("./birthday-controls", () => ({
  BirthdayControls: ({ congregations, children }: { congregations: unknown; children: ReactNode }) => {
    controls(congregations);
    return children;
  },
}));
vi.mock("./birthday-list", () => ({ BirthdayList: () => "Lista pronta" }));
vi.mock("./member-list-tabs", () => ({ MemberListTabs: () => null }));
vi.mock("./members.styles", () => ({ Panel: "section" }));
vi.mock("@/components/ui/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/ui/administrative-skeleton", () => ({ MemberBirthdayPanelSkeleton: () => "Aguarde" }));

it("entrega a lista sem esperar pelas opções e isola uma falha posterior dos filtros", async () => {
  access.mockResolvedValue({ access: { id: "local" }, permissions: [PERMISSIONS.membersViewBasic, PERMISSIONS.organizationView] });
  const gate = Promise.withResolvers<never[]>();
  options.mockReturnValueOnce(gate.promise);
  const stream = await renderToReadableStream(createElement(MemberBirthdaysPage, { searchParams: Promise.resolve({}) }));
  try {
    await vi.waitFor(() => expect(controls).toHaveBeenCalledWith(expect.any(Promise)));
    gate.reject(new Error("provider-detail"));
    await expect(controls.mock.calls[0][0]).resolves.toBeNull();
    await stream.allReady;
    expect(await new Response(stream).text()).toContain("Lista pronta");
  } finally { gate.resolve([]); }
});

it("não inicia a consulta nem oferece seletores sem permissão de estrutura", async () => {
  options.mockClear();
  controls.mockClear();
  access.mockResolvedValue({ access: { id: "local" }, permissions: [PERMISSIONS.membersViewBasic] });
  const stream = await renderToReadableStream(createElement(MemberBirthdaysPage, { searchParams: Promise.resolve({}) }));
  await stream.allReady;
  expect(options).not.toHaveBeenCalled();
  expect(controls).toHaveBeenCalledWith(null);
  expect(await new Response(stream).text()).toContain("Lista pronta");
});
