import { expect, it, vi } from "vitest";
import { toThermalReceipt } from "./finance-thermal-receipt";
import { renderFinanceThermalHtml } from "./finance-thermal-receipt-html";
import type { ReceiptDTO } from "../types/finance-command.types";

vi.mock("server-only", () => ({}));

const data: ReceiptDTO = {
  id: "internal-id", number: "private-number", revision: 1, direction: "INCOME", status: "ISSUED",
  churchName: "Igreja <script>alert(1)</script>", congregationName: "Centro",
  churchDocument: "CNPJ fictício", congregationAddress: "Rua Central", personName: null,
  registeredAt: "2026-10-20T19:00:00Z", date: "2026-10-15", paymentMethodName: "Pix",
  logoDataUri: "https://example.invalid/logo", totalCents: 25000,
  items: [20000, 5000].map((amountCents, i) => ({
    transactionId: "secret-transaction", categoryName: i ? "Oferta" : "Dízimo",
    departmentName: "Missões", classificationName: i ? null : "Diácono", amountCents,
  })),
};

it("prints the complete original snapshot with local time and no private identifiers or active markup", () => {
  const receipt = toThermalReceipt({ ...data, ...{ notes: "private-note" } });
  const html = renderFinanceThermalHtml(receipt).replaceAll("\u00a0", " ");
  expect(JSON.stringify(receipt)).not.toMatch(/internal-id|private-|secret-transaction|example.invalid/);
  expect(html).toContain("15/10/2026 às 16:00");
  expect(html).toContain("<div>EKLESIAS</div></footer>");
  for (const text of ["Contribuição coletiva", "Dízimo", "Oferta", "Missões · Diácono", "R$ 200,00", "R$ 50,00", "R$ 250,00", "Rua Central", "&lt;script&gt;"]) expect(html).toContain(text);
  expect(html).not.toMatch(/<script|CANCELADO|SUBSTITUÍDO/);
});

it.each([["CANCELLED", "CANCELADO"], ["SUPERSEDED", "SUBSTITUÍDO"]])("preserves historical %s expenses", (status, label) => {
  const html = renderFinanceThermalHtml(toThermalReceipt({ ...data, direction: "EXPENSE", status }));
  expect(html).toContain(label);
  expect(html).toContain("Não informado");
  expect(html).toContain("Comprovante de saída");
  expect(html).not.toContain("Obrigado");
});

it("does not print incorrect totals or dates", () => {
  for (const patch of [{ totalCents: 24999 }, { registeredAt: "bad" }, { date: "2026-13-14" }, { items: [] }])
    expect(() => toThermalReceipt({ ...data, ...patch })).toThrow("LEGACY_DATA_REQUIRES_REVIEW");
});

it("only emits a CNPJ in the footer, never an arbitrary church document", () => {
  for (const value of ["000.000.000-00", "00000000000", "Documento particular"]) {
    const receipt = toThermalReceipt({ ...data, churchDocument: value });
    expect(receipt.footer.join(" ")).not.toContain("CNPJ");
    expect(renderFinanceThermalHtml(receipt)).not.toContain(value);
  }
  for (const value of ["12.345.678/0001-90", "12345678000190"]) {
    const receipt = toThermalReceipt({ ...data, churchDocument: value });
    expect(receipt.footer).toContain("CNPJ: 12.345.678/0001-90");
  }
});
