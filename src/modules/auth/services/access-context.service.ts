import "server-only";
import { z } from "zod";
import { createHash } from "node:crypto";

import { activeSession } from "./active-session";
import { ACTIVITY_COOKIE, sessionWindow } from "./session-window";
import type { User } from "@supabase/supabase-js";
import { ACCESS_ROLES, ACCESS_SCOPES, scopeAllowsPermission } from "../types/auth.types";
import { PERMISSIONS } from "../constants/permissions";
import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getRenderClient } from "@/lib/supabase/render-client";
import { createClient } from "@/lib/supabase/server";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { getInitialRegistrationAvailability } from "./initial-registration.service";
import type {
  AccessRole,
  AccessScope,
  AccessStatus,
  AuthContext,
  ChurchSummary,
  ProfileStatus,
} from "../types/auth.types";

const CHURCH_CONTEXT_COOKIE = "eclesias_church_id";

type ProfileRow = {
  id: string;
  full_name: string | null;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  status: ProfileStatus;
  deleted_at: string | null;
};

type AccessRow = {
  id: string;
  church_id: string;
  role: AccessRole;
  access_scope: AccessScope;
  status: AccessStatus;
  region_id: string | null;
  congregation_id: string | null;
  congregation_name?: string | null;
  ministry_id: string | null;
  churches:
    | { id: string; name: string; logo_url: string | null }
    | { id: string; name: string; logo_url: string | null }[]
    | null;
};

type RpcAccessRow = Omit<AccessRow, "churches"> & {
  church: { id: string; name: string; logo_url: string | null } | null;
};

type AccessContextPayload = {
  profile: ProfileRow | null;
  accesses: RpcAccessRow[];
  selected_access_id: string | null;
  permissions: unknown[];
};

type AuthIdentity = {
  id: string;
  email: string;
  fullName?: string | null;
};

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
// A server-side resource RPC may return the output of get_my_access_context
// together with its authorized data, using the same database snapshot.
type ReadContextWithResource = (client: SupabaseServerClient, preferredChurchId: string | null) => Promise<unknown>;

export type AccessResolution =
  | { status: "anonymous" }
  | { status: "profile-unavailable" }
  | { status: "onboarding" }
  | { status: "pending-invite" }
  | { status: "ready"; context: AuthContext };

function getChurch(row: AccessRow): ChurchSummary | null {
  const church = Array.isArray(row.churches) ? row.churches[0] : row.churches;
  if (!church) return null;

  return { id: church.id, name: church.name, logoUrl: church.logo_url };
}

function normalizePermissions(value: unknown[] | null | undefined) {
  return (value ?? []).map((item) =>
    typeof item === "string"
      ? item
      : String((item as { permission_key?: string }).permission_key ?? ""),
  ).filter(Boolean);
}

function getIdentityFromClaims(claims: Record<string, unknown>): AuthIdentity | null {
  if (typeof claims.sub !== "string" || !claims.sub) return null;
  const metadata = claims.user_metadata;
  const fullName = metadata && typeof metadata === "object"
    ? (metadata as Record<string, unknown>).full_name
    : null;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    fullName: typeof fullName === "string" ? fullName : null,
  };
}

async function loadLegacyContext(
  supabase: SupabaseServerClient,
  userId: string,
  preferredChurchId: string | undefined,
) {
  const [profileResult, accessResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, display_name, email, avatar_url, status, deleted_at")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("user_church_access")
      .select("id, church_id, role, access_scope, status, region_id, congregation_id, ministry_id, churches!inner(id, name, logo_url)")
      .eq("profile_id", userId)
      .eq("status", "ACTIVE")
      .is("deleted_at", null)
      .order("accepted_at", { ascending: true, nullsFirst: false }),
  ]);

  const profile = profileResult.data as ProfileRow | null;
  const rows = (accessResult.data ?? []) as unknown as AccessRow[];
  const eligible = rows.filter(row => ACCESS_ROLES.includes(row.role) && ACCESS_SCOPES.includes(row.access_scope));
  const selectedRow = eligible.find(row => row.church_id === preferredChurchId) ?? eligible[0];
  if (selectedRow && eligible.filter(row => row.church_id === selectedRow.church_id).length > 1) {
    return { profile: null, rows: [], selectedAccessId: null, permissions: [] };
  }
  const permissionResult = selectedRow
    ? await supabase.rpc("get_my_permissions", { p_church_id: selectedRow.church_id })
    : { data: [] };

  return {
    profile,
    rows: eligible,
    selectedAccessId: selectedRow?.id ?? null,
    permissions: normalizePermissions(permissionResult.data),
  };
}

async function loadAccessContext(readWithResource?: ReadContextWithResource): Promise<AccessResolution> {
  // getClaims() verifica a validade temporal do JWT internamente. No Next 16
  // com Cache Components, essa leitura deve acontecer depois do limite de I/O
  // para não ser capturada durante o prerender da interface autenticada.
  await io();

  const supabase = readWithResource ? await createClient() : await getRenderClient();
  const { data: claimsData, error: claimsError } = await measureServerOperation(
    "auth.getClaims",
    () => supabase.auth.getClaims(),
    { supabaseCalls: null },
  );
  if (claimsError || !claimsData?.claims) return { status: "anonymous" };
  const { claims } = claimsData;
  const activity = (await cookies()).get(ACTIVITY_COOKIE)?.value;
  if (!sessionWindow(claims, activity)) return { status: "anonymous" };
  const identity = getIdentityFromClaims(claims);
  if (!identity) return { status: "anonymous" };
  return loadAccessForIdentity(supabase, identity, readWithResource);
}

async function loadAccessForIdentity(
  supabase: SupabaseServerClient,
  identity: AuthIdentity,
  readWithResource?: ReadContextWithResource,
): Promise<AccessResolution> {
  const cookieStore = await cookies();
  const preferredChurchId = cookieStore.get(CHURCH_CONTEXT_COOKIE)?.value;
  const { data: payloadData, error: contextError } = readWithResource
    ? { data: await readWithResource(supabase, preferredChurchId ?? null), error: null }
    : await measureServerOperation(
        "access-context.rpc",
        () => supabase.rpc(
          "get_my_access_context",
          { p_preferred_church_id: preferredChurchId ?? null },
        ),
        { supabaseCalls: 1 },
      );
  if (readWithResource && !payloadData) return { status: "profile-unavailable" };

  let profile: ProfileRow | null;
  let rows: AccessRow[];
  let selectedAccessId: string | null;
  let permissions: string[];

  if (!contextError && payloadData) {
    const payload = payloadData as unknown as AccessContextPayload;
    profile = payload.profile;
    rows = (payload.accesses ?? []).map((row) => ({
      ...row,
      churches: row.church,
    }));
    selectedAccessId = payload.selected_access_id;
    permissions = normalizePermissions(payload.permissions);
  } else {
    if (process.env.NODE_ENV === "development") {
      console.warn("[access-context] RPC consolidada indisponível; usando fallback seguro.", {
        code: contextError?.code,
      });
    }
    const legacy = await loadLegacyContext(supabase, identity.id, preferredChurchId);
    profile = legacy.profile;
    rows = legacy.rows;
    selectedAccessId = legacy.selectedAccessId;
    permissions = legacy.permissions;
  }

  if (
    !profile || profile.id !== identity.id ||
    profile.deleted_at ||
    profile.status === "BLOCKED" ||
    profile.status === "INACTIVE"
  ) {
    return { status: "profile-unavailable" };
  }

  rows = rows.filter(row => ACCESS_ROLES.includes(row.role) && ACCESS_SCOPES.includes(row.access_scope));

  if (rows.length === 0) {
    const { count, error } = await supabase
      .from("church_invitations")
      .select("id", { count: "exact", head: true })
      .eq("email_normalized", identity.email.trim().toLowerCase())
      .eq("status", "PENDING")
      .in("role", ACCESS_ROLES)
      .in("access_scope", ACCESS_SCOPES)
      .gt("expires_at", new Date().toISOString())
      .is("deleted_at", null);

    if (error) return { status: "profile-unavailable" };
    if (count && count > 0) return { status: "pending-invite" };

    try {
      const { hasChurch } = await getInitialRegistrationAvailability();
      return hasChurch
        ? { status: "profile-unavailable" }
        : { status: "onboarding" };
    } catch {
      return { status: "profile-unavailable" };
    }
  }

  const selectedRow =
    rows.find((row) => row.id === selectedAccessId) ??
    rows.find((row) => row.church_id === preferredChurchId) ??
    rows[0];
  const selectedChurch = getChurch(selectedRow);

  if (!selectedChurch) return { status: "profile-unavailable" };

  const churchMap = new Map<string, ChurchSummary>();
  rows.forEach((row) => {
    const church = getChurch(row);
    if (church) churchMap.set(church.id, church);
  });

  return {
    status: "ready",
    context: {
      profile: {
        id: profile.id,
        fullName: profile.full_name ?? identity.fullName ?? "Usuário",
        displayName:
          profile.display_name ??
          profile.full_name?.split(" ")[0] ??
          identity.fullName?.split(" ")[0] ??
          "Usuário",
        email: profile.email ?? identity.email,
        avatarUrl: profile.avatar_url,
        status: profile.status,
      },
      church: selectedChurch,
      access: {
        id: selectedRow.id,
        churchId: selectedRow.church_id,
        role: selectedRow.role,
        scope: selectedRow.access_scope,
        status: selectedRow.status,
        regionId: selectedRow.region_id,
        congregationId: selectedRow.congregation_id,
        ministryId: selectedRow.ministry_id,
      },
      accesses: rows.map((row) => ({
        id: row.id,
        churchId: row.church_id,
        role: row.role,
        scope: row.access_scope,
        status: row.status,
        regionId: row.region_id,
        congregationId: row.congregation_id,
        congregationName: row.congregation_name,
        ministryId: row.ministry_id,
      })),
      availableChurches: [...churchMap.values()],
      permissions: permissions.filter(key => scopeAllowsPermission(selectedRow.access_scope, key)),
    },
  };
}

// Used only to invalidate an open administrative screen. Never grants access.
export function accessVersion({ access, permissions }: Pick<AuthContext, "access" | "permissions">) {
  return createHash("sha256").update(JSON.stringify([
    access.id, access.churchId, access.role, access.scope, access.congregationId,
    [...permissions].sort(),
  ])).digest("hex");
}

export async function checkAccessVersion(client: SupabaseServerClient, version: string, memberId: string | null) {
  if (!/^[a-f0-9]{64}$/.test(version)) return false;
  const preferred = (await cookies()).get(CHURCH_CONTEXT_COOKIE)?.value;
  const result = await client.rpc("get_my_access_context", { p_preferred_church_id: preferred ?? null });
  if (result.error) return null;
  const payload = result.data as unknown as AccessContextPayload | null;
  const row = payload?.accesses?.find(item => item.id === payload.selected_access_id);
  if (!row || !payload?.profile || payload.profile.deleted_at ||
      ["BLOCKED", "INACTIVE"].includes(payload.profile.status)) return false;
  const permissions = normalizePermissions(payload.permissions).filter(key => scopeAllowsPermission(row.access_scope, key));
  const current = accessVersion({
    access: {
      id: row.id, churchId: row.church_id, scope: row.access_scope, role: row.role,
      status: row.status, regionId: row.region_id, congregationId: row.congregation_id,
      ministryId: row.ministry_id,
    },
    permissions,
  });
  if (current !== version) return false;
  if (!memberId) return true;
  if (!z.uuid().safeParse(memberId).success ||
      !(permissions.includes(PERMISSIONS.membersViewBasic) || permissions.includes(PERMISSIONS.membersUpdate))) return false;
  // A transfer can change the scope of the open form without changing the operator.
  let member = client.from("members").select("id")
    .eq("church_id", row.church_id).eq("id", memberId).is("deleted_at", null);
  if (row.access_scope === "CONGREGATION") {
    if (!row.congregation_id) return false;
    member = member.eq("congregation_id", row.congregation_id);
  }
  const resultMember = await member.maybeSingle();
  return resultMember.error ? null : !!resultMember.data;
}

export const resolveAccessContext = cache(() => loadAccessContext());

// Only password login has a freshly authenticated user on this same client.
export async function getAuthenticatedDestination(signIn?: { client: SupabaseServerClient; user: User }) {
  const result = signIn
    ? await loadAccessForIdentity(signIn.client, { id: signIn.user.id, email: signIn.user.email ?? "" })
    : await resolveAccessContext();

  switch (result.status) {
    case "anonymous":
      return "/login";
    case "profile-unavailable":
      return "/acesso-indisponivel";
    case "pending-invite":
      return "/aguardando-liberacao";
    case "onboarding":
      return "/onboarding";
    case "ready":
      return result.context.access.role === "ACCOUNTANT" ? "/financeiro" : "/";
  }
}

export async function requireAccessContext(
  permission?: string,
  readWithResource?: ReadContextWithResource,
): Promise<AuthContext> {
  const result = readWithResource ? await loadAccessContext(readWithResource) : await resolveAccessContext();

  if (result.status === "anonymous") redirect("/login");
  if (result.status === "profile-unavailable") redirect("/acesso-indisponivel");
  if (result.status === "pending-invite") redirect("/aguardando-liberacao");
  if (result.status === "onboarding") redirect("/onboarding");

  if (result.context.access.role === "ACCOUNTANT" && permission !== PERMISSIONS.financeAccounting && permission !== PERMISSIONS.financeView) {
    redirect("/financeiro");
  }
  if (permission && !result.context.permissions.includes(permission)) {
    redirect("/acesso-negado");
  }

  return result.context;
}

export async function requireAuthenticatedUser() {
  const supabase = await createClient();
  if (!await activeSession(supabase)) redirect("/login");
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");
  return user;
}

export { CHURCH_CONTEXT_COOKIE };
