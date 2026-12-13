import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { DIRECT_BYTES, PREFIX_BYTES } from "../utils/finance-import-transfer";

type Owner = { church: string; actor: string } & (
  | { kind: "plan" }
  | { kind: "bank"; unit: string; account: string }
);
const lifetime = 10 * 60 * 1000;
const bucket = () => createAdminClient().storage.from("finance-import-parts");
const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const failure = () => new Error("FINANCE_IMPORT_TRANSFER");
function address(owner: Owner, ticket: string) {
  const fields = [owner.church, owner.actor, owner.kind];
  if (owner.kind === "bank") fields.push(owner.unit, owner.account);
  return hash(JSON.stringify(fields)) + "-" + hash(ticket);
}
function validateFile(owner: Owner, file: FormDataEntryValue | null): asserts file is File {
  if (!(file instanceof File) || file.name.length > 255 ||
    !(owner.kind === "plan" ? /\.pdf$/i : /\.xlsx$/i).test(file.name))
    throw new Error(owner.kind === "plan" ? "ACCOUNTING_PLAN_FILE" : "BANK_IMPORT_FILE");
}

// Only called after the action authorizes the resource. A fresh single-use key
// lives in the POST exchange, never alongside the encrypted prefix in Storage.
export async function stageImportPart(owner: Owner, form: FormData) {
  const file = form.get("file");
  validateFile(owner, file);
  const digest = form.get("digest");
  if (file.size !== PREFIX_BYTES || typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest))
    throw failure();
  const prefix = Buffer.from(await file.arrayBuffer());
  const magic = owner.kind === "plan" ? Buffer.from("%PDF-") : Buffer.from([80,75,3,4]);
  if (!prefix.subarray(0,magic.length).equals(magic)) throw failure();
  const key = randomBytes(32), iv = randomBytes(12);
  const ticket = [Date.now(), key.toString("hex"), iv.toString("hex"), digest].join(".");
  const path = address(owner, ticket);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(path));
  const encrypted = Buffer.concat([cipher.update(prefix), cipher.final(), cipher.getAuthTag()]);
  // Retry orphan cleanup on new large uploads even without a cron schedule.
  await cleanupImportParts().catch(() => undefined);
  const result = await bucket().upload(path, encrypted, {
    contentType: "application/octet-stream", upsert: false, cacheControl: "0",
  });
  if (result.error) throw failure();
  return ticket;
}

export async function assembleImport(owner: Owner, form: FormData) {
  const file = form.get("file");
  validateFile(owner, file);
  const ticket = form.get("part");
  if (ticket === null) return file;
  if (typeof ticket !== "string" || !/^\d{13}\.[a-f0-9]{64}\.[a-f0-9]{24}\.[a-f0-9]{64}$/.test(ticket) ||
    file.size <= DIRECT_BYTES - PREFIX_BYTES || file.size > DIRECT_BYTES) throw failure();
  const [timestamp,key,iv,digest] = ticket.split(".");
  const age = Date.now() - Number(timestamp);
  if (age < -30000 || age > lifetime) throw failure();
  const path = address(owner, ticket);
  const store = bucket();
  const { data, error } = await store.download(path);
  if (error || !data) throw failure();
  try {
    if (data.size !== PREFIX_BYTES + 16) throw failure();
    const encrypted = Buffer.from(await data.arrayBuffer());
    const cipher = createDecipheriv("aes-256-gcm", Buffer.from(key,"hex"), Buffer.from(iv,"hex"));
    cipher.setAAD(Buffer.from(path));
    cipher.setAuthTag(encrypted.subarray(PREFIX_BYTES));
    const bytes = Buffer.concat([cipher.update(encrypted.subarray(0,PREFIX_BYTES)), cipher.final(),
      Buffer.from(await file.arrayBuffer())]);
    if (hash(bytes) !== digest) throw failure();
    return new File([bytes], file.name);
  } catch {
    throw failure();
  } finally {
    // A failed removal must not trigger a second business operation.
    await store.remove([path]).catch(() => undefined);
  }
}

export async function cleanupImportParts() {
  const store = bucket();
  const { data, error } = await store.list("", {
    limit: 100, sortBy: { column: "created_at", order: "asc" },
  });
  if (error) throw failure();
  const paths = data.filter(part => /^[a-f0-9]{64}-[a-f0-9]{64}$/.test(part.name) &&
    Date.parse(part.created_at ?? "") < Date.now() - lifetime - 5 * 60 * 1000).map(part => part.name);
  if (paths.length && (await store.remove(paths)).error) throw failure();
}
