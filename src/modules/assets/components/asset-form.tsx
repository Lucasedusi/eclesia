"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Save } from "lucide-react";
import { DateField } from "@/components/form/pickers/date-field";
import { Button } from "@/components/ui/button";
import { FinanceMoneyInput } from "@/modules/finance/components/finance-money-input";
import { OrganizationDialogContents } from "@/modules/organization/components/organization-dialog-frame";
import * as S from "@/modules/organization/components/organization.styles";
import { todayLocal } from "@/utils/civil-date";
import { ASSET_CATEGORIES } from "../constants/assets";
import type { AssetRecord, AssetSaveResult } from "../services/asset.service";
import {
  assetLayout, assetTotal, changeCategory, emptyAsset, fieldLabel,
  isProperty, labels, type AssetDraft, type AssetField,
} from "../utils/asset-fields";
import { formatAssetAmount } from "../utils/asset-format";
import { assetSchema } from "../validations/asset.schemas";
import type { AssetDialogProps } from "./asset-dialog";
import styles from "./asset-dialog.module.css";

const limits: Partial<Record<AssetField, number>> = {
  name: 160, location: 300, quantity: 10, land_area_m2: 20, built_area_m2: 20,
  dimensions: 160, registry_number: 80, block_number: 40, lot_number: 40, water_account: 64,
  energy_unit: 64, license_plate: 8, renavam: 11, vehicle_year: 4, brand: 100, model: 100, serial_number: 120,
};
const placeholders: Partial<Record<AssetField, string>> = {
  name: "Como o bem é identificado?", dimensions: "12 m de frente, 30 m de fundo",
  license_plate: "ABC1234 ou ABC1D23", renavam: "9 ou 11 dígitos", vehicle_year: "AAAA",
  built_area_m2: "0,00", land_area_m2: "0,00", location: "Sala, setor ou endereço",
};
type Errors = Partial<Record<AssetField, string>>;

export function AssetForm({ record, scope, filters, onClose, onRetry, onSaved }: AssetDialogProps & { record: AssetRecord | null }) {
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(record?.values ?? emptyAsset);
  const [pending, setPending] = useState(false);
  const [change, setChange] = useState<ReturnType<typeof changeCategory> | null>(null);
  const [failure, setFailure] = useState<Exclude<AssetSaveResult, { status: "success" }> | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [expanded, setExpanded] = useState(false);
  const { main, extra } = assetLayout(values.category);
  const grouped = Number(values.quantity) > 1;
  const total = grouped ? assetTotal(values.unit_value, values.quantity) : null;
  const blocked = !!change || pending;

  function update(key: AssetField, value: string | boolean) {
    setValues(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined, ...(key === "serial_number" ? { quantity: undefined } : {}) }));
    if (failure?.status === "error") setFailure(null);
  }

  function applyCategory(next: AssetDraft) {
    setValues(next);
    setErrors({});
    setChange(null);
    if (failure?.status === "error") setFailure(null);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) form.current?.querySelector("select")?.focus({ preventScroll: true });
    });
  }

  function showErrors(fields: Errors) {
    setErrors(fields);
    if (extra.some(key => fields[key])) setExpanded(true);
    requestAnimationFrame(() => {
      const first = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: "nearest" });
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked || failure?.status === "conflict") return;
    const parsed = assetSchema.safeParse(values);
    const fields: Errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) fields[issue.path[0] as AssetField] ??= issue.message;
    }
    const date = document.getElementById(formId + "-acquired_on");
    if (date instanceof HTMLInputElement && date.validity.customError) fields.acquired_on = "Informe uma data válida até hoje.";
    if (Object.keys(fields).length) return showErrors(fields);
    setPending(true);
    setFailure(null);
    try {
      const response = await fetch("/api/assets", {
        method: "POST", credentials: "same-origin", redirect: "error", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, target: record && { id: record.id, revision: record.revision }, values, filters }),
      });
      const result: AssetSaveResult = await response.json();
      if (result.status === "success") return onSaved(result.page, values);
      setFailure(result);
      showErrors(result.status === "error" ? result.fields ?? {} : {});
    } catch {
      setFailure({ status: "error", message: "Não foi possível confirmar a gravação. Confira a lista antes de tentar novamente." });
      showErrors({});
    } finally {
      setPending(false);
    }
  }

  const estimated = <label className={styles.estimate}>
    <input type="checkbox" name="is_estimated" checked={values.is_estimated}
      onChange={event => update("is_estimated", event.target.checked)} /> Valor estimado
  </label>;

  function field(key: AssetField) {
    const id = formId + "-" + key;
    const label = fieldLabel(key, values);
    const required = ["category", "name", "unit_value", "quantity"].includes(key)
      || (key === "location" && isProperty(values.category)) || key === "license_plate" || key === "renavam";
    const common = {
      id, name: key, required, "aria-label": label,
      "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? id + "-error" : undefined,
    };
    const money = key === "unit_value";
    const numeric = key === "quantity" || key === "vehicle_year" || key === "renavam";
    const decimalInput = key === "land_area_m2" || key === "built_area_m2";
    return <div className={styles.field} key={key}>
      <div className={styles.caption}>
        {key === "is_estimated" ? <span>Tipo de valor</span>
          : <label htmlFor={id}>{label}{required && " *"}</label>}
        {money && !main.includes("is_estimated") && estimated}
      </div>
      {key === "category" ? (
        <S.SelectControl {...common} value={values.category} onChange={event => {
          const next = changeCategory(values, event.target.value as AssetDraft["category"]);
          if (next.removed.length) {
            setChange(next);
            requestAnimationFrame(() => form.current?.querySelector<HTMLButtonElement>('[role="alert"] button')?.focus());
          }
          else applyCategory(next.values);
        }}>
          <option value="" disabled>Selecione uma categoria</option>
          {Object.entries(ASSET_CATEGORIES).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </S.SelectControl>
      ) : key === "is_estimated" ? <div className={styles.estimateBox} role="group" aria-label="Tipo de valor">{estimated}</div>
        : key === "acquired_on" ? <DateField {...common} className={styles.date} label={label} value={values.acquired_on} hideLabel
            max={todayLocal()} onChange={value => update(key, value)} />
        : key === "notes" ? <S.Textarea {...common} className={styles.notes} rows={1} maxLength={1000} value={values.notes}
            placeholder="Informações adicionais" onChange={event => update(key, event.target.value)} />
        : money ? <S.Control as={FinanceMoneyInput} {...common} value={values.unit_value} maxLength={18}
            placeholder="0,00" onChange={event => update(key, event.currentTarget.value)} />
        : <S.Control {...common} value={values[key]} maxLength={limits[key]} placeholder={placeholders[key]}
            inputMode={numeric ? "numeric" : decimalInput ? "decimal" : "text"}
            onChange={event => update(key, key === "license_plate" ? event.target.value.toUpperCase() : event.target.value)} />}
      {errors[key] && <S.FieldError id={id + "-error"}>{errors[key]}</S.FieldError>}
    </div>;
  }

  return <OrganizationDialogContents busy={pending} footer={
    <S.ModalFooter className={styles.footer}>
      <span>{total && <>Valor total <strong>{formatAssetAmount(total)}</strong></>}</span>
      <div>
        <Button variant="outline" onClick={onClose} disabled={pending}>Cancelar</Button>
        <Button type="submit" form={formId} loading={pending} disabled={blocked || failure?.status === "conflict"}>
          {!pending && <Save size={16} />}{pending ? "Salvando..." : "Salvar bem"}
        </Button>
      </div>
    </S.ModalFooter>
  }>
    <S.Form id={formId} ref={form} autoComplete="off" noValidate onSubmit={submit} className={styles.form}>
      {failure && <S.FormAlert role="alert" tabIndex={-1}>
        {failure.message}
        {failure.status === "conflict" && <Button size="sm" variant="outline" onClick={onRetry}>Recarregar ficha</Button>}
      </S.FormAlert>}
      {change && <div role="alert" className={styles.confirm}>
        <p>Se você mudar para {change.values.category && ASSET_CATEGORIES[change.values.category]}, estes dados serão removidos ao salvar.</p>
        <strong>{change.removed.map(key => labels[key]).join(", ")}</strong>
        <div><Button size="sm" variant="outline" onClick={() => applyCategory(values)}>Manter categoria</Button>
          <Button size="sm" onClick={() => applyCategory(change.values)}>Confirmar troca</Button></div>
      </div>}
      <fieldset disabled={blocked}>
        <S.FieldGrid className={styles.grid}>{main.map(field)}</S.FieldGrid>
        {grouped && <S.FormIntro>Agrupe somente itens iguais, no mesmo local e com o mesmo valor unitário.</S.FormIntro>}
        <button type="button" className={styles.more} aria-expanded={expanded} aria-controls={formId + "-extra"}
          onClick={() => setExpanded(!expanded)}>Informações complementares <ChevronDown size={16} /></button>
        <div id={formId + "-extra"} hidden={!expanded}>
          <S.FieldGrid className={styles.grid}>{extra.map(field)}</S.FieldGrid>
        </div>
      </fieldset>
    </S.Form>
  </OrganizationDialogContents>;
}
