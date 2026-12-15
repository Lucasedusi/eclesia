import { z } from "zod";
import { isValidCpf } from "@/utils/input-masks";
export const congregationSearchSchema = z.string().trim().min(2).max(160);
const paging = {
  page: z.number().int().min(1).max(10000).optional(),
  memberUnitId: z.uuid().optional(),
};
export const contributorPageSchema = z.object({
  hasMore: z.boolean(),
  items: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    memberCode: z.string().nullable(),
    congregationName: z.string(),
    suggestedClassificationId: z.uuid().nullable(),
  })).max(5),
});
export const contributorSearchSchema = z.discriminatedUnion("kind", [
  z
    .object({
      ...paging,
      kind: z.literal("NAME"),
      value: z.string().trim().max(160).transform((v) => v.replace(/\s+/gu, " ")).pipe(z.string().min(3)),
    })
    .strict(),
  z
    .object({
      ...paging,
      kind: z.literal("MEMBER_CODE"),
      value: z.string().trim().min(3).max(80),
    })
    .strict(),
  z
    .object({
      ...paging,
      kind: z.literal("CPF"),
      value: z
        .string()
        .trim()
        .max(14)
        .regex(/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/)
        .refine(isValidCpf, "Informe um CPF válido.")
        .transform((v) => v.replace(/\D/g, "")),
    })
    .strict(),
  z
    .object({
      ...paging,
      kind: z.literal("CREDENTIAL"),
      value: z.string().trim().min(43).max(2048),
    })
    .strict(),
]);
export function extractFinanceCredential(value: string) {
  const text = value.trim();
  if (/^[A-Za-z0-9_-]{43}$/.test(text)) return text;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new Error("INVALID_INPUT");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.search || url.hash)
    throw new Error("INVALID_INPUT");
  const match = /^\/verificar\/membro\/([A-Za-z0-9_-]{43})\/?$/.exec(
    url.pathname,
  );
  if (!match) throw new Error("INVALID_INPUT");
  return match[1];
}
