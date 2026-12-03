import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "styled-components";
import { theme } from "@/styles/theme";
import { FinanceReports } from "./finance-reports";
import { FinanceReceipt } from "./finance-receipt";

vi.mock("./finance-shell", () => ({
  useFinanceNavigation: () => ({ isPending: false }),
}));
vi.mock("../actions/finance-receipt.actions", () => ({
  recordFinancePrintAction: () => Promise.resolve({ ok: true }),
}));

describe("mobile finance documents", () => {
  it("offers one clear generation action with the existing report types and scope", () => {
    const html = renderToStaticMarkup(createElement(ThemeProvider, { theme }, createElement(FinanceReports, {
      unit: "unit-1", month: "2026-10", cashboxes: [{ id: "box-1", name: "Caixa central", status: "ACTIVE" }],
    })));
    expect(html).toContain("Sintético — resumo por categorias");
    expect(html).toContain("Analítico — lançamentos detalhados");
    expect(html).toContain("Todos os caixas e contas");
    expect(html).toContain("finance-mobile-report-controls");
    expect(html).toContain("Gerar relatório");
  });

  it("keeps receipt content and both thermal widths under one mobile control group", () => {
    const html = renderToStaticMarkup(createElement(ThemeProvider, { theme }, createElement(FinanceReceipt, {
      canPrint: true,
      unit: "unit-1",
      receipt: {
        direction: "INCOME", id: "receipt-1", number: "A-1", revision: 1, status: "ACTIVE",
        congregationName: "Centro", personName: "Pessoa Teste", date: "2026-10-14",
        churchName: "Assembleia de Deus — Campo de Porangatu",
        churchDocument: "12.345.678/0001-90",
        congregationAddress: "Rua da Igreja, 25 · Centro · Porangatu / GO",
        logoDataUri: "data:image/png;base64,iVBORw0KGgo=",
        registeredAt: "2026-10-20T19:00:00Z",
        paymentMethodName: "Dinheiro", totalCents: 1234,
        items: [{ transactionId: "item-1", categoryName: "Oferta", departmentName: "Missões", classificationName: null, amountCents: 1234 }],
      },
    })));
    expect(html).toContain("finance-mobile-receipt-controls");
    expect(html).toContain('<option value="58" selected="">58 mm</option><option value="80">80 mm</option>');
    expect(html).toContain("Imprimir comprovante");
    expect(html).toMatch(/@media print\s*\{[^<]*?\.financial-receipt\s*\{[^}]*font-family:\s*Helvetica,/);
    expect(html).toContain("Missões");
    const header = html.match(/<header[^>]*>([\s\S]*?)<\/header>/)![1];
    const footer = html.match(/<footer[^>]*>([\s\S]*?)<\/footer>/)![1];
    expect(header).toContain("Assembleia de Deus — Campo de Porangatu");
    expect(header).not.toContain("Rua da Igreja, 25");
    expect(footer).toContain("Rua da Igreja, 25");
    expect(footer).toContain("CNPJ: 12.345.678/0001-90");
    expect(footer).toContain("Deus ama quem dá com alegria");
    expect(footer).not.toContain("A-1");
    expect(footer).not.toContain("Versão");
    expect(footer.indexOf("contribuição")).toBeLessThan(footer.indexOf("Deus ama"));
    expect(footer.indexOf("Deus ama")).toBeLessThan(footer.indexOf("<address"));
    expect(footer.indexOf("<address")).toBeLessThan(footer.indexOf("CNPJ:"));
    expect(footer.indexOf("CNPJ:")).toBeLessThan(footer.indexOf("Eclesias"));
    expect(header).toContain('alt="Logo da igreja"');
    expect(header.toLowerCase()).not.toContain("eclesias");
    expect(footer).toContain("Eclesias");
    expect(footer).toContain("Obrigado por sua contribuição.");
    expect(html).not.toContain("Nome:");
    expect(html).toMatch(/<div class="receipt-details"><strong[^>]*>Pessoa Teste<\/strong>/);
    expect(html.indexOf("Pessoa Teste")).toBeLessThan(html.indexOf("Data:"));
    expect(html).not.toContain("Pessoa:");
    expect(html).toContain("14/10/2026");
    expect(html).toContain("Data:");
    expect(html).not.toContain("Data do lançamento:");
    expect(html).not.toContain("Registrado em:");
    expect(html).not.toContain("20/10/2026");
    expect(html).toContain('dateTime="2026-10-20T19:00:00Z">16:00</time>');
  });
});
