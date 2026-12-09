import "server-only";

import { APP_CONFIG } from "@/constants/app";
import { createHash } from "node:crypto";
import { z } from "zod";
import { sendBrevoEmail } from "./brevo";

export const STAGING_ORIGIN = "https://staging.eklesias.com.br";
const PRODUCTION_ORIGIN = "https://eklesias.vercel.app";
const approvedOrigins = new Set([STAGING_ORIGIN, PRODUCTION_ORIGIN, "https://eklesias.com.br", "https://www.eklesias.com.br"]);

export function recoveryOrigin() {
  if (process.env.VERCEL_TARGET_ENV === "staging") return STAGING_ORIGIN;
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && approvedOrigins.has(new URL(configured).origin)) return new URL(configured).origin;
  if (process.env.VERCEL) return PRODUCTION_ORIGIN;
  const local = new URL(configured || "http://localhost:3000");
  if (!["localhost", "127.0.0.1"].includes(local.hostname)) throw new Error("INVALID_RECOVERY_ORIGIN");
  return local.origin;
}

const titles = {
  recovery: "Redefina sua senha",
  email_change: "Confirme a alteração de e-mail",
  signup: "Confirme seu e-mail",
  invite: "Aceite seu convite",
  magiclink: "Acesse sua conta",
  reauthentication: "Confirme sua identidade",
};

const schema = z.object({
  user: z.object({ email: z.email(), new_email: z.email().or(z.literal("")).nullish() }),
  email_data: z.object({
    email_action_type: z.enum(["recovery", "signup", "invite", "magiclink", "email_change", "reauthentication"]),
    token_hash: z.string().max(256).nullish(),
    token_hash_new: z.string().max(256).nullish(),
    token: z.string().max(32).nullish(),
    redirect_to: z.string().max(2048).nullish(),
  }),
});

function trustedOrigin(redirectTo?: string | null) {
  if (!redirectTo) return PRODUCTION_ORIGIN;
  if (!URL.canParse(redirectTo)) return null;
  const url = new URL(redirectTo);
  if (url.username || url.password) return null;
  if (approvedOrigins.has(url.origin)) return url.origin;
  if (!process.env.VERCEL && url.origin === recoveryOrigin()) return url.origin;
  return null;
}

function buildMessages(payload: unknown) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return null;
  const { user, email_data: data } = parsed.data;
  const action = data.email_action_type;
  const subject = `${titles[action]} • ${APP_CONFIG.fullName}`;
  if (action === "reauthentication") {
    if (!data.token || !/^\d{6,10}$/.test(data.token)) return null;
    return [{ email: user.email, subject, text: `${APP_CONFIG.fullName}\n\nSeu código de confirmação é ${data.token}. Não compartilhe este código.` }];
  }
  const origin = trustedOrigin(data.redirect_to);
  if (!origin || !data.token_hash || !/^[\w-]{16,256}$/.test(data.token_hash)) return null;
  const message = (email: string, hash: string) => {
    const type = action === "recovery" || action === "email_change" ? action : "email";
    // Older production releases already understand the token-hash callback.
    const url = action === "recovery" && (origin === STAGING_ORIGIN || origin.startsWith("http://"))
      ? origin + "/recuperar-senha/confirmar#" + hash
      : origin + "/auth/callback?" + new URLSearchParams({ token_hash: hash, type });
    const text = [
      APP_CONFIG.fullName, titles[action], "Abra o endereço abaixo no seu navegador:", url,
      "Este link é pessoal, de uso único e expira em breve. Se você não fez esta solicitação, ignore este e-mail.",
    ].join("\n\n");
    return { email, subject, text };
  };
  if (action !== "email_change") return [message(user.email, data.token_hash)];
  if (!user.new_email) return null;
  // Supabase associates token_hash_new with the current address for secure changes.
  const messages = [message(user.new_email, data.token_hash)];
  if (data.token_hash_new) {
    if (!/^[\w-]{16,256}$/.test(data.token_hash_new)) return null;
    messages.unshift(message(user.email, data.token_hash_new));
  }
  return messages;
}

function deliveryKey(id: string, index: number) {
  const hash = createHash("sha256").update("auth-email:" + id + ":" + index).digest("hex");
  return [hash.slice(0, 8), hash.slice(8, 12), "4" + hash.slice(13, 16), "8" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

export async function deliverAuthEmail(payload: unknown, webhookId: string) {
  const messages = buildMessages(payload);
  if (!messages) return "INVALID_MESSAGE";
  const results = await Promise.all(messages.map((message, index) => sendBrevoEmail({
    kind: "autenticacao", to: { email: message.email }, subject: message.subject,
    textContent: message.text, idempotencyKey: deliveryKey(webhookId, index),
  })));
  const failure = results.find(result => !result.ok);
  return failure?.reason ?? "SENT";
}
