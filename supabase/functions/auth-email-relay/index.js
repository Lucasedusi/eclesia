import { Webhook } from "npm:standardwebhooks@1.4.2";

// Only this destination receives the deployment credential. Never follow a redirect.
const endpoint = "https://staging.eklesias.com.br/api/auth/send-email";
const maxBytes = 64 * 1024;

function reply(status) {
  const body = status === 200 ? {} : { error: { http_code: status, message: "Falha ao processar e-mail." } };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

Deno.serve(async request => {
  if (request.method !== "POST") return reply(405);
  const secret = Deno.env.get("SEND_EMAIL_HOOK_SECRET");
  const credential = Deno.env.get("AUTH_EMAIL_VERCEL_BYPASS");
  if (!secret || !credential) return reply(503);
  const headers = new Headers({ "content-type": "application/json" });
  for (const name of ["webhook-id", "webhook-timestamp", "webhook-signature"]) {
    const value = request.headers.get(name);
    if (!value) return reply(401);
    headers.set(name, value);
  }

  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  try {
    if (!request.body) return reply(400);
    for await (const chunk of request.body) {
      if (size + chunk.byteLength > maxBytes) return reply(413);
      bytes.set(chunk, size);
      size += chunk.byteLength;
    }
    new Webhook(secret.replace(/^v1,/, "")).verify(bytes.subarray(0, size), Object.fromEntries(headers));
  } catch {
    return reply(401);
  }

  headers.set("x-vercel-protection-bypass", credential);
  try {
    const result = await fetch(endpoint, {
      method: "POST", headers, body: bytes.subarray(0, size),
      redirect: "error", signal: AbortSignal.timeout(4100),
    });
    const outcome = result.headers.get("x-auth-email");
    await result.body?.cancel();
    if (result.status === 200 && outcome === "accepted") return reply(200);
    if (result.status === 400 && outcome === "rejected") return reply(400);
    console.error("[auth-email]", { stage: "relay", status: result.status });
    return reply(502);
  } catch {
    console.error("[auth-email]", { stage: "relay", reason: "UNAVAILABLE" });
    return reply(502);
  }
});
