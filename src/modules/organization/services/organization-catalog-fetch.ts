import "server-only";
import { cacheTags } from "@/lib/cache-tags";

// Used only after resolving church-wide admin access. The Next fetch key also
// includes the full URL and the authenticated headers that Supabase supplies.
export function organizationCatalogFetch(churchId: string): typeof fetch {
  const rest = new URL("/rest/v1/", process.env.NEXT_PUBLIC_SUPABASE_URL!);
  const tags = new Map([
    [new URL("regions", rest).pathname, cacheTags.regions(churchId)],
    [new URL("congregations", rest).pathname, cacheTags.congregations(churchId)],
    [new URL("roles", rest).pathname, cacheTags.roles(churchId)],
  ]);

  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const tag = tags.get(url.pathname);
    if (
      init?.method !== "GET" || !tag || url.origin !== rest.origin ||
      url.searchParams.get("church_id") !== `eq.${churchId}` ||
      url.searchParams.get("deleted_at") !== "is.null" ||
      !new Headers(init.headers).get("authorization")?.startsWith("Bearer ")
    ) return fetch(input, init);

    return fetch(input, { ...init, cache: "force-cache", next: { tags: [tag], revalidate: 60 } });
  };
}
