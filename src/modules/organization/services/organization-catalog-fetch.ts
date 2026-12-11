import "server-only";
import { cacheTags } from "@/lib/cache-tags";

// The key includes the full request URL and Supabase authorization headers.
// Scoped catalogs also distinguish the selected access within the same session.
export function organizationCatalogFetch(churchId: string, accessKey?: string): typeof fetch {
  const rest = new URL("/rest/v1/", process.env.NEXT_PUBLIC_SUPABASE_URL!);
  const positionPath = new URL("rpc/get_organization_position_page", rest).pathname;
  const tags = new Map([
    [new URL("regions", rest).pathname, cacheTags.regions(churchId)],
    [new URL("congregations", rest).pathname, cacheTags.congregations(churchId)],
    [new URL("roles", rest).pathname, cacheTags.roles(churchId)],
  ]);

  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const headers = new Headers(init?.headers);
    if (init?.method !== "GET" || url.origin !== rest.origin ||
      !headers.get("authorization")?.startsWith("Bearer ")) return fetch(input, init);

    const params = url.searchParams;
    const positions = url.pathname === positionPath;
    const tag = positions ? cacheTags.roles(churchId) : tags.get(url.pathname);
    if (!tag) return fetch(input, init);
    if (positions) {
      if (!accessKey || params.get("p_church_id") !== churchId || params.get("p_page") !== "1" ||
        params.get("p_search") !== "" || params.get("p_status") !== "ALL" || params.get("p_sort") !== "ORDER") {
        return fetch(input, init);
      }
    } else if (params.get("church_id") !== `eq.${churchId}` || params.get("deleted_at") !== "is.null") {
      return fetch(input, init);
    }

    if (accessKey) headers.set("X-Eklesias-Access", accessKey);
    const resourceTags = accessKey && !positions ? [tag, cacheTags.memberFilters(churchId)] : [tag];
    return fetch(input, {
      ...init,
      headers: accessKey ? headers : init.headers,
      cache: "force-cache",
      next: { tags: resourceTags, revalidate: 60 },
    });
  };
}
