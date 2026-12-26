import "server-only";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { createClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { MEMBER_DOCUMENT_BUCKET } from "../constants/member-documents";
import type { MemberStatus, QuickSearchMember } from "../types/member.types";
import { whatsappUrl } from "../utils/member-formatters";
import { canQuickSearchMembers, quickSearchTerm } from "../utils/member-quick-search";
import { memberSearchQuery } from "./member-search-query";

type SearchRow = {
  id: string;
  full_name: string;
  member_code: string | null;
  member_status: MemberStatus;
  congregations: { name: string };
  whatsapp?: string | null;
  photos?: { storage_path: string }[];
};

async function signPhotos(client: Awaited<ReturnType<typeof createClient>>, paths: string[]) {
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await client.storage.from(MEMBER_DOCUMENT_BUCKET).createSignedUrls(paths, 60);
    for (const photo of data ?? []) {
      if (photo.path && photo.signedUrl) urls.set(photo.path, photo.signedUrl);
    }
  }
  return urls;
}

export async function searchMembers(context: AuthContext, input: string, signal?: AbortSignal): Promise<QuickSearchMember[]> {
  const term = quickSearchTerm(input);
  if (!term || !canQuickSearchMembers(context)) return [];
  const { church, access, permissions } = context;
  const full = hasPermission(permissions, PERMISSIONS.membersViewFull);
  const columns = ["id", "full_name", "member_code", "member_status", "congregations!inner(name)"];
  if (full) columns.push("whatsapp", "photos:member_documents!member_documents_member_id_fkey(storage_path)");

  const client = await createClient();
  const query = memberSearchQuery(client, church.id, term, false, columns.join(","))
    .is("deleted_at", null).eq("congregations.church_id", church.id).is("congregations.deleted_at", null)
    .order("full_name").order("id").limit(5);
  if (access.scope === "CONGREGATION") query.eq("congregation_id", access.congregationId);
  if (full) {
    query.eq("photos.church_id", church.id).eq("photos.storage_bucket", MEMBER_DOCUMENT_BUCKET)
      .eq("photos.document_type", "PHOTO").is("photos.deleted_at", null)
      .in("photos.mime_type", ["image/jpeg", "image/png", "image/webp"])
      .order("uploaded_at", { referencedTable: "photos", ascending: false })
      .limit(1, { referencedTable: "photos" });
    if (!hasPermission(permissions, PERMISSIONS.membersViewSensitiveDocuments)) query.eq("photos.is_sensitive", false);
  }
  if (signal) query.abortSignal(signal);
  const { data, error } = await measureServerOperation("members.quick-search",
    async () => query.overrideTypes<SearchRow[], { merge: false }>(),
    { route: "/api/members/quick-search", supabaseCalls: 1 });
  if (error || !data) throw new Error("Não foi possível pesquisar os membros.");

  const paths = data.map(row => {
    const path = full && row.photos?.[0]?.storage_path;
    return path && path.startsWith(`${church.id}/${row.id}/`) && !path.includes("..") ? path : null;
  });
  const urls = await signPhotos(client, paths.filter(path => path !== null)).catch(() => null);
  return data.map((row, index) => ({
    id: row.id, fullName: row.full_name, memberCode: row.member_code, memberStatus: row.member_status,
    congregationName: row.congregations.name,
    whatsappUrl: full ? whatsappUrl(row.whatsapp) : null,
    photoUrl: urls?.get(paths[index] ?? "") ?? null,
  }));
}
