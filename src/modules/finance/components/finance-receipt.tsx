"use client";
import { FinanceReceiptPrintControls } from "./finance-receipt-print-controls";
import { useFinanceReceiptPrint } from "../hooks/use-finance-receipt-print";
import { FinanceSelect } from "./finance-select";
import { useSyncExternalStore, useEffect, useRef, useState, useCallback } from "react";
import Image from "next/image";
import { APP_CONFIG } from "@/constants/app";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReceiptDTO } from "../types/finance-command.types";
import { formatMoney } from "../utils/finance-money";
import { recordFinancePrintAction } from "../actions/finance-receipt.actions";
const paperKey = "eclesias:finance:paper-mm";
const subscribe = () => () => {};
function readPaper() {
  try { return localStorage.getItem(paperKey) === "80" ? 80 : 58; }
  catch { return 58; }
}
export function FinanceReceipt({
  receipt,
  unit,
  autoPrint = false,
  canPrint,
}: {
  receipt: ReceiptDTO;
  unit: string;
  autoPrint?: boolean;
  canPrint: boolean;
}) {
  const printer = useFinanceReceiptPrint(unit, canPrint ? receipt.id + receipt.status : "disabled");
  const legacy = printer.platform === "ios-legacy";
  const preferredWidth = useSyncExternalStore(subscribe, legacy ? readPaper : () => null, () => null);
  const [selectedWidth, setWidth] = useState<number | null>(null);
  const width = legacy ? selectedWidth ?? preferredWidth ?? 58 : 58;
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    started = useRef(false);
  const inFlight = useRef(false);
  const logo = useRef<HTMLImageElement>(null);
  // The 58 mm printer has a 48 mm head. A driver may report either width.
  const printableWidth = width === 58 ? 48 : width;
  const registeredTime = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(new Date(receipt.registeredAt));
  const requestPrint = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await recordFinancePrintAction(unit, receipt.id);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      // Data URI is loaded locally; decoding also covers automatic printing.
      await logo.current?.decode().catch(() => {});
      window.print();
    } catch {
      setError(
        "Não foi possível abrir a impressão. O lançamento continua confirmado; tente novamente.",
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [unit, receipt.id]);
  useEffect(() => {
    if (preferredWidth !== null && canPrint && autoPrint && !started.current) {
      started.current = true;
      void requestPrint();
    }
  }, [canPrint, autoPrint, requestPrint, preferredWidth]);
  return (
    <div className="stack finance-receipt-roll">
      <style>{`
        .financial-receipt .receipt-details > strong { font-size: calc(0.9em + 1px); }
        .financial-receipt .receipt-total { font-size: 16px; }
        @media print {
          /* Use the roll size selected in the printer driver; "58mm auto" is invalid CSS. */
          @page { size: auto; margin: 3mm 0; }
          html, body { background: white !important; padding: 0 !important; margin: 0 !important; }
          /* Cap the roll even when the desktop driver reports a wider page. */
          .finance-receipt-roll {
            width: 100%;
            max-width: ${width}mm;
            grid-template-columns: minmax(0, 1fr);
          }
          .financial-receipt {
            width: ${printableWidth}mm !important;
            max-width: 100% !important;
            box-sizing: border-box;
            border: 0 !important;
            padding: 0 !important;
            margin: 0 auto !important;
            font-family: Helvetica, "Helvetica Neue", Arial, sans-serif;
            font-size: 10px !important;
          }
          .financial-receipt h1 { font-size: 11px !important; }
          .financial-receipt header > p,
          .financial-receipt .receipt-details,
          .financial-receipt .receipt-amount-row { font-size: 12px; }
          .financial-receipt .receipt-details > strong { font-size: inherit; }
          .financial-receipt .receipt-total { font-size: 18px; }
          .financial-receipt footer > p,
          .financial-receipt footer address { font-size: 11px; }
          ${width === 58 ? `
            .financial-receipt .receipt-amount-row { flex-wrap: wrap; gap: 4px 8px; }
            .financial-receipt .receipt-amount-row > span { margin-left: auto; white-space: nowrap; }
          ` : ""}
        }
      `}</style>
      {canPrint && <div className="no-print row finance-receipt-controls finance-mobile-receipt-controls">
        {!legacy ? <FinanceReceiptPrintControls printer={printer} receiptId={receipt.id} /> : <>
          <FinanceSelect label="Largura do papel"
            value={width}
            onChange={(e) => {
              const next = e.target.value === "80" ? 80 : 58;
              setWidth(next);
              try { localStorage.setItem(paperKey, String(next)); } catch { /* Device preference is optional. */ }
            }}
          >
            <option value={58}>58 mm</option>
            <option value={80}>80 mm</option>
          </FinanceSelect>
          <Button loading={busy} onClick={() => void requestPrint()}>
            <Printer size={16} />
            Imprimir comprovante
          </Button>
          <span className="muted">
            O navegador abrirá a escolha da impressora.
            {` Selecione papel de ${width} mm e escala de 100% no diálogo de impressão.`}
          </span>
        </>}
      </div>}
      {error && (
        <div role="alert" className="no-print">
          {error}
        </div>
      )}
      {printer.state.failure !== "access" && <article
        className="financial-receipt card stack"
        style={{
          width: `${width}mm`,
          maxWidth: "100%",
          margin: "0 auto",
          fontSize: 12,
          gap: 12,
          padding: 18,
          color: "black",
          overflowWrap: "anywhere",
        }}
      >
        <header style={{ textAlign: "center", display: "grid", justifyItems: "center", gap: 6, borderBottom: "1px dashed black", paddingBottom: 8 }}>
          {receipt.logoDataUri && (
            <Image
              ref={logo}
              src={receipt.logoDataUri}
              alt="Logo da igreja"
              width={64}
              height={64}
              unoptimized
              loading="eager"
              onError={(event) => { event.currentTarget.style.display = "none"; }}
              style={{ width: "14mm", height: "14mm", objectFit: "contain", filter: "grayscale(1) contrast(1.2)" }}
            />
          )}
          <h1 style={{ fontSize: 13, lineHeight: 1.35, letterSpacing: 0, margin: 0 }}>{receipt.churchName}</h1>
          <strong>{receipt.congregationName}</strong>
          <p style={{ margin: 0 }}>
            {receipt.direction === "EXPENSE"
              ? "Comprovante de saída"
              : "Comprovante de contribuição"}
          </p>
        </header>
        {["SUPERSEDED", "CANCELLED"].includes(receipt.status) && (
          <strong
            style={{
              textAlign: "center",
              border: "2px solid black",
              padding: 8,
            }}
          >
            {receipt.status === "CANCELLED" ? "CANCELADO" : "SUBSTITUÍDO"}
          </strong>
        )}
        <div className="receipt-details">
          <strong style={{ display: "block", textAlign: "left", marginBottom: 2 }}>
            {receipt.personName || (receipt.direction === "INCOME" ? "Contribuição coletiva" : "Não informado")}
          </strong>
          Data: <time dateTime={receipt.date}>{receipt.date.split("-").reverse().join("/")}</time>
          {" às "}<time dateTime={receipt.registeredAt}>{registeredTime}</time>
          <br />
          Pagamento: {receipt.paymentMethodName}
        </div>
        <div
          style={{
            borderTop: "1px dashed black",
            borderBottom: "1px dashed black",
            padding: "10px 0",
          }}
        >
          {receipt.items.map((item) => (
            <div
              key={item.transactionId}
              data-testid="receipt-item"
              style={{ marginBottom: 9 }}
            >
              <div
                className="receipt-amount-row"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <strong>{item.categoryName}</strong>
                <span style={{ whiteSpace: "nowrap" }}>
                  {formatMoney(item.amountCents)}
                </span>
              </div>
              <small style={{ fontSize: "0.95em" }}>
                {item.departmentName}
                {item.classificationName ? ` · ${item.classificationName}` : ""}
              </small>
            </div>
          ))}
        </div>
        <div
          className="receipt-amount-row receipt-total"
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontWeight: 600,
          }}
        >
          Total <span>{formatMoney(receipt.totalCents)}</span>
        </div>
        <footer style={{ borderTop: "1px dashed black", paddingTop: 8, textAlign: "center", fontSize: 9, display: "grid", gap: 6, lineHeight: 1.4 }}>
          <p style={{ margin: 0 }}>
            {receipt.direction === "EXPENSE"
              ? "Registro de saída de recursos."
              : "Obrigado por sua contribuição."}
          </p>
          {receipt.direction === "INCOME" && (
            <p style={{ margin: 0 }}>Deus ama quem dá com alegria</p>
          )}
          {(receipt.congregationAddress || receipt.churchDocument) && (
            <div style={{ paddingTop: 8, display: "grid", gap: 4 }}>
              {receipt.congregationAddress && (
                <address style={{ fontStyle: "normal" }}>{receipt.congregationAddress}</address>
              )}
              {receipt.churchDocument && <p style={{ margin: 0 }}>CNPJ: {receipt.churchDocument}</p>}
            </div>
          )}
          <p style={{ margin: 0, fontSize: 8 }}>{APP_CONFIG.name.toUpperCase()}</p>
        </footer>
      </article>}
    </div>
  );
}
