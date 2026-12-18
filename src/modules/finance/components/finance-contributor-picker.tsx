"use client";
import { FinanceSelect } from "./finance-select";
import { useState } from "react";
import { ArrowLeftRight, Church, Trash2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ContributorRef } from "../types/finance-command.types";
import { FinanceCongregationPicker } from "./finance-congregation-picker";
import { FinanceContributorSearch, memberDescription } from "./finance-member-search";
export function FinanceContributorPicker({
  unit,
  value,
  label,
  canLookup,
  allowCredential,
  guided = false,
  desktopEntry = false,
  initialKind,
  detail,
  onChange,
  allowCollective = true,
  direction = "INCOME",
}: {
  unit: string;
  value: ContributorRef | null;
  label: string;
  canLookup: boolean;
  allowCredential: boolean;
  guided?: boolean;
  desktopEntry?: boolean;
  initialKind?: ContributorRef["kind"];
  detail?: string;
  onChange: (
    value: ContributorRef | null,
    label: string,
    classification?: string | null,
    description?: string,
  ) => void;
  allowCollective?: boolean;
  direction?: "INCOME" | "EXPENSE";
}) {
  const [kind, setKind] = useState<ContributorRef["kind"]>(
    value?.kind ?? (initialKind === "MEMBER" && !canLookup ? "UNREGISTERED"
      : initialKind ?? (canLookup ? "MEMBER" : "UNREGISTERED")),
  );
  const receivingUnit = kind === "CONGREGATION" && direction === "INCOME" && (desktopEntry || guided);
  const selected = receivingUnit ? value?.kind === "CONGREGATION" : kind === "MEMBER" && value?.kind === "MEMBER";
  const ChoiceIcon = receivingUnit ? Church : UserCheck;
  const entity = receivingUnit ? "congregação" : "pessoa";
  return (
    <div className={desktopEntry ? "desktop-person" : "stack"}>
      <FinanceSelect desktopEntry={desktopEntry} guided={guided} label={direction === "INCOME" ? "Recebido de" : "Pago a"}
        aria-label={`${direction === "INCOME" ? "Recebido de" : "Pago a"} — Identificação`}
        value={kind}
        onChange={(e) => {
          const next = e.target.value as typeof kind;
          setKind(next);
          onChange(
            next === "COLLECTIVE"
              ? { kind: "COLLECTIVE" }
              : next === "UNREGISTERED" || next === "ORGANIZATION"
                ? { kind: next, name: "" }
                : null,
            "",
          );
        }}
      >
        {canLookup && <option value="MEMBER">Pessoa cadastrada</option>}
        <option value="UNREGISTERED">Pessoa não cadastrada</option>
        <option value="CONGREGATION">Congregação</option>
        <option value="ORGANIZATION">Empresa, instituição ou outros</option>
        {direction === "EXPENSE" && (
          <option value="COLLECTIVE">Sem identificação</option>
        )}
        {allowCollective && direction === "INCOME" && (
          <option value="COLLECTIVE">Contribuição coletiva</option>
        )}
      </FinanceSelect>
      {(kind === "UNREGISTERED" || kind === "ORGANIZATION") && (
        <label>
          {kind === "ORGANIZATION" ? "Nome ou identificação" : "Nome da pessoa"}
          <input
            data-person-search
            value={value?.kind === kind ? value.name : ""}
            onChange={(e) =>
              onChange({ kind, name: e.target.value }, e.target.value)
            }
            required
            minLength={2}
            maxLength={160}
          />
        </label>
      )}
      {kind === "CONGREGATION" && !receivingUnit && (
        <FinanceCongregationPicker
          unit={unit}
          value={
            value?.kind === "CONGREGATION"
              ? { id: value.congregationId, name: label }
              : null
          }
          onChange={(option) =>
            onChange(
              option
                ? { kind: "CONGREGATION", congregationId: option.id }
                : null,
              option?.name ?? "",
            )
          }
        />
      )}
      {selected ? (
        <div className="notice finance-selected-person finance-member-choice" tabIndex={guided ? -1 : undefined}>
          <span className="finance-selected-person-identity">
            <ChoiceIcon size={20} aria-hidden="true" />
            <span><strong>{label}</strong>{detail && <small>{detail}</small>}</span>
          </span>
          {guided ? (
            <Button variant="outline" size="sm" className="finance-selected-person-remove"
              aria-label={`Remover ${entity} selecionada`} onClick={() => onChange(null, "")}>
              <Trash2 size={18} aria-hidden="true" />
            </Button>
          ) : (
            <Button variant="outline" size="sm" aria-label={`Trocar ${entity}`} onClick={() => onChange(null, "")}>
              {desktopEntry && <ArrowLeftRight size={15} aria-hidden="true" />}
              {desktopEntry ? "Trocar" : "Trocar pessoa"}
            </Button>
          )}
        </div>
      ) : receivingUnit ? (
        <FinanceContributorSearch congregation desktopEntry={desktopEntry} key={`congregation-${unit}`} unit={unit} guided={guided}
          onSelect={option => onChange({ kind: "CONGREGATION", congregationId: option.id }, option.name)}
        />
      ) : kind === "MEMBER" && canLookup && (
        <FinanceContributorSearch desktopEntry={desktopEntry} key={unit} unit={unit} guided={guided} allowCredential={allowCredential}
          onSelect={(person) => onChange(
            { kind: "MEMBER", memberId: person.id },
            person.name, person.suggestedClassificationId, memberDescription(person),
          )}
        />
      )}
    </div>
  );
}
