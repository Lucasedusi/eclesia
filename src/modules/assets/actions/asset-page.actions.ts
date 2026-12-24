"use server";

import { readAssetPage } from "../services/asset-page.service";
import { readAsset } from "../services/asset.service";

export async function listAssetsAction(input: unknown, refreshSummary = false) {
  return readAssetPage(input, refreshSummary === true);
}

export async function getAssetAction(input: unknown) {
  return readAsset(input);
}
