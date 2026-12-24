import { exportAssetPdf } from "@/modules/assets/services/asset-export.service";
import { assetPdfSchema, assetScopeSchema } from "@/modules/assets/validations/asset.schemas";
import { failure, privateHeaders, readAssetRequest } from "../request";

export async function POST(request: Request) {
  const parsed = await readAssetRequest(request, 1024);
  if (parsed instanceof Response) return parsed;
  const target = assetPdfSchema.safeParse(parsed.input);
  const scope = assetScopeSchema.safeParse({
    accessId: request.headers.get("X-Asset-Access"),
    headquartersId: request.headers.get("X-Asset-Headquarters"),
  });
  if (!target.success || !scope.success) return failure("Solicitação inválida.", 400);
  try {
    const result = await exportAssetPdf(scope.data, target.data);
    if (result.status !== 200) return failure(result.message, result.status);
    return new Response(Buffer.from(result.bytes), { headers: {
      ...privateHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="' + result.filename + '"',
    } });
  } catch {
    return failure("Não foi possível gerar o PDF. Tente novamente.", 500);
  }
}
