import { canAccessNavigationItem, mobileNavigation } from "@/constants/navigation";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeProvider } from "styled-components";
import { expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { theme } from "@/styles/theme";
import { AppSidebar } from "./app-sidebar";
import { MobileNavigation } from "./mobile-navigation";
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

it.each([
  ["Igreja do Centro", "church-logos/centro.png"],
  ["Igreja da Comunidade do Jardim das Oliveiras", "church-logos/oliveiras.png"],
  ["Igreja sem logotipo", null],
])("mantém a marca do Eklesias separada da instituição %s", (name, logoUrl) => {
  const church = { ...context.church, name, logoUrl };
  const html = sidebar({ authContext: { ...context, church } });
  const header = html.slice(0, html.indexOf("<nav"));
  expect(header).toContain('src="/identidade/v1-1/marca/eklesias-b3-branco.svg"');
  expect(header).toContain('alt=""');
  expect(header).toMatch(/<h1[^>]*>Eklesias<\/h1>/);
  expect(header).not.toContain(name);
  expect(html.slice(html.indexOf("<footer"))).toContain(name);
  if (logoUrl) expect(html).not.toContain(logoUrl);
});

it("exibe a igreja e os atalhos disponíveis na sidebar", () => {
  const html = sidebar();
  const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
  expect(footer).toContain(context.church.name);
  expect(footer).toContain('aria-label="Sair do sistema"');
  expect(footer).not.toContain(">AC<");
  expect(html).not.toContain(">Ana<");
  for (const path of ["/relatorios", "/notificacoes", "/design-system", "/suporte"]) {
    expect(html).not.toContain(`href="${path}"`);
  }
  expect(html).toContain('href="/membros"');
  expect(html).toContain('href="/estrutura-eclesiastica/regionais"');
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

it.each([true, false])("mantém o menu do perfil sem o sino com ou sem acesso aos aniversariantes (%s)", (allowed) => {
  const authContext = { ...context, permissions: allowed ? [PERMISSIONS.membersViewBasic] : [] };
  const html = renderToStaticMarkup(createElement(ThemeProvider, { theme }, createElement(AppHeader, { authContext })));
  expect(html).toContain('aria-label="Menu do perfil"');
  expect(html.includes('aria-label="Pesquisar membros"')).toBe(allowed);
  expect(html).not.toContain('aria-label="Notificações');
  expect(html).not.toMatch(/aria-label="(?:Alternar tema|Mensagens)"/);
});

it("exibe apenas a navegação autorizada quando o menu do sistema fica vazio", () => {
  const html = sidebar({ authContext: { ...context, permissions: [PERMISSIONS.membersViewBasic] } });
  expect(html).toContain('href="/membros"');
  expect(html).not.toContain('href="/configuracoes"');
  expect(html).not.toContain('aria-label="Menu do sistema"');
});

it.each([
  ["ADMIN", "CHURCH", true, true],
  ["ADMIN", "CHURCH", false, false],
  ["ADMIN", "CONGREGATION", true, false],
  ["SECRETARY", "CHURCH", true, false],
] as const)("oferece Patrimônio apenas na lateral do desktop autorizado (%s, %s, permissão = %s)", (role, scope, granted, visible) => {
  const authContext = {
    ...context, access: { ...context.access, role, scope },
    permissions: granted ? [PERMISSIONS.assetsView] : [],
  };
  const menu = renderToStaticMarkup(createElement(ThemeProvider, { theme }, createElement(AppHeader, { authContext })));
  expect(sidebar({ authContext }).includes('href="/patrimonio"')).toBe(visible);
  expect(menu).not.toContain('href="/patrimonio"');
  expect(mobileNavigation.some(item => item.href === "/patrimonio")).toBe(false);
});

it("oferece apenas os destinos móveis permitidos", () => {
  const authContext = { ...context, permissions: [PERMISSIONS.membersViewBasic, PERMISSIONS.documentsView] };
  const bar = renderToStaticMarkup(createElement(MobileNavigation, { hrefs: mobileNavigation.filter(item => canAccessNavigationItem(authContext, item)).map(item => item.href), pathname: "/", navigate: vi.fn() }));
  expect(Array.from(bar.matchAll(/href="([^"]+)"/g), match => match[1])).toEqual(["/membros", "/perfil"]);
});
