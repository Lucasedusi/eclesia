import { z } from "zod";
import { quickSearchTerm } from "../utils/member-quick-search";

const optionalId = z.union([z.uuid(), z.literal("")]);

export const memberListActionSchema = z.object({
  page: z.int().min(1).max(2147483647),
  pageSize: z.union([z.literal(20), z.literal(50), z.literal(100)]),
  search: z.string().max(80),
  congregationId: optionalId,
  regionId: optionalId,
  roleId: optionalId,
  importBatchId: optionalId,
  status: z.enum(["", "ACTIVE", "INACTIVE", "TRANSFERRED", "DISCIPLINED", "DECEASED"]),
  memberType: z.enum(["", "MEMBER", "CONGREGATED", "VISITOR", "CHILD"]),
  archived: z.boolean(),
  sort: z.enum(["name_asc", "name_desc", "recent", "oldest", "code"]),
});

export const memberListRequestSchema = z.object({
  accessId: z.uuid(),
  scopeKey: z.hash("sha256"),
  recount: z.boolean(),
});

export const quickSearchSchema = z.strictObject({
  search: z.string().max(80).transform(quickSearchTerm).pipe(z.string().min(3)),
});
