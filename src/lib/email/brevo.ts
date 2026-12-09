import "server-only";
import { APP_CONFIG } from "@/constants/app";
import { fetch as fetchThroughProxy, ProxyAgent } from "undici";

type BrevoMessage = {
  to: { email: string; name?: string };
  subject: string;
  idempotencyKey?: string;
} & (
  | { kind: "convite-de-acesso"; htmlContent: string }
  | { kind: "autenticacao"; textContent: string }
);

export type BrevoResult =
  | { ok: true; messageId: string | null }
  | { ok: false; reason: "NOT_CONFIGURED" | "DELIVERY_FAILED" };

const emailEndpoint = "https://api.brevo.com/v3/smtp/email";

function createFixieAgent(value: string) {
  const url = new URL(value);
  // The integration may supply its port-80 URL. Fixie accepts the same credentials over TLS.
  if (url.protocol === "http:" && !url.port && url.hostname.endsWith(".usefixie.com")) {
    url.protocol = "https:";
  }
  if (url.protocol !== "https:" || !url.username || !url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("INVALID_FIXIE_CONFIGURATION");
  }
  const credentials = decodeURIComponent(url.username) + ":" + decodeURIComponent(url.password);
  return new ProxyAgent({ uri: url.origin, token: "Basic " + Buffer.from(credentials).toString("base64") });
}

export async function sendBrevoEmail(message: BrevoMessage): Promise<BrevoResult> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const configuredName = process.env.BREVO_SENDER_NAME?.trim();
  const senderName = !configuredName || /^e[ck]l[ée]sias\b/i.test(configuredName)
    ? APP_CONFIG.fullName
    : configuredName;

  if (!apiKey || !senderEmail || (message.kind === "autenticacao" && !process.env.FIXIE_URL)) {
    return { ok: false, reason: "NOT_CONFIGURED" };
  }

  let proxy: ProxyAgent | undefined;
  try {
    const options = {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [message.to],
        subject: message.subject,
        ...(message.kind === "autenticacao"
          ? { textContent: message.textContent }
          : { htmlContent: message.htmlContent }),
        tags: ["eclesias", message.kind],
        ...(message.idempotencyKey && { headers: { idempotencyKey: message.idempotencyKey } }),
      }),
      cache: "no-store" as const,
      redirect: "error" as const,
      signal: AbortSignal.timeout(message.kind === "autenticacao" ? 3200 : 10_000),
    };
    if (process.env.FIXIE_URL) proxy = createFixieAgent(process.env.FIXIE_URL);
    const response = proxy
      ? await fetchThroughProxy(emailEndpoint, { ...options, dispatcher: proxy })
      : await fetch(emailEndpoint, options);
    if (message.kind === "autenticacao" && response.status === 400) {
      const failure = await response.json() as { code?: string; message?: string };
      if (failure.code === "duplicate_parameter" && failure.message?.includes("idempotency")) {
        return { ok: true, messageId: null };
      }
      return { ok: false, reason: "DELIVERY_FAILED" };
    }
    if (!response.ok) {
      await response.body?.cancel();
      return { ok: false, reason: "DELIVERY_FAILED" };
    }

    const payload = (await response.json()) as { messageId?: string };
    return { ok: true, messageId: payload.messageId ?? null };
  } catch {
    return { ok: false, reason: "DELIVERY_FAILED" };
  } finally {
    await proxy?.close().catch(() => {});
  }
}
