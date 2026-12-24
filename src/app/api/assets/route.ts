import { revalidatePath } from "next/cache";
import { privateHeaders, readAssetRequest } from "./request";
import { saveAsset, type AssetSaveResult } from "@/modules/assets/services/asset.service";

function reply(body: AssetSaveResult, status: number) {
  return Response.json(body, { status, headers: privateHeaders });
}

export async function POST(request: Request) {
  const parsed = await readAssetRequest(request, 24 * 1024);
  if (parsed instanceof Response) return parsed;
  const result = await saveAsset(parsed.input);
  if (result.status === "success") {
    // A route handler invalidates the next visit without rendering a second, unfiltered list.
    revalidatePath("/patrimonio");
    return reply(result, 200);
  }
  return reply(result, result.status === "conflict" ? 409 : 400);
}
