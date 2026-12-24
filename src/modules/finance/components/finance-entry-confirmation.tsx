"use client";

import { FinanceReceiptPrintControls } from "./finance-receipt-print-controls";
import type { FinanceReceiptPrinter } from "../hooks/use-finance-receipt-print";
import { useRef, useState } from "react";
import { FileText, Printer, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { financeLocation } from "../utils/finance-navigation";
import { createFinanceDigitalReceiptLinkAction } from "../actions/finance-digital-receipt.actions";
import type { DigitalReceiptLink } from "../types/finance-digital-receipt.types";

export type ConfirmedEntry = {
  receiptId: string | null;
  printing: "none" | "requested" | "blocked";
};

function ShareReceipt({ unit, receiptId }: { unit: string; receiptId: string }) {
  const [link, setLink] = useState<DigitalReceiptLink | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const preparing = useRef(false);
  async function toggleShare() {
    if (preparing.current) return;
    setMessage("");
    if (expanded || (link && Date.parse(link.expiresAt) > Date.now())) {
      setExpanded(!expanded);
      return;
    }
    preparing.current = true;
    setBusy(true);
    try {
      const response = await createFinanceDigitalReceiptLinkAction(unit, receiptId);
      if (response.ok) {
        setLink(response.data);
        setExpanded(true);
      } else setMessage(response.message);
    } catch {
      setMessage("Não foi possível preparar o link. Tente novamente.");
    } finally {
      preparing.current = false;
      setBusy(false);
    }
  }
  async function send(copy: boolean) {
    if (!link) return;
    if (Date.parse(link.expiresAt) <= Date.now()) {
      setLink(null);
      setExpanded(false);
      setMessage("O link expirou. Prepare um novo link.");
      return;
    }
    setMessage("");
    try {
      if (copy) {
        await navigator.clipboard.writeText(link.url);
        setMessage("Link copiado.");
      } else await navigator.share({ title: "Comprovante", url: link.url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("Não foi possível compartilhar. Consulte os detalhes do lançamento.");
    }
  }
  return <>
    <Button variant="outline" size="sm" loading={busy} aria-expanded={expanded}
      onClick={() => void toggleShare()}>
      <Share2 size={16} aria-hidden="true" /> Compartilhar
    </Button>
    {expanded && link && (
      <div>
        <small>Confira o destinatário. Quem receber o link poderá abrir o comprovante até {new Date(link.expiresAt).toLocaleString("pt-BR")}.</small>
        <div className="finance-saved-actions">
          {typeof navigator.share === "function" && <Button size="sm" onClick={() => void send(false)}>Enviar</Button>}
          <Button variant="outline" size="sm" onClick={() => void send(true)}>Copiar link</Button>
        </div>
      </div>
    )}
    {message && <small>{message}</small>}
  </>;
}

export function FinanceEntryConfirmation({ printer, saved, unit, month, canIssue, onDismiss, mobile = true }: {
  printer: FinanceReceiptPrinter;
  saved: ConfirmedEntry;
  unit: string;
  month: string;
  canIssue: boolean;
  onDismiss: () => void;
  mobile?: boolean;
}) {
  const receipt = saved.receiptId
    ? financeLocation(`/financeiro/comprovantes/${saved.receiptId}`, unit, month)
    : null;
  const label = mobile || saved.printing === "none" ? "Imprimir" : "Imprimir novamente";
  const printAction = canIssue && receipt && saved.receiptId && (
    printer.platform === "ios" ? (
      <a className={mobile ? undefined : "finance-secondary-link"} href={receipt + "&imprimir=1"} target="_blank" rel="noopener noreferrer">
        <Printer size={16} aria-hidden="true" /> {label}
      </a>
    ) : <FinanceReceiptPrintControls printer={printer} receiptId={saved.receiptId} label={label} confirmation />
  );
  if (mobile) {
    return (
      <div className="notice finance-entry-saved entry-saved-mobile" role="status" tabIndex={-1}>
        <div className="entry-saved-title">
          <strong>Lançamento confirmado.</strong>
          <button type="button" aria-label="Fechar confirmação" onClick={onDismiss}>
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        {saved.printing === "blocked" && canIssue && receipt && (
          <span>A janela de impressão não abriu. Toque em Imprimir para tentar novamente.</span>
        )}
        {!receipt && <span>Comprovante indisponível. Consulte os detalhes do lançamento.</span>}
        {canIssue && receipt && saved.receiptId && (
          <div className="finance-saved-actions entry-receipt-actions">
            {printAction}
            <ShareReceipt unit={unit} receiptId={saved.receiptId} />
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="notice finance-entry-saved" role="status" tabIndex={-1}>
      <div className="desk-confirm-title">
        <strong>Lançamento confirmado.</strong>
        <button type="button" aria-label="Fechar confirmação" onClick={onDismiss}><X size={18} aria-hidden="true" /></button>
      </div>
      {saved.printing === "blocked" && <span> A janela de impressão não abriu.</span>}
      {!receipt && <span> Comprovante indisponível. Consulte os detalhes do lançamento.</span>}
      {receipt && saved.receiptId && (
        <div className="finance-saved-actions">
          <a className="finance-secondary-link" href={receipt} target="_blank" rel="noopener noreferrer">
            <FileText size={16} aria-hidden="true" /> {saved.printing === "blocked" ? "Abrir comprovante" : "Ver comprovante"}
          </a>
          {printAction}
          {canIssue && <ShareReceipt unit={unit} receiptId={saved.receiptId} />}
        </div>
      )}
    </div>
  );
}
