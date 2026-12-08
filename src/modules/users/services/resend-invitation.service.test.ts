import { createHash } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { resendInvitation } from "./resend-invitation.service";

vi.mock("server-only", () => ({}));
const { from, rpc, send } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), send: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from, rpc }) }));
vi.mock("@/lib/email/invitation-email", () => ({ sendInvitationEmail: send }));

const church = { id: "church", name: "Igreja" };
const invitation = { email: "guest@example.invalid", invited_name: "Pessoa", updated_at: "2026-10-20T00:00:00Z" };
const site = "https://example.invalid";
function query(data: unknown) {
  return {
    eq: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  rpc.mockResolvedValue({ error: null });
});

it.each([
  { ok: false, reason: "DELIVERY_FAILED" }, { ok: false, reason: "NOT_CONFIGURED" }, { ok: true, messageId: null },
])("keeps the old token and expiration when the provider cannot confirm the message (%j)", async response => {
  const row = query(invitation);
  from.mockReturnValue(row);
  send.mockResolvedValue(response);
  const result = await resendInvitation(church, "invite", site);
  expect(result.status).toBe("error");
  expect(result.message).toMatch(/link anterior/i);
  expect(row.update).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalledWith("renew_church_invitation", expect.anything());
});

it("activates only a confirmed token for the same pending, live invitation version", async () => {
  const row = query(invitation), activation = query({ id: "invite" });
  from.mockReturnValueOnce(row).mockReturnValueOnce(activation);
  send.mockImplementation(async () => {
    expect(activation.update).not.toHaveBeenCalled();
    return { ok: true, messageId: "test" };
  });
  const result = await resendInvitation(church, "invite", site);
  const email = send.mock.calls[0][0];
  const token = new URL(email.invitationUrl).pathname.split("/").pop()!;
  expect(token).toMatch(/^[0-9a-f]{64}$/);
  expect(activation.update).toHaveBeenCalledWith(expect.objectContaining({
    token_hash: createHash("sha256").update(token).digest("hex"), expires_at: email.expiresAt,
  }));
  for (const q of [row, activation]) {
    expect(q.eq).toHaveBeenCalledWith("church_id", "church");
    expect(q.eq).toHaveBeenCalledWith("id", "invite");
    expect(q.eq).toHaveBeenCalledWith("status", "PENDING");
    expect(q.gt).toHaveBeenCalledWith("expires_at", expect.any(String));
    expect(q.is).toHaveBeenCalledWith("deleted_at", null);
  }
  expect(activation.eq).toHaveBeenCalledWith("updated_at", invitation.updated_at);
  expect(rpc).toHaveBeenCalledWith("log_audit", expect.objectContaining({ p_action: "INVITATION_RENEWED" }));
  expect(result.status).toBe("success");
  expect(JSON.stringify(result)).not.toContain(token);
});

it("does not send a missing, expired or out-of-scope invitation", async () => {
  from.mockReturnValue(query(null));
  expect((await resendInvitation(church, "invite", site)).status).toBe("error");
  expect(send).not.toHaveBeenCalled();
});

it("reports an activation conflict after acceptance without reviving or overwriting the invitation", async () => {
  const row = query(invitation), activation = query(null);
  from.mockReturnValueOnce(row).mockReturnValueOnce(activation);
  send.mockResolvedValue({ ok: true, messageId: "test" });
  expect((await resendInvitation(church, "invite", site)).status).toBe("error");
  expect(activation.update).toHaveBeenCalledTimes(1);
  expect(rpc).not.toHaveBeenCalledWith("log_audit", expect.objectContaining({ p_action: "INVITATION_RENEWED" }));
});

it("uses the same provider idempotency key for simultaneous sends of one revision", async () => {
  from.mockReturnValue(query(invitation));
  send.mockResolvedValue({ ok: false, reason: "DELIVERY_FAILED" });
  await Promise.all([resendInvitation(church, "invite", site), resendInvitation(church, "invite", site)]);
  const key = send.mock.calls[0][0].idempotencyKey;
  expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(send.mock.calls[1][0].idempotencyKey).toBe(key);
  from.mockReturnValue(query({ ...invitation, updated_at: "2026-10-22T00:00:00Z" }));
  await resendInvitation(church, "invite", site);
  expect(send.mock.calls[2][0].idempotencyKey).not.toBe(key);
});
