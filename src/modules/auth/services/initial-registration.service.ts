import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { cacheTags } from "@/lib/cache-tags";
import { createAdminClient } from "@/lib/supabase/admin";

export type InitialRegistrationAvailability = {
  available: boolean;
  hasChurch: boolean;
};

function availabilityFailed(source: "churches" | "profiles" | "users", code?: string): never {
  console.error("[initial-registration] Availability check failed", { source, code });
  throw new Error("INITIAL_REGISTRATION_CHECK_FAILED");
}

async function queryInitialRegistrationAvailability(): Promise<InitialRegistrationAvailability> {
  const admin = createAdminClient();
  const church = await admin.from("churches").select("id").limit(1);
  if (church.error) availabilityFailed("churches", church.error.code);
  if (church.data.length > 0) return { available: false, hasChurch: true };

  const [usersResult, profilesResult] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1 }),
    admin.from("profiles").select("id").limit(1),
  ]);
  if (usersResult.error) availabilityFailed("users", usersResult.error.code);
  if (profilesResult.error) availabilityFailed("profiles", profilesResult.error.code);
  return {
    available: usersResult.data.users.length === 0 && profilesResult.data.length === 0,
    hasChurch: false,
  };
}

export async function getInitialRegistrationAvailability(): Promise<InitialRegistrationAvailability> {
  return queryInitialRegistrationAvailability();
}

export async function getCachedInitialRegistrationAvailability(): Promise<InitialRegistrationAvailability> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.initialRegistration);
  return queryInitialRegistrationAvailability();
}
