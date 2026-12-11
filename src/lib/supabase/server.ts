import { authFetch } from "./auth-fetch";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient(fetchOverride?: typeof fetch) {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { fetch: fetchOverride ?? authFetch },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet, headersToSet) {
          void headersToSet;
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Pode ser chamado em Server Components.
          }
        },
      },
    }
  );
}
