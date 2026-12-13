"use client";
import { useTrackedFinanceAction } from "../components/finance-recovery";
import { useFinanceSubmission } from "../hooks/use-finance-submission";
import { FinanceSelect } from "./finance-select";
import { FinanceDateField } from "./finance-date-field";
import { FinanceMoneyInput } from "./finance-money-input";
import { useRef, useState } from "react";

import { ArrowLeftRight, Save } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import type { EntryCashbox } from "../types/finance-catalog.types";
import { submitFinanceCommand } from "../actions/finance-command.actions";
import { parseMoneyInput, centsToDecimal } from "../utils/finance-money";
export type TransferRow = {
  id: string;
  date: string;
  sourceCashboxId: string;
  targetCashboxId: string;
  amountCents: number;
  description: string | null;
  revision: number;
  status: string;
};
export function FinanceTransferDialog({
  unit,
  date,
  boxes,
  existing,
  onClose,
}: {
  unit: string;
  date: string;
  boxes: EntryCashbox[];
  existing?: TransferRow;
  onClose: () => void;
}) {
  const submitTracked = useTrackedFinanceAction(submitFinanceCommand);
  const { busy, begin, finish } = useFinanceSubmission();
  const form = useRef<HTMLFormElement>(null),
    key = useRef<string | null>(null),
    pending = useRef<unknown>(null),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  async function save() {
    if (busy || !form.current?.reportValidity() || !begin("SAVE")) return;
    setError("");
    try {
      if (!pending.current) {
        const d = new FormData(form.current),
          replacement = {
            date: String(d.get("date")),
            sourceCashboxId: String(d.get("from")),
            targetCashboxId: String(d.get("to")),
            amountCents: parseMoneyInput(String(d.get("amount"))),
            description: String(d.get("description")),
          };
        key.current ??= crypto.randomUUID();
        const input = existing
          ? {
              kind: "CORRECT_TRANSFER",
              congregationId: unit,
              operationKey: key.current,
              id: existing.id,
              expectedRevision: existing.revision,
              reason: String(d.get("reason")),
              replacement,
            }
          : {
              kind: "TRANSFER",
              congregationId: unit,
              operationKey: key.current,
              ...replacement,
            };
        pending.current = input;
      }
      const result = await submitTracked(pending.current);
      if (!result.ok) {
        setError(result.message);
        setUncertain(result.code === "UNAVAILABLE");
        if (result.code !== "UNAVAILABLE") pending.current = null;
        return;
      }
      onClose();
    } catch {
      if (pending.current) setUncertain(true);
      setError(
        pending.current
          ? "Não foi possível confirmar a transferência. Tente novamente para conferir a mesma operação."
          : "Confira o valor e os caixas.",
      );
    } finally {
      finish();
    }
  }
  return (
    <Modal
      className="finance-transfer-dialog"
      title={existing ? "Corrigir transferência" : "Transferir entre caixas"}
      busy={busy || uncertain}
      onClose={onClose}
      footer={
        <Button className="finance-transfer-submit" loading={busy} onClick={() => void save()}>
          <span className="finance-desktop-only">Confirmar transferência</span>
          <span className="finance-mobile-only finance-button-content">
            {existing ? <Save size={18} aria-hidden="true" /> : <ArrowLeftRight size={18} aria-hidden="true" />}
            {existing ? "Salvar" : "Transferir"}
          </span>
        </Button>
      }
    >
      <form
        ref={form}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {error && <p role="alert">{error}</p>}
        <fieldset
          disabled={busy || uncertain}
          className="stack"
          style={{ border: 0, padding: 0, minWidth: 0 }}
        >
          <p className="notice">
            Movimenta recursos entre caixas desta congregação. Não conta como
            receita, despesa ou base do demonstrativo.
          </p>
          <FinanceDateField label="Data"
            name="date"
            withCalendar
            defaultValue={existing?.date ?? date}
            required
          />
          <div className="grid">
            {[
              {
                name: "from",
                label: "Origem",
                value: existing?.sourceCashboxId,
              },
              {
                name: "to",
                label: "Destino",
                value: existing?.targetCashboxId,
              },
            ].map((f) => (
              <FinanceSelect label={f.label} key={f.name} name={f.name} defaultValue={f.value ?? ""} required>
                <option value="">Selecione</option>
                {boxes
                  .filter((b) => b.status === "ACTIVE")
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </FinanceSelect>
            ))}
          </div>
          <label>
            Valor (R$)
            <FinanceMoneyInput
              name="amount"
              inputMode="decimal"
              required
              defaultValue={
                existing
                  ? centsToDecimal(existing.amountCents).replace(".", ",")
                  : ""
              }
            />
          </label>
          <label>
            Descrição
            <input
              name="description"
              defaultValue={existing?.description ?? ""}
              maxLength={1000}
            />
          </label>
          {existing && (
            <label>
              Justificativa
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}
