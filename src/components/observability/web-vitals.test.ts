import { afterEach, expect, it, vi } from "vitest";
import { useReportWebVitals } from "next/web-vitals";
import { WebVitals } from "./web-vitals";

vi.mock("next/web-vitals", () => ({ useReportWebVitals: vi.fn() }));
afterEach(() => { vi.unstubAllGlobals(); });

it("remove o código do convite antes de transmitir a métrica", async () => {
  const sendBeacon = vi.fn<(_url: string, body: Blob) => boolean>(() => true);
  vi.stubGlobal("navigator", { sendBeacon });
  vi.stubGlobal("window", { location: { pathname: "/convite/codigo-local" } });
  WebVitals();
  const [report] = vi.mocked(useReportWebVitals).mock.lastCall!;
  report({ name: "LCP", value: 1 } as Parameters<typeof report>[0]);
  const [, body] = sendBeacon.mock.calls[0];
  expect(JSON.parse(await body.text()).route).toBe("/convite/[token]");
});
