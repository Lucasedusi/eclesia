import "server-only";
import type { ReceiptDTO } from "../types/finance-command.types";
import { formatMoney } from "../utils/finance-money";
import { receiptSnapshotSchema } from "../validations/finance-digital-receipt.schemas";

const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", timeStyle: "short", hourCycle: "h23",
});

export function toThermalReceipt(receipt: ReceiptDTO) {
  const parsed = receiptSnapshotSchema.safeParse(receipt);
  const registered = Date.parse(receipt.registeredAt);
  if (!parsed.success || !Number.isFinite(registered))
    throw new Error("LEGACY_DATA_REQUIRES_REVIEW");
  const data = parsed.data;
  const income = receipt.direction === "INCOME";
  return {
    church: receipt.churchName,
    unit: data.congregationName,
    logo: receipt.logoDataUri && /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(receipt.logoDataUri)
      ? receipt.logoDataUri : null,
    title: income ? "Comprovante de contribuição" : "Comprovante de saída",
    warning: receipt.status === "CANCELLED" ? "CANCELADO"
      : receipt.status === "SUPERSEDED" ? "SUBSTITUÍDO" : null,
    person: data.personName?.trim() || (income ? "Contribuição coletiva" : "Não informado"),
    date: `Data: ${data.date.split("-").reverse().join("/")} às ${clock.format(registered)}`,
    payment: `Pagamento: ${data.paymentMethodName}`,
    items: data.items.map(item => ({
      category: item.categoryName,
      detail: [item.departmentName, item.classificationName].filter(Boolean).join(" · "),
      amount: formatMoney(item.amountCents),
    })),
    total: formatMoney(data.totalCents),
    footer: [
      ...(income ? ["Obrigado por sua contribuição.", "Deus ama quem dá com alegria"] : ["Registro de saída de recursos."]),
      receipt.congregationAddress,
      receipt.churchDocument && `CNPJ: ${receipt.churchDocument}`,
      "Eclesias",
    ].filter((line): line is string => Boolean(line)),
  };
}
export type ThermalReceipt = ReturnType<typeof toThermalReceipt>;
