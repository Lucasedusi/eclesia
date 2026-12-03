import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FinanceShell } from "./finance-shell";
import { FinanceTransactionsTable } from "./finance-transactions-table";

vi.mock("next/navigation", () => ({
  usePathname: () => "/financeiro/lancamentos",
  useSearchParams: () => new URLSearchParams("unidade=unit-1&mes=2026-10"),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("../actions/finance-query.actions", () => ({
  getFinanceTransactionAction: () => Promise.resolve({ ok: false }),
}));
vi.mock("../actions/finance-contributor.actions", () => ({
  searchFinanceCongregationsAction: () => Promise.resolve({ ok: true, data: [] }),
}));
vi.mock("../actions/finance-document.actions", () => ({
  getFinanceDocumentUrlAction: () => Promise.resolve({ ok: false }),
}));
vi.mock("../actions/finance-digital-receipt.actions", () => ({
  createFinanceDigitalReceiptLinkAction: () => Promise.resolve({ ok: false }),
}));

function renderTransactions(activeFilter = false, unnamedExpense = false, expenseStatus = "CANCELLED") {
  const items = [
    {
      id: "entry-1",
      date: "2026-10-14",
      direction: "INCOME" as const,
      amountCents: 1234,
      status: "CONFIRMED",
      revision: 1,
      personName: "Pessoa Exemplo",
      beneficiaryName: null,
      categoryName: "Oferta",
      departmentName: "Tesouraria",
      classificationName: "Membros",
      description: "Oferta do culto",
      documentNumber: null,
      attendanceId: null,
      cashboxId: "box-1",
      paymentMethodId: "cash",
    },
    {
      id: "entry-2",
      date: "2026-10-13",
      direction: "EXPENSE" as const,
      amountCents: 500,
      status: expenseStatus,
      revision: 2,
      personName: null,
      beneficiaryName: unnamedExpense ? null : "Fornecedor Exemplo",
      categoryName: "Despesa predial",
      departmentName: "Tesouraria",
      classificationName: null,
      description: null,
      documentNumber: null,
      attendanceId: null,
      cashboxId: "box-1",
      paymentMethodId: "cash",
    },
  ];
  return renderToStaticMarkup(
    createElement(
      FinanceShell,
      {
        context: {
          name: "Teste Local",
          churchName: "Igreja Teste",
          defaultUnitId: "unit-1",
          defaultMonth: "2026-10",
          units: [{ id: "unit-1", name: "Centro", isHeadquarters: false }],
        },
      } as Parameters<typeof FinanceShell>[0],
      createElement(FinanceTransactionsTable, {
        canIssueReceipts: true,
        unit: "unit-1",
        month: "2026-10",
        catalogs: {
          departments: [],
          categories: [],
          classifications: [],
          paymentMethods: [{ id: "cash", name: "Dinheiro", kind: "CASH", status: "ACTIVE" }],
          cashboxes: [{ id: "box-1", name: "Caixa central", congregationId: "unit-1", kind: "CASH", status: "ACTIVE", openingDate: null, openingCents: 0, balanceCents: 0, paymentMethodIds: ["cash"], bankName: null, agency: null, accountNumber: null }],
        },
        filters: {
          month: "2026-10",
          search: "",
          direction: "ALL",
          status: activeFilter ? "CANCELLED" : "ALL",
          page: 1,
        },
        result: {
          items: activeFilter ? items.slice(1) : items,
          totalCount: activeFilter ? 1 : 2,
          filteredIncomeCents: activeFilter ? 0 : 1234,
          filteredExpenseCents: 0,
          page: 1,
          pageCount: 1,
        },
      }),
    ),
  );
}

describe("mobile finance transactions", () => {
  it("describes unnamed expenses without calling them collective contributions", () => {
    const html = renderTransactions(false, true);
    expect(html).toContain("Não informado");
    expect(html).not.toContain("Contribuição coletiva");
  });
  it("keeps each date inside its transaction card with status and signed amount", () => {
    const html = renderTransactions();
    expect(html).toContain('aria-label="Lançamentos em cartões"');
    expect(html).toContain("Pessoa Exemplo");
    expect(html).toContain("Fornecedor Exemplo");
    expect(html).toContain("13/10/2026");
    expect(html).toContain("14/10/2026");
    expect(html).toContain("+ R$ 12,34");
    expect(html).toContain("− R$ 5,00");
    expect(html).toContain("Cancelado");
    const cards = [...html.matchAll(/<button[^>]*class="finance-mobile-transaction-card"[\s\S]*?<\/button>/g)].map(([card]) => card);
    expect(cards).toHaveLength(2);
    expect(cards[0]).toContain('<time dateTime="2026-10-14">14 Out</time>');
    expect(cards[1]).toContain('<time dateTime="2026-10-13">13 Out</time>');
    expect(cards[0]).toContain("Oferta do culto");
    expect(cards[0]).not.toContain("Pessoa Exemplo");
    expect(cards[1]).toContain("Fornecedor Exemplo");
    expect(cards[0]).toContain("Entrada");
    expect(cards[1]).toContain("Saída");
    expect(cards[0]).not.toContain("Membros");
    expect(cards[1]).toContain("<s>");
    expect(cards[0]).not.toContain("<s>");
    expect(html).toContain("<th>Data</th><th>Lançamento</th><th>Pagamento</th><th>Departamento</th>");
    expect(html).not.toContain("<th>Situação</th>");
    for (const card of cards) {
      expect(card).not.toContain("Tesouraria");
      expect(card).not.toContain("Caixa central");
      expect(card).not.toContain("Dinheiro");
    }
  });

  it.each([["DRAFT", "Rascunho"], ["REVERSED", "Estornado"]])(
    "strikes %s amounts and identifies the status in both layouts",
    (status, label) => {
      const html = renderTransactions(false, false, status);
      expect(html.match(/<s>− R\$ 5,00<\/s>/g)).toHaveLength(2);
      expect(html.split(`class="sr-only"> ${label}</span>`)).toHaveLength(3);
    },
  );

  it("keeps the collapsed filter toggle before the movement options and shows its active count", () => {
    const html = renderTransactions(true);
    expect(html).toContain('aria-label="Filtrar movimento"');
    expect(html).toContain('aria-pressed="true">Todos');
    expect(html).toContain("Mais Filtros");
    const toggle = html.indexOf('aria-label="Filtros, 1 filtro ativo"');
    expect(toggle).toBeGreaterThan(-1);
    expect(toggle).toBeLessThan(html.indexOf('aria-label="Filtrar movimento"'));
    expect(html).not.toContain("Nome da congregação");
  });
});
