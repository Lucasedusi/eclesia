"use client";
import { useState, type ComponentProps } from "react";
import { Modal } from "@/components/ui/modal";
import { FinanceEntryForm } from "./finance-entry-form";
function focusEntry(dialog: HTMLElement) {
  if (window.matchMedia("(max-width: 760px)").matches) return dialog;
  return dialog.querySelector<HTMLElement>("[data-person-search], select:required:invalid, [data-entry-amount]");
}

export function FinanceTransactionDrawer(
  props: ComponentProps<typeof FinanceEntryForm> & { onClose: () => void },
) {
  const [status, setStatus] = useState({ dirty: false, busy: false });
  return (
    <Modal
      title={
        props.initialTransaction
          ? "Corrigir lançamento"
          : props.direction === "EXPENSE"
            ? "Nova saída"
            : "Nova entrada"
      }
      description={<><span className="finance-desktop-only">A confirmação registra o lançamento e atualiza o caixa.</span><span className="finance-mobile-only">A confirmação registra o lançamento.</span></>}
      className="finance-drawer finance-entry-drawer"
      busy={status.busy}
      initialFocus={props.initialTransaction ? undefined : focusEntry}
      onClose={() => {
        if (
          !status.busy &&
          (!status.dirty ||
            window.confirm("Descartar as alterações deste lançamento?"))
        )
          props.onClose();
      }}
    >
      <FinanceEntryForm {...props} onStatusChange={setStatus} />
    </Modal>
  );
}
