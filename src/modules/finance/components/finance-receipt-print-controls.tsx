"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FinanceReceiptPrinter } from "../hooks/use-finance-receipt-print";

export function FinanceReceiptPrintControls({
  printer, receiptId, label = "Imprimir comprovante", confirmation = false, status,
}: {
  printer: FinanceReceiptPrinter;
  receiptId: string;
  label?: string;
  confirmation?: boolean;
  status?: string;
}) {
  const { state, platform } = printer;
  const android = platform === "android";
  const current = state.receiptId === receiptId;
  const busy = state.phase === "preparing" || state.phase === "dispatching";
  const ready = current && state.phase === "ready";
  const failure = current ? state.failure : undefined;
  const denied = failure === "access" || failure === "review" || failure === "changed";
  const browserOnly = failure === "unsupported" || failure === "long";
  const messages = {
    changed: "A situação do comprovante mudou. Atualize a página antes de imprimir.",
    access: "Atualize a página ou entre novamente para verificar seu acesso.",
    review: "Confira os dados do comprovante antes de imprimir.",
    unsupported: "O compartilhamento de arquivos está indisponível neste dispositivo.",
    long: "O comprovante é longo demais para o PDF. Use a impressão pelo navegador.",
    retry: confirmation
      ? "Não foi possível abrir a impressão. O lançamento continua confirmado."
      : "Não foi possível abrir a impressão.",
  };
  const message = failure ? messages[failure] :
    current && busy ? (state.phase === "preparing" ? "Preparando comprovante…" : "Abrindo impressão…") :
    ready ? "Comprovante pronto. Escolha o RawBT para imprimir." :
    android ? "Escolha o RawBT para imprimir." : null;

  return <>
    <Button type="button" variant="outline" size="sm" className="finance-secondary-link thermal-print"
      aria-busy={current && busy} aria-disabled={busy}
      disabled={denied || browserOnly}
      onClick={() => {
        if (!busy) void (ready ? printer.continueShare() : printer.request(receiptId));
      }}>
      <Printer size={16} aria-hidden="true" />
      {ready ? "Escolher aplicativo" : failure === "retry" ? "Tentar novamente" : label}
      {status && <span className="muted">· {status}</span>}
    </Button>
    {message && <div className="thermal-print-status">
      <small role={failure ? "alert" : "status"}>{message}</small>
      {android && !denied && <Button type="button" size="sm" variant="ghost" disabled={busy}
        onClick={() => void printer.request(receiptId, "browser")}>
        Imprimir pelo navegador
      </Button>}
    </div>}
  </>;
}
