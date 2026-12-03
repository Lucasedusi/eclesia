import "server-only";

import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ACCESS_ROLES, ACCESS_SCOPES, type AccessRole, type AccessScope,
} from "@/modules/auth/types/auth.types";

const INVITATION_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

type ChurchRelation = { name: string } | { name: string }[] | null;

type InvitationRow = {
  id: string;
  church_id: string;
  invited_name: string;
  email: string;
  email_normalized: string;
  role: AccessRole;
  access_scope: AccessScope;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "CANCELLED";
  expires_at: string;
  deleted_at: string | null;
  churches: ChurchRelation;
};

export type InvitationDetails = {
  id: string;
  churchId: string;
  churchName: string;
  invitedName: string;
  email: string;
  role: AccessRole;
  scope: AccessScope;
  expiresAt: string;
};

export type InvitationAccount =
  | { mode: "CREATE" }
  | { mode: "UNAVAILABLE" }
  | { mode: "SIGN_IN"; userId: string };

function first<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function isInvitationToken(token: string) {
  return INVITATION_TOKEN_PATTERN.test(token);
}

export async function getInvitationByToken(
  token: string,
): Promise<InvitationDetails | null> {
  if (!isInvitationToken(token)) return null;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("church_invitations")
    .select(
      "id, church_id, invited_name, email, email_normalized, role, access_scope, status, expires_at, deleted_at, churches!inner(name)",
    )
    .eq("token_hash", hashToken(token))
    .eq("status", "PENDING")
    .in("role", ACCESS_ROLES)
    .in("access_scope", ACCESS_SCOPES)
    .gt("expires_at", new Date().toISOString())
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as unknown as InvitationRow;
  const church = first(row.churches);
  if (!church) return null;

  return {
    id: row.id,
    churchId: row.church_id,
    churchName: church.name,
    invitedName: row.invited_name,
    email: row.email_normalized || row.email.toLowerCase(),
    role: row.role,
    scope: row.access_scope,
    expiresAt: row.expires_at,
  };
}

export async function resolveInvitationAccount(
  invitation: InvitationDetails,
): Promise<InvitationAccount> {
  const admin = createAdminClient();
  const { data: profile, error } = await admin
    .from("profiles")
    .select("id, status")
    .eq("email", invitation.email)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || profile?.status === "BLOCKED" || profile?.status === "INACTIVE") {
    return { mode: "UNAVAILABLE" };
  }
  return profile ? { mode: "SIGN_IN", userId: profile.id } : { mode: "CREATE" };
}
