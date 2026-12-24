import { z } from "zod";
import type { AssetScope } from "./asset.schemas";
import { ASSET_CATEGORIES, ASSET_PAGE_SIZE, ASSET_SEARCH_LIMIT, type AssetCategory } from "../constants/assets";

const category = z.enum(Object.keys(ASSET_CATEGORIES) as AssetCategory[]);
const amount = z.string().regex(/^\d+(?:\.\d{1,2}0*)?$/);

export const assetFiltersSchema = z.strictObject({
  search: z.string().max(ASSET_SEARCH_LIMIT).trim(),
  category: z.union([category, z.literal("")]),
  page: z.int().positive().max(2147483647),
});

const assetListItem = z.object({
  id: z.uuid(),
  assetNumber: z.string().regex(/^[1-9]\d*$/),
  name: z.string().min(1).max(160),
  category,
  location: z.string().max(300).nullable(),
  quantity: z.int().positive(),
  amount,
  isEstimated: z.boolean(),
});

export const assetPageSchema = z.object({
  headquartersId: z.uuid(),
  page: z.int().positive(),
  total: z.int().nonnegative(),
  units: z.int().nonnegative(),
  amount,
  hasEstimates: z.boolean(),
  items: z.array(assetListItem).max(ASSET_PAGE_SIZE),
});

export type AssetFilters = z.infer<typeof assetFiltersSchema>;
export type AssetPage = Omit<z.infer<typeof assetPageSchema>, "headquartersId">;
export type AssetTotals = Pick<AssetPage, "total" | "units" | "amount" | "hasEstimates">;
export type AssetListItem = z.infer<typeof assetListItem>;
export type AssetPageResult =
  | { status: "success"; data: AssetPage; summary?: AssetTotals; canManage: boolean; canExport: boolean; scope: AssetScope }
  | { status: "configuration" | "error" };
