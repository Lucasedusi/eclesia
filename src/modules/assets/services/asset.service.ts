import "server-only";

import { measureServerOperation } from "@/lib/performance/server-performance";
import { getRenderClient } from "@/lib/supabase/render-client";
import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import { decimal, type AssetDraft, type AssetField } from "../utils/asset-fields";
import { formatAssetPrice } from "../utils/asset-format";
import type { AssetPageResult } from "../validations/asset-page.schemas";
import { assetReadSchema, assetWriteSchema, type AssetValues } from "../validations/asset.schemas";
import { loadAssetPage, requireAssetAccess } from "./asset-page.service";

export type AssetRecord = { id: string; revision: number; assetNumber: string; values: AssetDraft };
type Failure = { status: "error"; message: string; fields?: Partial<Record<AssetField, string>> };
export type AssetReadResult = { status: "success"; data: AssetRecord } | Failure;
export type AssetSaveResult =
  | { status: "success"; id: string; page: AssetPageResult }
  | { status: "conflict"; message: string }
  | Failure;

const accessError: Failure = { status: "error", message: "Confira seu acesso à Catedral e recarregue a página." };
const readError: Failure = { status: "error", message: "Não foi possível consultar este bem." };
const conflict = { status: "conflict", message: "O bem foi alterado ou ficou indisponível. Recarregue a ficha para conferir os dados atuais." } as const;
const metrics = { route: "/patrimonio", supabaseCalls: 1 };

export async function readAsset(input: unknown): Promise<AssetReadResult> {
  const { church, access } = await requireAssetAccess();
  const parsed = assetReadSchema.safeParse(input);
  if (!parsed.success || parsed.data.scope.accessId !== access.id) return accessError;
  const { id, scope } = parsed.data;
  try {
    const client = await getRenderClient();
    const data = await loadAssetRecord(client, church.id, scope.headquartersId, id);
    return data ? { status: "success", data } : readError;
  } catch {
    return readError;
  }
}

export async function loadAssetRecord(
  client: Awaited<ReturnType<typeof getRenderClient>>, churchId: string, headquartersId: string, id: string,
): Promise<AssetRecord | null> {
  const { data, error } = await measureServerOperation("assets.details", () =>
    client.from("church_assets").select(`
      id, revision, asset_number::text, category, name, location, unit_value::text, quantity,
      is_estimated, acquired_on, notes, land_area_m2::text, built_area_m2::text, dimensions,
      registry_number, block_number, lot_number, water_account, energy_unit, license_plate,
      renavam, vehicle_year, brand, model, serial_number
    `).eq("church_id", churchId).eq("congregation_id", headquartersId)
      .eq("id", id).is("deleted_at", null).maybeSingle(), metrics);
  if (error) throw new Error("ASSET_READ_FAILED");
  if (!data) return null;
  return {
    id, revision: data.revision, assetNumber: data.asset_number,
    values: {
      name: data.name, category: data.category as AssetDraft["category"], location: data.location ?? "",
      unit_value: formatAssetPrice(data.unit_value), quantity: String(data.quantity),
      is_estimated: data.is_estimated, acquired_on: data.acquired_on ?? "", notes: data.notes ?? "",
      land_area_m2: data.land_area_m2?.replace(".", ",") ?? "",
      built_area_m2: data.built_area_m2?.replace(".", ",") ?? "",
      dimensions: data.dimensions ?? "", registry_number: data.registry_number ?? "",
      block_number: data.block_number ?? "", lot_number: data.lot_number ?? "",
      water_account: data.water_account ?? "", energy_unit: data.energy_unit ?? "",
      license_plate: data.license_plate ?? "", renavam: data.renavam ?? "",
      vehicle_year: String(data.vehicle_year ?? ""), brand: data.brand ?? "",
      model: data.model ?? "", serial_number: data.serial_number ?? "",
    },
  };
}

// Explicit nulls remove fields from the previous category in the same versioned update.
function assetColumns(v: AssetValues) {
  return {
    category: v.category, name: v.name, location: v.location || null, quantity: Number(v.quantity),
    unit_value: Number(v.unit_value), is_estimated: v.is_estimated, acquired_on: v.acquired_on || null,
    notes: v.notes || null, dimensions: v.dimensions || null, registry_number: v.registry_number || null,
    land_area_m2: v.land_area_m2 ? Number(decimal(v.land_area_m2)) : null,
    built_area_m2: v.built_area_m2 ? Number(decimal(v.built_area_m2)) : null,
    block_number: v.block_number || null, lot_number: v.lot_number || null,
    water_account: v.water_account || null, energy_unit: v.energy_unit || null,
    license_plate: v.license_plate || null, renavam: v.renavam || null,
    vehicle_year: v.vehicle_year ? Number(v.vehicle_year) : null,
    brand: v.brand || null, model: v.model || null, serial_number: v.serial_number || null,
  };
}

export async function saveAsset(input: unknown): Promise<AssetSaveResult> {
  const context = await requireAssetAccess();
  if (!hasPermission(context.permissions, PERMISSIONS.assetsManage)) return accessError;
  const parsed = assetWriteSchema.safeParse(input);
  if (!parsed.success) {
    const fields: Failure["fields"] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "values" && issue.path.length === 2) fields[issue.path[1] as AssetField] = issue.message;
    }
    return { status: "error", message: "Confira os dados do cadastro.", fields };
  }
  const { scope, target, values, filters } = parsed.data;
  if (context.access.id !== scope.accessId) return accessError;
  const churchId = context.church.id;
  const columns = assetColumns(values);
  const failure: Failure = { status: "error", message: "Não foi possível salvar o bem. Confira o cadastro e tente novamente." };
  let savedId: string;
  try {
    const client = await getRenderClient();
    // The trigger independently resolves the active headquarters and rejects a stale ID.
    const mutation = target
      ? client.from("church_assets").update({ ...columns, revision: target.revision + 1 })
          .eq("church_id", churchId).eq("congregation_id", scope.headquartersId)
          .eq("id", target.id).eq("revision", target.revision).is("deleted_at", null)
      : client.from("church_assets").insert({
          ...columns, church_id: churchId, congregation_id: scope.headquartersId,
        });
    const { data, error } = await measureServerOperation(target ? "assets.update" : "assets.create",
      () => mutation.select("id").maybeSingle(), metrics);
    if (error?.code === "23505" && values.category === "VEHICLE") {
      const plate = error.message.includes("plate_idx");
      return {
        status: "error", message: "Já existe um veículo com esta placa ou RENAVAM.",
        fields: plate ? { license_plate: "Placa já cadastrada." } : { renavam: "RENAVAM já cadastrado." },
      };
    }
    if (error?.code === "42501") return accessError;
    if (error) return failure;
    if (!data) return target ? conflict : failure;
    savedId = data.id;
  } catch {
    return failure;
  }
  // A list refresh failure must never prompt a duplicate insert.
  const page = await loadAssetPage(context, filters, true).catch(() => ({ status: "error" as const }));
  return { status: "success", id: savedId, page };
}
