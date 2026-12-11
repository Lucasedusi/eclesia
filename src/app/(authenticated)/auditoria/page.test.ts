import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeProvider } from "styled-components";
import { expect, it, vi } from "vitest";
import { theme } from "@/styles/theme";
import AuditPage from "./page";

const { logs } = vi.hoisted(() => ({ logs: vi.fn() }));
vi.mock("@/modules/audit/services/audit.service", () => ({ AUDIT_PAGE_SIZE: 20, getAuditLogs: logs }));

const cursor = "2026-12-10T17:04:51.123456+00:00_11111111-aaaa-4444-8888-000000000001";
async function render(result: unknown) {
  logs.mockResolvedValueOnce(result);
  const page = await AuditPage({ searchParams: Promise.resolve({ antes: cursor }) });
  return renderToStaticMarkup(createElement(ThemeProvider, { theme }, page));
}

it("renders paginated HTML with the timestamp offset intact in both links", async () => {
  const entry = { id: "log", actor: "Responsável", severity: "INFO", createdAt: "2026-12-10T17:04:51Z", description: "Ação fictícia" };
  const html = await render({ items: [entry], previous: cursor, next: cursor, hasCursor: true });
  expect(logs).toHaveBeenCalledWith({ antes: cursor });
  expect(html).toContain('aria-label="Páginas de auditoria"');
  expect(html).toContain(`href="/auditoria?antes=${encodeURIComponent(cursor)}#registros"`);
  expect(html).toContain(`href="/auditoria?depois=${encodeURIComponent(cursor)}#registros"`);
  expect(html).toContain("1 registro nesta página");
});

it("distinguishes an empty log, an expired page and an unavailable service", async () => {
  expect(await render({ items: [], hasCursor: false })).toContain("Nenhuma ação de auditoria registrada.");
  const stale = await render({ items: [], hasCursor: true });
  expect(stale).toContain("Ver registros mais recentes");
  expect(stale).toContain('href="/auditoria"');
  const error = await render(null);
  expect(error).toContain('role="alert"');
  expect(error).not.toContain("Nenhuma ação de auditoria registrada.");
});
