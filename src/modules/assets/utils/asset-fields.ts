import { congregationUtilities } from "@/modules/organization/constants/congregation-utilities";
import type { AssetCategory } from "../constants/assets";

export const emptyAsset = {
  category: "" as AssetCategory | "", name: "", location: "", unit_value: "", quantity: "1", is_estimated: false,
  acquired_on: "", notes: "", land_area_m2: "", built_area_m2: "", dimensions: "", registry_number: "",
  block_number: "", lot_number: "", water_account: "", energy_unit: "", license_plate: "", renavam: "",
  vehicle_year: "", brand: "", model: "", serial_number: "",
};

export type AssetDraft = typeof emptyAsset;
export type AssetField = keyof AssetDraft;

export const labels = {
  category: "Categoria", name: "Nome do bem", location: "Local", unit_value: "Valor do bem", quantity: "Quantidade",
  is_estimated: "Valor estimado", acquired_on: "Data de aquisição", notes: "Observações",
  land_area_m2: "Área do terreno (m²)", built_area_m2: "Área construída (m²)", dimensions: "Medidas adicionais",
  registry_number: "Matrícula", block_number: "Quadra", lot_number: "Lote",
  water_account: congregationUtilities[1].label, energy_unit: congregationUtilities[0].label,
  license_plate: "Placa", renavam: "RENAVAM", vehicle_year: "Ano", brand: "Marca", model: "Modelo",
  serial_number: "Número de série",
} satisfies Record<AssetField, string>;

export function isProperty(category: AssetDraft["category"]) {
  return category === "REAL_ESTATE" || category === "LAND";
}

export function fieldLabel(key: AssetField, values: AssetDraft) {
  if (key === "location" && isProperty(values.category)) return "Endereço ou localização";
  if (key === "unit_value" && Number(values.quantity) > 1) return "Valor unitário";
  if (key === "land_area_m2" && values.category === "LAND") return "Área total (m²)";
  return labels[key];
}

// When the estimate does not have its own cell, it shares the price control.
export function assetLayout(category: AssetDraft["category"]) {
  const main: AssetField[] = ["category", "name", "unit_value"];
  const extra: AssetField[] = [];
  switch (category) {
    case "REAL_ESTATE":
      main.push("location", "land_area_m2", "built_area_m2", "water_account", "energy_unit");
      extra.push("dimensions", "registry_number");
      break;
    case "LAND":
      main.push("is_estimated", "location", "land_area_m2", "block_number", "lot_number");
      extra.push("dimensions", "registry_number");
      break;
    case "VEHICLE":
      main.push("is_estimated", "license_plate", "renavam", "brand", "model");
      extra.push("vehicle_year", "location");
      break;
    case "TOOLS":
      main.push("quantity", "location", "serial_number");
      extra.push("brand", "model");
      break;
    case "FURNITURE":
      main.push("quantity", "location", "is_estimated");
      break;
    case "SOUND":
    case "MEDIA":
    case "ELECTRONICS":
      main.push("is_estimated", "location", "serial_number");
      extra.push("brand", "model");
      break;
    default:
      main.push("location");
  }
  extra.push("acquired_on", "notes");
  return { main, extra };
}

export function assetCharacteristics(values: AssetDraft) {
  const { main, extra } = assetLayout(values.category);
  return [...main, ...extra].filter(key =>
    !["category", "name", "unit_value", "quantity", "is_estimated", "location", "acquired_on", "notes"].includes(key)
    && values[key]);
}

export function changeCategory(current: AssetDraft, category: AssetDraft["category"]) {
  const { main, extra } = assetLayout(category);
  const allowed = new Set<AssetField>([...main, ...extra, "is_estimated"]);
  const values = { ...current, category };
  const removed: AssetField[] = [];
  for (const key of Object.keys(values) as AssetField[]) {
    if (key === "is_estimated" || key === "category" || allowed.has(key)) continue;
    if (values[key].trim() && values[key] !== emptyAsset[key]) removed.push(key);
    values[key] = emptyAsset[key];
  }
  return { values, removed };
}

// Inputs accept decimal comma or dot, with optional Brazilian thousands groups before a comma.
export function decimal(value: string) {
  const text = value.trim();
  if (!/^(?:\d{1,12}(?:[.,]\d{1,2})?|\d{1,3}(?:\.\d{3}){1,3},\d{1,2})$/.test(text)) return null;
  const [integer, fraction = ""] = (text.includes(",") ? text.replaceAll(".", "").replace(",", ".") : text).split(".");
  const result = integer.replace(/^0+(?=\d)/, "") + "." + fraction.padEnd(2, "0");
  return result === "0.00" ? null : result;
}

export function assetTotal(price: string, quantity: string) {
  const amount = decimal(price);
  if (!amount || !/^[1-9]\d{0,9}$/.test(quantity) || Number(quantity) > 2147483647) return null;
  const cents = (BigInt(amount.replace(".", "")) * BigInt(quantity)).toString().padStart(3, "0");
  return cents.slice(0, -2) + "." + cents.slice(-2);
}
