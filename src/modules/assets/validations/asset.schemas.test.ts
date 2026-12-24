import { expect, it } from "vitest";
import { ASSET_CATEGORIES, type AssetCategory } from "../constants/assets";
import { emptyAsset, assetLayout, changeCategory, assetTotal, decimal } from "../utils/asset-fields";
import { assetSchema } from "./asset.schemas";

const base = { ...emptyAsset, name: "  Bem  ", unit_value: "1.234,56", category: "OTHER" };
const vehicle = { ...base, category: "VEHICLE", license_plate: "abc-1d23", renavam: "012345678" };

it.each(Object.keys(ASSET_CATEGORIES) as AssetCategory[])("organiza %s em pares sem campos repetidos", category => {
  const { main, extra } = assetLayout(category);
  expect(main.length % 2).toBe(0);
  expect(extra.length % 2).toBe(0);
  const fields = [...main, ...extra];
  expect(new Set(fields).size).toBe(fields.length);
  expect(fields).toEqual(expect.arrayContaining(["category", "name", "location", "unit_value", "acquired_on", "notes"]));
  expect(assetSchema.safeParse({ ...(category === "VEHICLE" ? vehicle : base), category, location: "Centro" }).success).toBe(true);
});

it("normaliza placa, RENAVAM e valores sem perder zeros ou centavos", () => {
  expect(assetSchema.parse(vehicle)).toMatchObject({
    license_plate: "ABC1D23", renavam: "00012345678", name: "Bem", unit_value: "1234.56",
  });
  expect(decimal("12,4")).toBe("12.40");
  expect(assetTotal("999.999.999.999,99", "2147483647")).toBe("2147483646999978525163.53");
  expect(assetTotal("120", "30")).toBe("3600.00");
});

it.each([
  { unit_value: "0" }, { unit_value: "0,009" }, { unit_value: "-1" }, { unit_value: "1e2" },
  { unit_value: "1000000000000" }, { name: "   " }, { license_plate: "ABC1234" },
  { quantity: "2" }, { category: "LAND" }, { category: "REAL_ESTATE" },
  { category: "VEHICLE" }, { ...vehicle, renavam: "1234567890" }, { ...vehicle, license_plate: "A123456" },
  { category: "TOOLS", quantity: "2", serial_number: "001" }, { category: "MEDIA", quantity: "2" },
  { category: "LAND", location: "Centro", water_account: "001" }, { acquired_on: "2023-02-29" },
  { acquired_on: "2999-01-01" }, { church_id: crypto.randomUUID() }, { revision: 9 },
  { category: "REAL_ESTATE", location: "Centro", land_area_m2: "0" }, { category: "FAKE" },
])("rejeita combinações inválidas %#", patch => {
  expect(assetSchema.safeParse({ ...base, ...patch }).success).toBe(false);
});

it("mantém os dados compatíveis ao trocar a categoria e explicita as perdas", () => {
  const original = { ...emptyAsset, category: "TOOLS" as const, name: "Serra", brand: "Marca", quantity: "2" };
  expect(changeCategory(original, "MEDIA")).toMatchObject({
    removed: ["quantity"], values: { name: "Serra", brand: "Marca", quantity: "1" },
  });
  expect(original.quantity).toBe("2");
  const land = changeCategory({ ...emptyAsset, category: "REAL_ESTATE", water_account: "001", registry_number: "022" }, "LAND");
  expect(land.values).toMatchObject({ registry_number: "022", water_account: "" });
  expect(land.removed).toEqual(["water_account"]);
});
