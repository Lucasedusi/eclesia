import { useRef, useState, type ChangeEventHandler } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { dismissFinanceOptions, useFinanceDialogBack } from "../hooks/use-finance-dialog-back";
import { useFinanceMobileViewport } from "../hooks/use-finance-entry-viewport";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import { advancedValues, countAdvanced, type AdvancedValues } from "../utils/finance-transaction-filters";
import { FinanceSelect } from "./finance-select";

type Fields = {
  values: AdvancedValues;
  catalogs: FinanceEntryCatalogs;
  onChange: ChangeEventHandler<HTMLSelectElement>;
  mobile?: boolean;
};

export function TransactionFilterFields({ values, catalogs, onChange, mobile = false }: Fields) {
  const choices = {
    categoryId: { label: "Categoria", items: catalogs.categories, all: "Todas" },
    titheClassificationId: { label: "Classificação do dízimo", items: catalogs.classifications, all: "Todas" },
    departmentId: { label: "Departamento", items: catalogs.departments, all: "Todos" },
    cashboxId: { label: "Caixa ou conta", items: catalogs.cashboxes, all: "Todos" },
    paymentMethodId: { label: "Forma de pagamento", items: catalogs.paymentMethods, all: "Todas" },
  };
  const order = mobile
    ? ["categoryId", "departmentId", "titheClassificationId", "cashboxId", "paymentMethodId"] as const
    : ["titheClassificationId", "departmentId", "categoryId", "cashboxId", "paymentMethodId"] as const;
  const bind = (key: keyof AdvancedValues) => mobile ? { value: values[key] } : { defaultValue: values[key] };
  return <>
    <FinanceSelect guided={mobile} label="Situação" name="status" onChange={onChange} {...bind("status")}>
      <option value="ALL">Todas</option>
      <option value="CONFIRMED">Confirmados</option>
      <option value="CANCELLED">Cancelados</option>
    </FinanceSelect>
    {order.map(key => {
      const { label, items, all } = choices[key];
      return (
        <FinanceSelect guided={mobile} alwaysSearch={key === "categoryId" || key === "titheClassificationId"}
          key={key} label={label} name={key} onChange={onChange} {...bind(key)}>
          <option value="">{mobile ? all : "Todos"}</option>
          {items.map(item => <option key={item.id} value={item.id}>
            {item.name}{item.status === "INACTIVE" ? " (inativo)" : ""}
          </option>)}
        </FinanceSelect>
      );
    })}
  </>;
}

export function MobileTransactionFilters({ values, catalogs, onClose, onApply }: {
  values: AdvancedValues;
  catalogs: FinanceEntryCatalogs;
  onClose: () => void;
  onApply: (draft: AdvancedValues) => void;
}) {
  const [draft, setDraft] = useState(values);
  const panel = useRef<HTMLDivElement>(null);
  useFinanceMobileViewport(panel);
  const finish = useFinanceDialogBack(true, () => {
    if (!dismissFinanceOptions(panel.current)) onClose();
  });
  function apply() {
    const changed = (Object.keys(draft) as (keyof AdvancedValues)[]).some(key => draft[key] !== values[key]);
    if (!changed) return onClose();
    finish(() => onApply(draft));
  }
  return (
    <Modal title="Filtros" className="finance-drawer finance-mobile-surface finance-filter-panel" onClose={onClose}>
      <div ref={panel} className="finance-filter-draft">
        <div className="entry-scroll stack" data-entry-scroll="">
          <TransactionFilterFields mobile catalogs={catalogs} values={draft} onChange={event => {
            const { name, value } = event.currentTarget;
            setDraft(current => ({ ...current, [name]: value }));
          }} />
          {draft.memberId && <Button variant="outline" onClick={() => setDraft({ ...draft, memberId: "" })}>
            Remover filtro de membro
          </Button>}
        </div>
        <div className="entry-step-actions">
          <div className="entry-step-row">
            <Button variant="outline" disabled={!countAdvanced(draft)} onClick={() => setDraft(advancedValues({}))}>
              Limpar filtros
            </Button>
            <Button onClick={apply}>Aplicar filtros</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
