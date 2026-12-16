"use client";
import { FinanceDateField } from "./finance-date-field";
import { FinanceSelect } from "./finance-select";
import type { FinanceUnit } from "../types/finance.types";
import type { PickerPanelProps } from "@/components/form/pickers/picker-select";
import { Modal } from "@/components/ui/modal";
import { useFinanceDesktop } from "../hooks/use-finance-desktop";
import { useFinanceDialogBack } from "../hooks/use-finance-dialog-back";
import { FinanceMobileOptions } from "./finance-entry-options";

function focusOptions(dialog: HTMLElement) {
  return dialog.querySelector<HTMLElement>('[role="listbox"]');
}

function CongregationOptions(props: PickerPanelProps) {
  const finish = useFinanceDialogBack(true, props.dismiss);
  return (
    <Modal title="Selecionar congregação" onClose={props.dismiss} initialFocus={focusOptions}
      className="finance-drawer finance-mobile-surface finance-unit-panel">
      <FinanceMobileOptions {...props} label="Selecionar congregação" alwaysSearch
        choose={choice => finish(() => props.choose(choice))} />
    </Modal>
  );
}

export function FinanceContextBar({
  units,
  selectedUnitId,
  month,
  isPending = false,
  onChange,
  transactionPeriod,
}: {
  units: FinanceUnit[];
  selectedUnitId: string;
  month: string;
  isPending?: boolean;
  onChange: (unit: string, month: string) => void;
  transactionPeriod?: React.ReactNode;
}) {
  const desktop = useFinanceDesktop();
  const options = units.map((unit) => (
    <option key={unit.id} value={unit.id}>
      {unit.name}
      {unit.isHeadquarters ? " · Sede" : ""}
    </option>
  ));
  return (
    <div className="finance-context">
      {units.length === 1 ? (
        <label>
          Congregação
          <span className="finance-single-unit">
            {units[0].name}
            {units[0].isHeadquarters ? " · Sede" : ""}
          </span>
        </label>
      ) : (
        <FinanceSelect
          label="Congregação"
          optionsPanel={desktop ? undefined : CongregationOptions}
          disabled={!desktop && isPending}
          fieldClassName="finance-congregation-field"
          popupWidth={480}
          value={selectedUnitId}
          onChange={(e) => onChange(e.target.value, month)}
        >
          {options}
        </FinanceSelect>
      )}
      {transactionPeriod ?? (
        <FinanceDateField
          label="Período"
          withCalendar
          monthOnly
          value={month}
          onChange={(iso) => {
            if (iso && iso !== month) onChange(selectedUnitId, iso);
          }}
        />
      )}
    </div>
  );
}
