import "server-only";
import { PublicRequestBodyError, readBoundedBody } from "@/lib/request-body";

export { PublicRequestBodyError };

export async function readBoundedJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const body = await readBoundedBody(request, maxBytes);
  try {
    return JSON.parse(new TextDecoder().decode(body)) as unknown;
  } catch {
    throw new PublicRequestBodyError("Solicitação inválida.", 400);
  }
}
