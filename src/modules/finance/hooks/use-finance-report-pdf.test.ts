import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { useFinanceReportPdf } from "./use-finance-report-pdf";

vi.mock("../components/finance-shell", () => ({
  useFinanceNavigation: () => ({ isPending: false }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

// Exercise two activations of a single render, before the disabled button takes effect.
function reportActions() {
  let actions!: ReturnType<typeof useFinanceReportPdf>;
  function Probe() {
    actions = useFinanceReportPdf({ type: "DAILY" }, "relatorio.pdf");
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return actions;
}

it("keeps one PDF request in flight and allows retry after failure", async () => {
  const open = vi.fn(() => null);
  const request = vi.fn(async () => new Response("{}", { status: 500 }));
  vi.stubGlobal("window", { open });
  vi.stubGlobal("fetch", request);
  const report = reportActions();
  await Promise.all([report.generate(), report.generate()]);
  expect(request).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledTimes(1);
  await report.generate();
  expect(request).toHaveBeenCalledTimes(2);
});

it("releases a cancelled request immediately when the filters change", async () => {
  const signals: AbortSignal[] = [];
  vi.stubGlobal("window", { open: () => null });
  vi.stubGlobal("fetch", async (_url: string, options: { signal: AbortSignal }) => {
    signals.push(options.signal);
    return new Response("{}", { status: 500 });
  });
  const report = reportActions();
  const first = report.generate();
  report.invalidate();
  const next = report.generate();
  await Promise.all([first, next]);
  expect(signals.map((s) => s.aborted)).toEqual([true, false]);
});
