"use server";

import { readAssetPage } from "../services/asset-page.service";
import { readAsset } from "../services/asset.service";

export async function listAssetsAction(input: unknown) {
  return readAssetPage(input);
}

export async function getAssetAction(input: unknown) {
  return readAsset(input);
}
