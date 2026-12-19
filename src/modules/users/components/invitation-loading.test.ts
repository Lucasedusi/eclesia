import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeProvider } from "styled-components";
import { expect, it, vi } from "vitest";
import { theme } from "@/styles/theme";
import InvitationPage from "@/app/convite/[token]/page";

vi.mock("../services/invitation.service", () => ({}));
vi.mock("./invitation-accept", () => ({ InvitationAccept: () => null }));

it("mostra o estado de validação e a estrutura do formulário antes de carregar o convite", () => {
  const page = InvitationPage({ params: Promise.resolve({ token: "teste" }) });
  const html = renderToStaticMarkup(createElement(ThemeProvider, { theme }, page.props.fallback));
  expect(html).toContain('role="status"');
  expect(html).toContain("Validando convite");
  expect(html).toContain('src="/identidade/v1-1/marca/eklesias-b3-azul.svg"');
  expect(html).toContain("Eklesias - Gestão de Igrejas");
  expect(html).toContain("app-skeleton-block");
  expect(html).not.toContain("<input");
});
