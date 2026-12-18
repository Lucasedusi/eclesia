import { afterEach, expect, it, vi } from "vitest";
import { useReportWebVitals } from "next/web-vitals";
import { WebVitals } from "./web-vitals";

vi.mock("next/web-vitals", () => ({ useReportWebVitals: vi.fn() }));
afterEach(() => { vi.unstubAllGlobals(); });

it("envia apenas o modelo da página, sem identificador nem referência do navegador", () => {
  const request = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("fetch", request);
  const location = { pathname: "/convite/marcador" };
  vi.stubGlobal("window", { location });
  WebVitals();
  const [report] = vi.mocked(useReportWebVitals).mock.lastCall!;
  const metric = { id: "marcador", name: "LCP", value: 1 } as Parameters<typeof report>[0];
  report(metric);
  expect(request).toHaveBeenCalledWith("/api/telemetry/web-vitals", expect.objectContaining({
    referrerPolicy: "no-referrer", redirect: "error", keepalive: true,
  }));
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    name: "LCP", value: 1, route: "/convite/[token]", entryKind: "first-entry",
  });
  location.pathname = "/desconhecida/marcador";
  report(metric);
  expect(request).toHaveBeenCalledTimes(1);
});
