import { z } from "zod";
import { isCivilDate, todayLocal } from "@/utils/civil-date";
import { ASSET_CATEGORIES, type AssetCategory } from "../constants/assets";
import { changeCategory, decimal, isProperty } from "../utils/asset-fields";
import { assetFiltersSchema } from "./asset-page.schemas";

const text = (max: number) => z.string().trim().max(max, "Use até " + max + " caracteres.");
const area = text(20).refine(value => !value || !!decimal(value), "Informe uma área positiva com até duas casas decimais.");

export const assetSchema = z.strictObject({
  category: z.enum(Object.keys(ASSET_CATEGORIES) as AssetCategory[], { error: "Selecione uma categoria." }),
  name: text(160).min(1, "Informe o nome do bem."),
  quantity: text(10).refine(value => /^[1-9]\d*$/.test(value) && Number(value) <= 2147483647, "Informe uma quantidade inteira e positiva."),
  unit_value: text(20).transform(decimal).pipe(z.string({ error: "Informe um valor positivo com até duas casas decimais." })),
  is_estimated: z.boolean(),
  location: text(300),
  acquired_on: text(10).refine(value => !value || (isCivilDate(value) && value <= todayLocal()), "Informe uma data válida até hoje."),
  notes: text(1000),
  land_area_m2: area, built_area_m2: area, dimensions: text(160), registry_number: text(80),
  block_number: text(40), lot_number: text(40), water_account: text(64), energy_unit: text(64),
  license_plate: text(8).transform(value => value.toUpperCase().replace(/^([A-Z]{3})-/, "$1")),
  renavam: text(11).transform(value => /^\d{9}$/.test(value) ? "00" + value : value),
  vehicle_year: text(4).refine(value => !value || /^[1-9]\d{3}$/.test(value), "Informe o ano com quatro dígitos."),
  brand: text(100), model: text(100), serial_number: text(120),
}).superRefine((values, context) => {
  const error = (field: keyof typeof values, message: string) =>
    context.addIssue({ code: "custom", path: [field], message });
  for (const key of changeCategory(values, values.category).removed) {
    error(key, "Campo incompatível com a categoria.");
  }
  if (isProperty(values.category) && !values.location) error("location", "Informe o endereço ou a localização.");
  if (values.category === "VEHICLE") {
    if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(values.license_plate)) error("license_plate", "Use o formato ABC1234 ou ABC1D23.");
    if (!/^\d{11}$/.test(values.renavam)) error("renavam", "Informe 9 ou 11 dígitos.");
  }
  if (values.serial_number && values.quantity !== "1") error("quantity", "Bens com número de série precisam de cadastro individual.");
});

export const assetScopeSchema = z.strictObject({ accessId: z.uuid(), headquartersId: z.uuid() });
export const assetReadSchema = z.strictObject({ scope: assetScopeSchema, id: z.uuid() });
export const assetPdfSchema = z.strictObject({ id: z.uuid(), revision: z.int().positive().max(2147483647) });
export const assetWriteSchema = z.strictObject({
  scope: assetScopeSchema,
  target: z.strictObject({ id: z.uuid(), revision: z.int().positive().max(2147483646) }).nullable(),
  values: assetSchema,
  filters: assetFiltersSchema,
});
export type AssetValues = z.output<typeof assetSchema>;
export type AssetScope = z.infer<typeof assetScopeSchema>;
