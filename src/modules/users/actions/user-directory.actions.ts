"use server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { ACCESS_ROLES } from "@/modules/auth/types/auth.types";
import { getAccessPage, getAccessTotals } from "../services/user-directory.service";
import { getAccessDetails, getPendingInvitations } from "../services/user-management.service";

const filtersSchema = z.object({
  role: z.union([z.literal(""), z.enum(ACCESS_ROLES)]),
  status: z.enum(["", "ACTIVE", "INACTIVE", "BLOCKED"]),
  query: z.string().trim().max(150),
});
const cursorSchema = z.number().int().min(0).max(2147483600);

export async function loadDirectoryPage(filters: unknown, cursor: unknown) {
  const context = await requireAccessContext(PERMISSIONS.usersView);
  const parsed = filtersSchema.safeParse(filters);
  const position = cursorSchema.safeParse(cursor);
  if (!parsed.success || !position.success) return null;
  try { return await getAccessPage(context.church.id, parsed.data, position.data); }
  catch (error) { unstable_rethrow(error); return null; }
}

export async function loadAccessEditor(id: unknown) {
  const context = await requireAccessContext(PERMISSIONS.usersView);
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return null;
  try { return await getAccessDetails(context, parsed.data); }
  catch (error) { unstable_rethrow(error); return null; }
}

export async function loadInvitationPage(page: unknown) {
  const context = await requireAccessContext(PERMISSIONS.usersView);
  const parsed = z.number().int().positive().max(100000000).safeParse(page);
  if (!parsed.success) return null;
  try { return await getPendingInvitations(context.church.id, parsed.data); }
  catch (error) { unstable_rethrow(error); return null; }
}

export async function loadAccessTotals() {
  const context = await requireAccessContext(PERMISSIONS.usersView);
  try { return await getAccessTotals(context.church.id); }
  catch (error) { unstable_rethrow(error); return null; }
}
