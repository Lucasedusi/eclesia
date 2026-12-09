import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendInvitationEmail } from "./invitation-email";

const { proxyFetch, directFetch, configure, close } = vi.hoisted(() => ({
  proxyFetch: vi.fn(), directFetch: vi.fn(), configure: vi.fn(), close: vi.fn(async () => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("undici", () => ({
  fetch: proxyFetch,
  ProxyAgent: class {
    constructor(options: unknown) { configure(options); }
    close = close;
  },
}));

const endpoint = "https://api.brevo.com/v3/smtp/email";
const invite = {
  to: "teste@example.invalid", invitedName: "Pessoa", churchName: "Igreja",
  invitationUrl: "https://example.invalid/convite/teste", expiresAt: "2027-01-01T00:00:00Z", idempotencyKey: "teste",
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("BREVO_API_KEY", "test-api-key");
  vi.stubEnv("BREVO_SENDER_EMAIL", "sender@example.invalid");
  vi.stubEnv("FIXIE_URL", "");
  vi.stubGlobal("fetch", directFetch);
  directFetch.mockImplementation(async () => Response.json({ messageId: "direct" }));
  proxyFetch.mockImplementation(async () => Response.json({ messageId: "proxied" }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each(["Eclésias", "Eclesias", ""])("identifica o convite com a marca completa mesmo com remetente antigo (%s)", async name => {
  vi.stubEnv("BREVO_SENDER_NAME", name);
  await sendInvitationEmail(invite);
  const message = JSON.parse(directFetch.mock.calls[0][1].body);
  const brand = "Eklesias - Gestão de Igrejas";
  expect(message.sender.name).toBe(brand);
  expect(message.subject).toContain(brand);
  expect(message.subject).toContain(invite.churchName);
  expect(message.htmlContent).toContain(brand);
  expect(message.htmlContent).toContain(invite.invitationUrl);
});

it("keeps sending directly when this environment has no proxy", async () => {
  expect(await sendInvitationEmail(invite)).toEqual({ ok: true, messageId: "direct" });
  expect(directFetch).toHaveBeenCalledWith(endpoint, expect.any(Object));
  expect(configure).not.toHaveBeenCalled();
});

it.each(["http://user:p%40ss@local-test.usefixie.com:80", "https://user:p%40ss@local-test.usefixie.com:443"])(
  "uses TLS to the proxy and preserves Brevo authentication and idempotency", async url => {
    vi.stubEnv("FIXIE_URL", url);
    expect(await sendInvitationEmail(invite)).toEqual({ ok: true, messageId: "proxied" });
    expect(configure).toHaveBeenCalledWith({ uri: "https://local-test.usefixie.com", token: "Basic " + Buffer.from("user:p@ss").toString("base64") });
    const [target, options] = proxyFetch.mock.calls[0];
    expect(target).toBe(endpoint);
    expect(options.dispatcher).toBeDefined();
    expect(options.redirect).toBe("error");
    expect(options.headers["api-key"]).toBe("test-api-key");
    expect(options.headers).not.toHaveProperty("proxy-authorization");
    expect(JSON.parse(options.body).headers.idempotencyKey).toBe("teste");
    expect(directFetch).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  },
);

it.each(["bad url", "socks5://user:pass@proxy.example", "https://proxy.example"])(
  "rejects invalid proxy configuration without contacting Brevo", async url => {
    vi.stubEnv("FIXIE_URL", url);
    expect((await sendInvitationEmail(invite)).ok).toBe(false);
    expect(directFetch).not.toHaveBeenCalled();
    expect(proxyFetch).not.toHaveBeenCalled();
  },
);

it("does not retry directly if the proxy connection fails", async () => {
  vi.stubEnv("FIXIE_URL", "https://user:pass@local-test.usefixie.com");
  proxyFetch.mockRejectedValueOnce(new Error("proxy unavailable"));
  expect(await sendInvitationEmail(invite)).toEqual({ ok: false, reason: "DELIVERY_FAILED" });
  expect(directFetch).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledOnce();
});
