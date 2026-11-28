"use client";

import type { FinanceTransactionRow } from "../types/finance-query.types";
import { FinanceTransactionAmount } from "./finance-transaction-cells";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

const shortMonths = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function shortDate(isoDate: string) {
  const [, month, day] = isoDate.split("-");
  return `${Number(day)} ${shortMonths[Number(month) - 1]}`;
}

function TransactionContent({ item }: { item: FinanceTransactionRow }) {
  const income = item.direction === "INCOME";
  return (
    <>
      <span className="sr-only">{income ? "Entrada" : "Saída"} · </span>
      <span className="finance-transaction-direction" data-direction={item.direction} aria-hidden="true">
        {income ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
      </span>
      <span className="finance-mobile-transaction-main">
        <strong>{item.categoryName || "Lançamento"}</strong>
        <span>
          {item.description?.trim() ||
            item.personName ||
            item.beneficiaryName ||
            (income ? "Contribuição coletiva" : "Não informado")}
        </span>
      </span>
      <span className="finance-mobile-transaction-side">
        <strong><FinanceTransactionAmount item={item} /></strong>
        <time dateTime={item.date}>{shortDate(item.date)}</time>
      </span>
    </>
  );
}

export function FinanceMobileTransactionCards({
  items,
  onOpen,
}: {
  items: FinanceTransactionRow[];
  onOpen?: (item: FinanceTransactionRow) => void;
}) {
  return (
    <ul className="finance-mobile-transaction-cards" aria-label="Lançamentos em cartões">
      {items.map((item) => onOpen ? (
        <li key={item.id}>
          <button
            type="button"
            className="finance-mobile-transaction-card"
            onClick={() => onOpen(item)}
          >
            <span className="sr-only">Abrir lançamento: </span>
            <TransactionContent item={item} />
          </button>
        </li>
      ) : (
        <li className="finance-mobile-transaction-card" key={item.id}>
          <TransactionContent item={item} />
        </li>
      ))}
    </ul>
  );
}
