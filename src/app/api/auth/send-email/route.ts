import { Webhook } from "standardwebhooks";
import { deliverAuthEmail } from "@/lib/email/auth-email";
import { readBoundedBody, PublicRequestBodyError } from "@/lib/request-body";

function reply(status: number) {
  const body = status === 200 ? {} : { error: { http_code: status, message: "Falha ao processar e-mail." } };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Auth-Email": status === 200 ? "accepted" : "rejected" } });
}

export async function POST(request: Request) {
  const secret = process.env.SEND_EMAIL_HOOK_SECRET?.replace(/^v1,/, "");
  if (!secret) return reply(503);
  const id = request.headers.get("webhook-id");
  if (!id || id.length > 200) return reply(401);

  let payload: unknown;
  try {
    const bytes = await readBoundedBody(request, 64 * 1024);
    payload = new Webhook(secret).verify(bytes, Object.fromEntries(request.headers));
  } catch (error) {
    return reply(error instanceof PublicRequestBodyError ? error.status : 401);
  }

  try {
    const result = await deliverAuthEmail(payload, id);
    if (result === "SENT") return reply(200);
    console.error("[auth-email]", { stage: "delivery", reason: result });
    return reply(result === "INVALID_MESSAGE" ? 400 : 502);
  } catch {
    console.error("[auth-email]", { stage: "delivery", reason: "INTERNAL_ERROR" });
    return reply(500);
  }
}
