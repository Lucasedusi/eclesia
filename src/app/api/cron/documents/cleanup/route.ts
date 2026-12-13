import { cleanupImportParts } from "@/modules/finance/services/finance-import-parts.service";
import { NextResponse } from "next/server";
import { cleanupStaleAdministrativeUploads } from "@/modules/documents/services/document.service";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Cron não configurado." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const result = await cleanupStaleAdministrativeUploads();
    await cleanupImportParts();
    return NextResponse.json(result);
  } catch {
    console.error("[administrative-documents] scheduled cleanup failed");
    return NextResponse.json({ error: "Falha na manutenção agendada." }, { status: 500 });
  }
}
