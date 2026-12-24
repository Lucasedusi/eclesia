import "server-only";
import { APP_CONFIG } from "@/constants/app";
import { formatCnpj } from "@/utils/input-masks";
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
  // The settings field also accepts personal documents and free text.
  const document = receipt.churchDocument?.trim() ?? "";
  const cnpj = /^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/.test(document)
    ? formatCnpj(document) : null;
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
      cnpj && `CNPJ: ${cnpj}`,
      APP_CONFIG.name.toUpperCase(),
    ].filter((line): line is string => Boolean(line)),
  };
}
export type ThermalReceipt = ReturnType<typeof toThermalReceipt>;
