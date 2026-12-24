import { exportAssetReport } from "@/modules/assets/services/asset-export.service";
import { assetReportOptionsSchema } from "@/modules/assets/validations/asset-page.schemas";
import { failure, privateHeaders, readAssetRequest, readAssetScope } from "../request";

export async function POST(request: Request) {
  const parsed = await readAssetRequest(request, 1024);
  if (parsed instanceof Response) return parsed;
  const options = assetReportOptionsSchema.safeParse(parsed.input);
  const scope = readAssetScope(request);
  if (!options.success || !scope.success) return failure("Solicitação inválida.", 400);
  try {
    const result = await exportAssetReport(scope.data, options.data);
    if (result.status !== 200) return failure(result.message, result.status);
    return new Response(Buffer.from(result.bytes), { headers: {
      ...privateHeaders,
      "Content-Type": options.data.format === "pdf" ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="' + result.filename + '"',
    } });
  } catch {
    return failure("Não foi possível gerar o relatório. Tente novamente.", 500);
  }
}
