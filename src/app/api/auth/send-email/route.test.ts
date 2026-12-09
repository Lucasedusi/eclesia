import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Webhook } from "standardwebhooks";
import { POST } from "./route";

const { send, close } = vi.hoisted(() => ({ send: vi.fn(), close: vi.fn(async () => {}) }));
vi.mock("server-only", () => ({}));
vi.mock("undici", () => ({ fetch: send, ProxyAgent: class { close = close; } }));

const secret = "whsec_" + Buffer.alloc(32, 1).toString("base64");
const token = "pkce_" + "a".repeat(56);
const origin = "https://staging.eklesias.com.br";
const recovery = {
  user: { email: "pessoa@example.invalid" },
  email_data: { email_action_type: "recovery", token_hash: token, redirect_to: origin + "/auth/callback" },
};

function request(payload: unknown, date = new Date(), tamper = false) {
  const body = JSON.stringify(payload);
  const id = "test-delivery";
  return new Request(origin + "/api/auth/send-email", {
    method: "POST", body: body + (tamper ? " " : ""),
    headers: {
      "content-type": "application/json", "webhook-id": id,
      "webhook-timestamp": String(Math.floor(date.getTime() / 1000)),
      "webhook-signature": new Webhook(secret).sign(id, date, body),
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SEND_EMAIL_HOOK_SECRET", "v1," + secret);
  vi.stubEnv("BREVO_API_KEY", "test");
  vi.stubEnv("BREVO_SENDER_EMAIL", "contato@example.invalid");
  vi.stubEnv("FIXIE_URL", "https://user:test@local-test.usefixie.com");
  send.mockImplementation(async () => Response.json({ messageId: "sent" }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it("envia um link direto pelo Fixie com chave estável, sem incluir o token na resposta", async () => {
  const result = await POST(request(recovery));
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toContain("no-store");
  expect(await result.text()).not.toContain(token);
  expect(send.mock.calls[0][1].dispatcher).toBeDefined();
  const message = JSON.parse(send.mock.calls[0][1].body);
  expect(message.to).toEqual([{ email: recovery.user.email }]);
  expect(message.textContent).toContain(origin + "/recuperar-senha/confirmar#" + token);
  expect(message.htmlContent).toBeUndefined();
  await POST(request(recovery));
  expect(JSON.parse(send.mock.calls[1][1].body).headers.idempotencyKey).toBe(message.headers.idempotencyKey);
});

it.each(["recovery", "signup", "invite", "magiclink", "email_change", "reauthentication"])(
  "usa a marca completa no remetente, assunto e conteúdo de %s", async action => {
    vi.stubEnv("BREVO_SENDER_NAME", "Eclesias");
    const result = await POST(request({
      user: { ...recovery.user, new_email: "novo@example.invalid" },
      email_data: { ...recovery.email_data, email_action_type: action, token: "12345678" },
    }));
    expect(result.status).toBe(200);
    const message = JSON.parse(send.mock.calls[0][1].body);
    const brand = "Eklesias - Gestão de Igrejas";
    expect(message.sender.name).toBe(brand);
    expect(message.subject).toContain(brand);
    expect(message.textContent).toContain(brand);
  },
);

it("recusa assinatura adulterada, expirada, origem inesperada e carga excessiva", async () => {
  expect((await POST(request(recovery, new Date(), true))).status).toBe(401);
  expect((await POST(request(recovery, new Date(0)))).status).toBe(401);
  const malicious = { ...recovery.email_data, redirect_to: origin + ".evil.invalid/auth/callback" };
  expect((await POST(request({ ...recovery, email_data: malicious }))).status).toBe(400);
  expect((await POST(request("a".repeat(70000)))).status).toBe(413);
  expect(send).not.toHaveBeenCalled();
});

it("mantém o callback de produção e o mapeamento dos dois endereços na troca de e-mail", async () => {
  const change = { user: { ...recovery.user, new_email: "novo@example.invalid" },
    email_data: { email_action_type: "email_change", token_hash: token, token_hash_new: "b".repeat(56),
      redirect_to: "https://eklesias.vercel.app/auth/callback" } };
  expect((await POST(request(change))).status).toBe(200);
  const messages = send.mock.calls.map(call => JSON.parse(call[1].body));
  expect(messages[0].to[0].email).toBe(recovery.user.email);
  expect(messages[0].textContent).toContain("b".repeat(56));
  expect(messages[1].to[0].email).toBe(change.user.new_email);
  expect(messages[1].textContent).toContain("https://eklesias.vercel.app/auth/callback?token_hash=" + token);
  expect(messages[0].headers.idempotencyKey).not.toBe(messages[1].headers.idempotencyKey);
});

it("falha sem contornar o proxy e registra apenas códigos operacionais", async () => {
  send.mockRejectedValueOnce(new Error(token));
  const result = await POST(request(recovery));
  expect(result.status).toBe(502);
  expect(await result.text()).not.toContain(token);
  expect(console.error).toHaveBeenCalled();
  const logs = JSON.stringify(vi.mocked(console.error).mock.calls);
  expect(logs).not.toContain(token);
  expect(logs).not.toContain(recovery.user.email);
  vi.stubEnv("FIXIE_URL", "");
  expect((await POST(request(recovery))).status).toBe(502);
  expect(send).toHaveBeenCalledOnce();
});
