import { createReceiptPrinter } from "../utils/finance-thermal-print";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "styled-components";
import { theme } from "@/styles/theme";
import { FinanceShell } from "./finance-shell";
import { FinanceEntryConfirmation } from "./finance-entry-confirmation";
import { FinanceEntryForm } from "./finance-entry-form";

vi.mock("../actions/finance-recovery.actions", () => ({
  checkFinanceOperation: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/financeiro/lancamentos",
  useSearchParams: () => new URLSearchParams("unidade=unit-1&mes=2026-10"),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("../actions/finance-command.actions", () => ({
  submitFinanceCommand: () => Promise.resolve({ ok: false }),
}));
vi.mock("../actions/finance-contributor.actions", () => ({
  searchFinanceContributorsAction: () => Promise.resolve({ ok: true, data: [] }),
}));
vi.mock("../actions/finance-digital-receipt.actions", () => ({
  createFinanceDigitalReceiptLinkAction: vi.fn(),
}));
vi.mock("../actions/finance-document.actions", () => ({
  uploadFinanceDocumentAction: () => Promise.resolve({ ok: false }),
  deleteFinanceDocumentAction: () => Promise.resolve({ ok: false }),
}));

const capabilities = {
  view: true,
  create: true,
  update: true,
  cancel: true,
  transfer: true,
  generateStatement: true,
  manageSettings: true,
  lookupContributors: true,
};

function renderEntry(direction: "INCOME" | "EXPENSE" = "INCOME", guided = false) {
  return renderToStaticMarkup(
    createElement(
      FinanceShell,
      {
        context: {
          name: "Teste Local",
          churchName: "Igreja Teste",
          isChurchAdmin: true,
          defaultUnitId: "unit-1",
          defaultMonth: "2026-10",
          units: [
            { id: "unit-1", name: "Centro", isHeadquarters: false, capabilities },
          ],
        },
      } as Parameters<typeof FinanceShell>[0],
      createElement(FinanceEntryForm, {
        direction,
        guided,
        canIssueReceipts: true,
        unit: "unit-1",
        month: "2026-10",
        date: "2026-10-14",
        catalogs: {
          departments: [],
          categories: [],
          classifications: [],
          paymentMethods: [],
          cashboxes: [],
        },
        capabilities,
      }),
    ),
  );
}

describe("finance entry review", () => {
  it.each(["INCOME", "EXPENSE"] as const)(
    "keeps document details and attachments without redundant fields for new %s",
    (direction) => {
      const html = renderEntry(direction);
      expect(html).not.toContain("Observações");
      expect(html).not.toContain("Referência do pagamento");
      expect(html).toContain("Documento, descrição e anexos");
      expect(html).toContain("Número do documento");
      expect(html).toContain("Mês de referência");
      expect(html).toContain('type="file"');
    },
  );

  it.each(["INCOME", "EXPENSE"] as const)("uses the labelled desktop summary for %s", (direction) => {
    const html = renderEntry(direction);
    const review = html.split('aria-label="Conferência do lançamento"')[1].split("</section>")[0];
    expect(review).toContain("<dl>");
    expect(review).toContain(direction === "INCOME" ? "<dt>Recebido de</dt>" : "<dt>Pago a</dt>");
    expect(review).toContain("<dt>Caixa ou conta</dt>");
    expect(review).toContain("Total do lançamento");
    expect(review).not.toContain("<button");
    expect(html.match(/Total do lançamento/g)).toHaveLength(1);
  });

  it("offers name, CPF and member code without credential reading", () => {
    const html = renderEntry();
    expect(html).not.toContain("Ler credencial com a câmera");
    expect(html).not.toContain("QR da credencial");
    expect(html).toContain("Nome para busca");
    expect(html).toContain("CPF");
    expect(html).toContain("Matrícula");
  });

  it("shows the single-entry review without manual grouping", () => {
    const html = renderEntry();
    expect(html).toContain("Conferir antes de confirmar");
    expect(html).toContain("14/10/2026");
    expect(html).toContain("Salvar e fechar");
    expect(html.indexOf("Valor (R$)")).toBeLessThan(html.indexOf("Categoria"));
    expect(html).not.toContain("Adicionar contribuição");
  });

  it("shows the same review and total for a single entry", () => {
    const html = renderEntry();
    expect(html).toContain("Conferir antes de confirmar");
    expect(html).toContain("Total do lançamento");
    expect(html).toContain("Salvar e continuar");
    expect(html).toContain("Salvar e imprimir");
  });
});

describe("guided mobile entry", () => {
  it("places the unit before the name on both mobile and desktop", () => {
    const mobile = renderEntry("INCOME", true);
    const desktop = renderEntry();
    for (const markup of [mobile, desktop]) {
      expect(markup).toContain("Congregação do membro");
      expect(markup).toContain("Nome para busca");
    }
    expect(mobile.indexOf("Congregação do membro")).toBeLessThan(mobile.indexOf("Nome para busca"));
    expect(desktop.indexOf("Congregação do membro")).toBeLessThan(desktop.indexOf("Nome para busca"));
  });

  function confirmation(canIssue: boolean, receiptId: string | null) {
    return renderToStaticMarkup(createElement(ThemeProvider, { theme }, createElement(FinanceEntryConfirmation, {
      unit: "unit", month: "2026-12", saved: { receiptId, printing: "none" },
      printer: { ...createReceiptPrinter("unit"), state: { phase: "idle" }, platform: "android" },
      canIssue, onDismiss: () => {},
    })));
  }

  it("offers only print and share for an authorized confirmed receipt", () => {
    const html = confirmation(true, "receipt");
    expect(html).toContain("Imprimir");
    expect(html).not.toContain("Imprimir pelo navegador");
    expect(html).not.toContain("RawBT");
    expect(html).toContain("Compartilhar");
    expect(html).toContain("Fechar confirmação");
    expect(html).not.toContain("Ver comprovante");
  });

  it("allows dismissing a confirmation without exposing unavailable actions", () => {
    for (const html of [confirmation(false, "receipt"), confirmation(true, null)]) {
      expect(html).toContain("Fechar confirmação");
      expect(html).not.toContain("Compartilhar");
      expect(html).not.toContain("Imprimir");
      expect(html).not.toContain("/financeiro/comprovantes/");
    }
  });
});
