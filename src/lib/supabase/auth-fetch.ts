import "server-only";

import { measureServerOperation } from "@/lib/performance/server-performance";

// The SDK caches public keys after the first successful response. During a cold
// burst, share only the in-flight public discovery GET, never headers, sessions,
// user lookups, claims or a completed response. The SDK still verifies every JWT.
const discoveryRequests = new Map<string, Promise<Response>>();

export const authFetch: typeof fetch = async (input, init) => {
  if (init?.method !== "GET" || input instanceof Request) return fetch(input, init);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const url = String(input);
  if (!base || url !== base + "/auth/v1/.well-known/jwks.json") return fetch(input, init);

  let pending = discoveryRequests.get(url);
  if (!pending) {
    pending = measureServerOperation("auth.jwks", () => fetch(url, {
      method: "GET", cache: "no-store", credentials: "omit", redirect: "error",
      signal: AbortSignal.timeout(8_000),
    }), { supabaseCalls: 1 }).finally(() => { discoveryRequests.delete(url); });
    discoveryRequests.set(url, pending);
  }
  return (await pending).clone();
};
