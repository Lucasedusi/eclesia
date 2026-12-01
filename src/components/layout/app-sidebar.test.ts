import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeProvider } from "styled-components";
import { expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { theme } from "@/styles/theme";
import { AppSidebar } from "./app-sidebar";
import { MobileNavigation } from "./mobile-navigation";
import { MobileProfileAreas } from "./mobile-profile-areas";
import { AppHeader } from "./app-header";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/modules/auth/actions/auth.actions", () => ({
  logoutAction: vi.fn(),
  switchChurchAction: vi.fn(),
}));

const context: AuthContext = {
  profile: { id: "user", fullName: "Ana Costa", displayName: "Ana", email: "", avatarUrl: null, status: "ACTIVE" },
  church: { id: "church", name: "Igreja do Centro", logoUrl: null },
  access: { id: "access", churchId: "church", role: "ADMIN", scope: "CHURCH", status: "ACTIVE", regionId: null, congregationId: null, ministryId: null },
  accesses: [],
  availableChurches: [],
  permissions: Object.values(PERMISSIONS),
};

function sidebar(props: Partial<Parameters<typeof AppSidebar>[0]> = {}) {
  return renderToStaticMarkup(createElement(ThemeProvider, { theme },
    createElement(AppSidebar, { authContext: context, ...props }),
  ));
}

it.each([{}, { collapsed: true }])("exibe a igreja e os atalhos disponíveis na sidebar (%j)", (props) => {
  const html = sidebar(props);
  const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
  expect(footer).toContain(context.church.name);
  expect(footer).toContain('aria-label="Sair do sistema"');
  expect(footer).not.toContain(">AC<");
  expect(html).not.toContain(">Ana<");
  for (const path of ["/relatorios", "/notificacoes", "/design-system", "/suporte"]) {
    expect(html).not.toContain(`href="${path}"`);
  }
  expect(html).toContain('href="/membros"');
  expect(html).toContain('href="/configuracoes"');
});

it.each([true, false])("respeita a permissão de configurações no menu do perfil (%s)", (allowed) => {
  const authContext = { ...context, permissions: allowed ? [PERMISSIONS.settingsView] : [] };
  const html = renderToStaticMarkup(createElement(ThemeProvider, { theme },
    createElement(AppHeader, { authContext }),
  ));
  const links = Array.from(html.matchAll(/<a\b[^>]*href="([^"]+)"/g), (match) => match[1]);
  expect(links).toEqual(allowed ? ["/perfil", "/configuracoes"] : ["/perfil"]);
});

it.each([true, false])("oferece o sino apenas para quem pode consultar aniversariantes (%s)", (allowed) => {
  const authContext = { ...context, permissions: allowed ? [PERMISSIONS.membersViewBasic] : [] };
  const html = renderToStaticMarkup(createElement(ThemeProvider, { theme }, createElement(AppHeader, { authContext })));
  expect(html.includes('aria-label="Notificações"')).toBe(allowed);
  expect(html).not.toMatch(/aria-label="(?:Alternar tema|Mensagens)"/);
});

it("exibe apenas a navegação autorizada quando o menu do sistema fica vazio", () => {
  const html = sidebar({ authContext: { ...context, permissions: [PERMISSIONS.membersViewBasic] } });
  expect(html).toContain('href="/membros"');
  expect(html).not.toContain('href="/configuracoes"');
  expect(html).not.toContain('aria-label="Menu do sistema"');
});

it("oferece os destinos móveis permitidos e restringe Documentos ao administrador do campo", () => {
  const authContext = { ...context, permissions: [PERMISSIONS.membersViewBasic, PERMISSIONS.documentsView] };
  const bar = renderToStaticMarkup(createElement(MobileNavigation, { authContext }));
  expect(Array.from(bar.matchAll(/href="([^"]+)"/g), match => match[1])).toEqual(["/membros", "/perfil"]);
  expect(renderToStaticMarkup(createElement(MobileProfileAreas, { authContext }))).toContain('href="/documentos"');
  expect(renderToStaticMarkup(createElement(MobileProfileAreas, { authContext: {
    ...authContext, access: { ...context.access, scope: "CONGREGATION" },
  } }))).toBe("");
});
