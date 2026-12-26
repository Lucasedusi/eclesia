import { resolveAccessContext } from "@/modules/auth/services/access-context.service";
import { PublicRequestBodyError, readBoundedJsonBody } from "@/modules/events/utils/public-request";
import { isMemberDownloadOriginAllowed } from "@/modules/members/services/member-download";
import { searchMembers } from "@/modules/members/services/member-quick-search.service";
import { getMemberCapabilities } from "@/modules/members/services/member.service";
import { canQuickSearchMembers } from "@/modules/members/utils/member-quick-search";
import { quickSearchSchema } from "@/modules/members/validations/member-list.schemas";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const failure = (status: number) => new Response(null, { status, headers });

export async function POST(request: Request) {
  try {
    if (!isMemberDownloadOriginAllowed(request)) return failure(403);
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return failure(415);
    const input = quickSearchSchema.safeParse(await readBoundedJsonBody(request, 1024));
    if (!input.success) return failure(400);
    const access = await resolveAccessContext();
    if (access.status !== "ready") return failure(access.status === "anonymous" ? 401 : 403);
    const { context } = access;
    if (!canQuickSearchMembers(context) || request.headers.get("X-Eklesias-Access") !== context.access.id) return failure(403);
    const items = await searchMembers(context, input.data.search, request.signal);
    return Response.json({ items, capabilities: getMemberCapabilities(context) }, { headers });
  } catch (error) {
    return failure(error instanceof PublicRequestBodyError ? error.status : 503);
  }
}
