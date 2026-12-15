"use client";

import { useRef, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { financeLocation } from "../utils/finance-navigation";
import { createFinanceDigitalReceiptLinkAction } from "../actions/finance-digital-receipt.actions";
import type { DigitalReceiptLink } from "../types/finance-digital-receipt.types";
import { useFinanceDesktop } from "../hooks/use-finance-desktop";

export type ConfirmedEntry = {
  receiptId: string | null;
  printing: "none" | "requested" | "blocked";
};

function ShareReceipt({ unit, receiptId }: { unit: string; receiptId: string }) {
  const [link, setLink] = useState<DigitalReceiptLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const preparing = useRef(false);
  async function prepare() {
    if (preparing.current) return;
    preparing.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await createFinanceDigitalReceiptLinkAction(unit, receiptId);
      if (response.ok) setLink(response.data);
      else setMessage(response.message);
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
    {link ? (
      <div>
        <small>Confira o destinatário. Quem receber o link poderá abrir o comprovante até {new Date(link.expiresAt).toLocaleString("pt-BR")}.</small>
        <div className="finance-saved-actions">
          {typeof navigator.share === "function" && <Button size="sm" onClick={() => void send(false)}>Enviar</Button>}
          <Button variant="outline" size="sm" onClick={() => void send(true)}>Copiar link</Button>
        </div>
      </div>
    ) : <Button variant="outline" size="sm" loading={busy} onClick={() => void prepare()}>Compartilhar</Button>}
    {message && <small>{message}</small>}
  </>;
}

export function FinanceEntryConfirmation({ saved, unit, month, canIssue }: {
  saved: ConfirmedEntry;
  unit: string;
  month: string;
  canIssue: boolean;
}) {
  const desktop = useFinanceDesktop();
  const receipt = saved.receiptId
    ? financeLocation(`/financeiro/comprovantes/${saved.receiptId}`, unit, month)
    : null;
  return (
    <div className="notice finance-entry-saved" role="status" tabIndex={-1}>
      <strong>Lançamento confirmado.</strong>
      {saved.printing === "blocked" && <span> A janela de impressão não abriu.</span>}
      {!receipt && <span> Comprovante indisponível. Consulte os detalhes do lançamento.</span>}
      {receipt && saved.receiptId && (
        <div className="finance-saved-actions">
          <a className="finance-secondary-link" href={receipt} target="_blank" rel="noopener noreferrer">
            {saved.printing === "blocked" ? "Abrir comprovante" : "Ver comprovante"}
          </a>
          {canIssue && <a className="finance-secondary-link" href={receipt + "&imprimir=1"} target="_blank" rel="noopener noreferrer">
            <Printer size={16} aria-hidden="true" />
            {saved.printing === "none" ? "Imprimir" : "Imprimir novamente"}
          </a>}
          {!desktop && canIssue && <ShareReceipt unit={unit} receiptId={saved.receiptId} />}
        </div>
      )}
    </div>
  );
}
