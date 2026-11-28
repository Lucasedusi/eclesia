"use client";

import { useState } from "react";
import { CalendarDays, Check } from "lucide-react";
import { FinanceRangeEditor, type FinanceDateRange } from "./finance-range-editor";
import { FinanceDateField } from "./finance-date-field";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { financeFiltersSchema } from "../validations/finance-query.schemas";
import { formatFinanceDateRange, recentFinanceRange, todayLocal } from "../utils/finance-period";

type PeriodMode = "MONTH" | "3" | "7" | "CUSTOM";

export function FinanceTransactionPeriod({ month, dateFrom, dateTo, onApply }: {
  month: string;
  dateFrom?: string;
  dateTo?: string;
  onApply: (month: string, range?: FinanceDateRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PeriodMode>("MONTH");
  const [selectedMonth, setSelectedMonth] = useState(month);
  const [range, setRange] = useState<FinanceDateRange>({ dateFrom: "", dateTo: "" });
  const label = dateFrom && dateTo ? formatFinanceDateRange(dateFrom, dateTo) : month.split("-").reverse().join("/");
  const valid = financeFiltersSchema.safeParse({ month: selectedMonth, ...(mode === "MONTH" ? {} : range) }).success;

  function selectMode(next: PeriodMode) {
    setMode(next);
    if (next === "3" || next === "7") setRange(recentFinanceRange(next === "3" ? 3 : 7));
  }

  return (
    <>
      <div className="finance-transaction-period">
        <span className="finance-period-label">Período</span>
        <button type="button" className="finance-period-trigger" data-range={dateFrom && dateTo ? true : undefined} aria-label={`Período: ${label}`} onClick={() => {
          setSelectedMonth(month);
          setRange({ dateFrom: dateFrom ?? todayLocal(), dateTo: dateTo ?? todayLocal() });
          setMode(dateFrom && dateTo ? "CUSTOM" : "MONTH");
          setOpen(true);
        }}>
          <span>{label}</span><CalendarDays size={18} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <Modal size={mode === "CUSTOM" ? "lg" : "md"} title="Período dos lançamentos" className="finance-period-dialog" onClose={() => setOpen(false)}
          footer={<Button className="finance-period-apply" disabled={!valid} onClick={() => {
            if (!valid) return;
            onApply(selectedMonth, mode === "MONTH" ? undefined : range);
            setOpen(false);
          }}><Check size={16} aria-hidden="true" />Aplicar</Button>}>
          <div className="stack">
            <div className="finance-period-options" role="group" aria-label="Escolher período">
              {([
                ["MONTH", "Mês"], ["3", "Últimos 3 dias"], ["7", "Últimos 7 dias"], ["CUSTOM", "Personalizado"],
              ] as const).map(([value, text]) => <button type="button" key={value} aria-pressed={mode === value} onClick={() => selectMode(value)}>{text}</button>)}
            </div>
            {mode === "MONTH" ? <FinanceDateField label="Mês da movimentação" withCalendar monthOnly required={false} min="2000-01" max="2099-12" value={selectedMonth} onChange={iso => setSelectedMonth(iso)} /> : (
              <>
                {mode === "CUSTOM" && <FinanceRangeEditor range={range} onChange={setRange} />}
                {valid ? <p className="notice">{formatFinanceDateRange(range.dateFrom, range.dateTo)} · incluindo as duas datas.</p> : mode === "CUSTOM" && range.dateFrom && !range.dateTo ? <p role="status">Escolha a data final do período.</p> : <p role="alert">Informe as duas datas, com o fim igual ou posterior ao início.</p>}
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
