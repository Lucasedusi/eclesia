import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { sendInvitationEmail } from "@/lib/email/invitation-email";
import { createClient } from "@/lib/supabase/server";
import type { ActionState, ChurchSummary } from "@/modules/auth/types/auth.types";

const week = 7 * 24 * 60 * 60 * 1000;

// Concurrent sends for one revision must share the provider's idempotency key.
// Format the digest as a UUIDv8. This public identifier is independent of the invitation token.
function deliveryKey(id: string, revision: string) {
  const bytes = createHash("sha256").update(`invitation-resend:${id}:${revision}`).digest();
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex", 0, 16);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export async function resendInvitation(church: Pick<ChurchSummary, "id" | "name">, id: string, siteUrl: string): Promise<ActionState> {
  const client = await createClient();
  const { data: invitation, error } = await client.from("church_invitations")
    .select("email,invited_name,updated_at").eq("church_id", church.id).eq("id", id)
    .eq("status", "PENDING").is("deleted_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error || !invitation) return { status: "error", message: "Convite indisponível para reenvio. Atualize a lista." };

  const audit = (action: string, description: string) => client.rpc("log_audit", {
    p_church_id: church.id, p_module: "users", p_action: action, p_entity_type: "church_invitation",
    p_entity_id: id, p_description: description,
  });
  const requested = await audit("INVITATION_RESEND_REQUESTED", "Reenvio do convite solicitado.");
  if (requested.error) return { status: "error", message: "Não foi possível iniciar o reenvio. Tente novamente." };

  const token = randomBytes(32).toString("hex");
  const sentAt = new Date();
  const expiresAt = new Date(sentAt.getTime() + week).toISOString();
  const delivery = await sendInvitationEmail({
    to: invitation.email, invitedName: invitation.invited_name, churchName: church.name,
    invitationUrl: `${siteUrl}/convite/${token}`, expiresAt, idempotencyKey: deliveryKey(id, invitation.updated_at),
  });
  if (!delivery.ok || !delivery.messageId) return {
    status: "error", message: "O serviço de e-mail não confirmou o reenvio. Esta tentativa preservou o link anterior e seu prazo original.",
  };

  const { data: activated, error: activationError } = await client.from("church_invitations")
    .update({ token_hash: createHash("sha256").update(token).digest("hex"), invited_at: sentAt.toISOString(), expires_at: expiresAt })
    .eq("church_id", church.id).eq("id", id).eq("status", "PENDING").eq("updated_at", invitation.updated_at)
    .is("deleted_at", null).gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
  if (activationError || !activated) return {
    status: "error", message: "O serviço de e-mail aceitou o envio, mas não foi possível confirmar a ativação do novo link. Atualize a lista e confira o convite.",
  };

  const recorded = await audit("INVITATION_RENEWED", "Reenvio aceito pelo serviço de e-mail e novo link ativado.");
  if (recorded.error) console.error("[invitation-resend] Falha ao registrar a conclusão do reenvio.");
  return { status: "success", message: "Reenvio aceito pelo serviço de e-mail. O novo link é válido por sete dias." };
}
