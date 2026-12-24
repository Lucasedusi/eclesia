import "server-only";
import { assetScopeSchema } from "@/modules/assets/validations/asset.schemas";
import { PublicRequestBodyError, readBoundedBody } from "@/lib/request-body";

export const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export function failure(message: string, status: number) {
  return Response.json({ status: "error", message }, { status, headers: privateHeaders });
}

export async function readAssetRequest(request: Request, maxBytes: number) {
  const url = new URL(request.url);
  const expected = url.protocol + "//" + (request.headers.get("host") || url.host);
  if (request.headers.get("origin") !== expected || request.headers.get("sec-fetch-site") === "cross-site") {
    return failure("Origem da solicitação inválida.", 403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return failure("Formato inválido.", 415);
  }
  try {
    const input: unknown = JSON.parse(new TextDecoder().decode(await readBoundedBody(request, maxBytes)));
    return { input };
  } catch (error) {
    return failure("Solicitação inválida.", error instanceof PublicRequestBodyError ? error.status : 400);
  }
}

export function readAssetScope(request: Request) {
  return assetScopeSchema.safeParse({
    accessId: request.headers.get("X-Asset-Access"),
    headquartersId: request.headers.get("X-Asset-Headquarters"),
  });
}
