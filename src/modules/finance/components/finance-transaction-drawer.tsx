"use client";
import { useState, type ComponentProps } from "react";
import { Modal } from "@/components/ui/modal";
import { FinanceEntryForm } from "./finance-entry-form";

function focusEntry(dialog: HTMLElement) {
  if (dialog.classList.contains("entry-guided")) return dialog;
  return dialog.querySelector<HTMLElement>(
    "[data-person-search], select:required:invalid, [data-entry-amount]",
  );
}

function focusCorrection(dialog: HTMLElement) {
  return dialog.querySelector<HTMLElement>("[data-desktop-correction]");
}

export function FinanceTransactionDrawer(
  props: ComponentProps<typeof FinanceEntryForm> & { onClose: () => void },
) {
  const [status, setStatus] = useState({ dirty: false, busy: false });
  // The portal only mounts in the browser. Keep the layout chosen at opening
  // stable across rotation, keyboard resize and temporary viewport changes.
  const [openedSmall] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches,
  );
  const guided = openedSmall && !props.bankImport;
  return (
    <Modal
      title={
        props.initialTransaction
          ? "Corrigir lançamento"
          : props.direction === "EXPENSE"
            ? "Nova saída"
            : "Nova entrada"
      }
      description={
        guided ? undefined : (
          <>
            <span className="finance-desktop-only">
              {props.initialTransaction
                ? "A correção ficará registrada no histórico do lançamento."
                : "A confirmação registra o lançamento e atualiza o caixa."}
            </span>
            <span className="finance-mobile-only">A confirmação registra o lançamento.</span>
          </>
        )
      }
      className={
        guided
          ? "finance-drawer finance-entry-drawer entry-guided"
          : props.bankImport ? "finance-drawer finance-entry-drawer" : "finance-drawer finance-entry-drawer entry-desktop"
      }
      busy={status.busy}
      initialFocus={props.initialTransaction && !guided ? focusCorrection : focusEntry}
      onClose={() => {
        if (
          !status.busy &&
          (!status.dirty || window.confirm("Descartar as alterações deste lançamento?"))
        )
          props.onClose();
      }}
    >
      <FinanceEntryForm {...props} guided={guided} onStatusChange={setStatus} />
    </Modal>
  );
}
