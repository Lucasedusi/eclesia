"use client";

import { LoaderCircle, Printer } from "lucide-react";
import { useId } from "react";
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
  const primaryId = useId();
  const current = state.receiptId === receiptId;
  const busy = state.phase === "preparing" || state.phase === "dispatching";
  const ready = current && state.phase === "ready";
  const failure = current ? state.failure : undefined;
  const denied = failure === "access" || failure === "review" || failure === "changed" || failure === "pdfText";
  const offerPdf = current && state.offerPdf && !denied;
  const messages = {
    changed: "A situação do comprovante mudou. Atualize a página antes de imprimir.",
    access: "Atualize a página ou entre novamente para verificar seu acesso.",
    review: "Confira os dados do comprovante antes de imprimir.",
    unsupported: printer.platform === "iphone"
      ? "Este dispositivo não permite compartilhar arquivos. Tente imprimir em outro dispositivo."
      : "Este dispositivo não permite compartilhar o PDF. Tente imprimir em outro dispositivo.",
    escposShare: "Não foi possível compartilhar o arquivo da impressora.",
    escposText: "Alguns caracteres precisam do PDF para serem impressos.",
    pdfText: "Não é possível reproduzir todos os caracteres. Confira o comprovante no desktop antes de imprimir.",
    long: "Este comprovante é longo demais para o PDF. Imprima pelo desktop.",
    retry: confirmation
      ? "Não foi possível abrir a impressão. O lançamento continua confirmado."
      : "Não foi possível abrir a impressão.",
  };

  return <>
    <Button type="button" variant="outline" size="sm" className="finance-secondary-link thermal-print"
      id={primaryId}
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
    {(failure || offerPdf) && <div className="thermal-print-status">
      {failure && <small role="alert">{messages[failure]}</small>}
      {offerPdf && <Button type="button" variant="outline" size="sm" disabled={disabled || busy}
        onClick={() => {
          document.getElementById(primaryId)?.focus({ preventScroll: true });
          void printer.requestPdf(receiptId);
        }}>Usar PDF</Button>}
    </div>}
  </>;
}
