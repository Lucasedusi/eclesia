import { createElement } from "react";
import { renderToReadableStream } from "react-dom/server";
import { ThemeProvider } from "styled-components";
import { expect, it, vi } from "vitest";
import { theme } from "@/styles/theme";
import { getCachedInitialRegistrationAvailability } from "@/modules/auth/services/initial-registration.service";
import LoginPage from "./page";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ has: () => true }) }));
vi.mock("@/modules/auth/actions/auth.actions", () => ({ loginAction: vi.fn() }));
vi.mock("@/modules/auth/services/initial-registration.service", () => ({
  getCachedInitialRegistrationAvailability: vi.fn(),
}));

it.each(["aberto", "fechado", "indisponível"])("entrega o formulário antes de saber que o cadastro está %s", async status => {
  const availability = Promise.withResolvers<{ available: boolean; hasChurch: boolean }>();
  vi.mocked(getCachedInitialRegistrationAvailability).mockReturnValue(availability.promise);
  const stream = await renderToReadableStream(createElement(ThemeProvider, { theme },
    createElement(LoginPage, { searchParams: Promise.resolve({ etapa: "entrar" }) })));
  let html = "";
  const finished = stream.pipeThrough(new TextDecoderStream()).pipeTo(new WritableStream({
    write: chunk => { html += chunk; },
  }));
  try {
    await vi.waitFor(() => expect(html).toContain('name="password"'));
    expect(html).toContain('name="email"');
    expect(html).not.toContain("Criar primeira conta");
  } finally {
    if (status === "indisponível") availability.reject(new Error("INITIAL_REGISTRATION_CHECK_FAILED"));
    else availability.resolve({ available: status === "aberto", hasChurch: status === "fechado" });
    await finished;
  }
  expect(html.includes("Criar primeira conta")).toBe(status === "aberto");
});
