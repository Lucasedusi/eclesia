"use client";

import { LoaderCircle, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FinanceReceiptPrinter } from "../hooks/use-finance-receipt-print";

export function FinanceReceiptPrintControls({
  printer, receiptId, label = "Imprimir comprovante", confirmation = false, status, disabled = false,
}: {
  printer: FinanceReceiptPrinter;
  receiptId: string;
  label?: string;
  confirmation?: boolean;
  status?: string;
  disabled?: boolean;
}) {
  const { state } = printer;
  const current = state.receiptId === receiptId;
  const busy = state.phase === "preparing" || state.phase === "dispatching";
  const ready = current && state.phase === "ready";
  const failure = current ? state.failure : undefined;
  const denied = failure === "access" || failure === "review" || failure === "changed";
  const messages = {
    changed: "A situação do comprovante mudou. Atualize a página antes de imprimir.",
    access: "Atualize a página ou entre novamente para verificar seu acesso.",
    review: "Confira os dados do comprovante antes de imprimir.",
    unsupported: "Este dispositivo não permite compartilhar o PDF. Tente imprimir em outro dispositivo.",
    long: "Este comprovante é longo demais para o PDF. Imprima pelo desktop.",
    retry: confirmation
      ? "Não foi possível abrir a impressão. O lançamento continua confirmado."
      : "Não foi possível abrir a impressão.",
  };

  return <>
    <Button type="button" variant="outline" size="sm" className="finance-secondary-link thermal-print"
      aria-busy={current && busy} aria-disabled={busy}
      disabled={disabled || denied || failure === "long"}
      onClick={() => {
        if (!busy) void (ready ? printer.continueShare() : printer.request(receiptId));
      }}>
      {current && busy
        ? <LoaderCircle size={16} className="finance-spin" aria-hidden="true" />
        : <Printer size={16} aria-hidden="true" />}
      {ready ? "Escolher aplicativo" : failure === "retry" ? "Tentar novamente" : label}
      {status && <span className="muted">· {status}</span>}
    </Button>
    {failure && <div className="thermal-print-status">
      <small role="alert">{messages[failure]}</small>
    </div>}
  </>;
}
