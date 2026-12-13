import { beforeEach, expect, it, vi } from "vitest";
import { assembleImport, cleanupImportParts, stageImportPart } from "./finance-import-parts.service";
import { DIRECT_BYTES, MAX_IMPORT_BYTES, sendFinanceImport } from "../utils/finance-import-transfer";
vi.mock("server-only", () => ({}));
const objects = new Map<string, Blob>();
const provider = {
  list: async () => ({ data: [...objects.keys()].map(name => ({ name, created_at: new Date().toISOString() })) }),
  upload: async (path: string, bytes: Uint8Array<ArrayBuffer>) => {
    objects.set(path, new Blob([bytes]));
    return {};
  },
  download: async (path: string) => ({ data: objects.get(path) }),
  remove: async (paths: string[]) => {
    for (const path of paths) objects.delete(path);
    return {};
  },
};
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ storage: { from: () => provider } }),
}));
const owner = { church: "a", actor: "test", kind: "bank" as const, unit:"unit", account:"box" };
const make = (size: number) => new File([new Uint8Array([80,75,3,4]),new Uint8Array(size-4)],"sample.xlsx");
async function stage(form: FormData) {
  return { ok: true as const, data: await stageImportPart(owner,form) };
}
beforeEach(() => objects.clear());
it.each([DIRECT_BYTES, DIRECT_BYTES+1,4499999,4500000,4500001,MAX_IMPORT_BYTES])(
  "assembles %i bytes without sending a large multipart body", async size => {
    const source = make(size);
    const upload = vi.fn(stage);
    const result = await sendFinanceImport(new FormData(), source, upload, async form => {
      expect((await new Response(form).arrayBuffer()).byteLength).toBeLessThan(4500000);
      const file = await assembleImport(owner,form);
      expect(Buffer.from(await file.arrayBuffer()).equals(Buffer.from(await source.arrayBuffer()))).toBe(true);
      return { ok: true, data: file.size };
    });
    expect(result).toEqual({ ok:true, data:size });
    expect(upload).toHaveBeenCalledTimes(size>DIRECT_BYTES ? 1 : 0);
    expect(objects.size).toBe(0);
  });
it("rejects oversized uploads before staging", async () => {
  const upload = vi.fn(stage);
  expect((await sendFinanceImport(new FormData(),make(MAX_IMPORT_BYTES+1),upload,upload)).ok).toBe(false);
  expect(upload).not.toHaveBeenCalled();
});
it("binds the part to the session owner, tenant, unit, account, purpose and digest", async () => {
  const form = new FormData();
  await sendFinanceImport(form,make(MAX_IMPORT_BYTES),stage,async () => ({ok:true,data:null}));
  for (const change of [{ actor:"other" },{ church:"b" },{ unit:"other" },{ account:"other" }]) {
    await expect(assembleImport({ ...owner, ...change },form)).rejects.toThrow("FINANCE_IMPORT_TRANSFER");
  }
  await expect(assembleImport({ ...owner, kind:"plan" },form)).rejects.toThrow();
  await cleanupImportParts();
  expect(objects.size).toBe(1);
  form.set("file",make(DIRECT_BYTES));
  await expect(assembleImport(owner,form)).rejects.toThrow("FINANCE_IMPORT_TRANSFER");
  expect(objects.size).toBe(0);
});
it("rejects expired tickets and deletes only stale objects", async () => {
  const form = new FormData();
  await sendFinanceImport(form,make(MAX_IMPORT_BYTES),stage,async () => ({ok:true,data:null}));
  const now = Date.now();
  const time = vi.spyOn(Date, "now").mockReturnValue(now+16*60*1000);
  try {
    await expect(assembleImport(owner,form)).rejects.toThrow("FINANCE_IMPORT_TRANSFER");
    await cleanupImportParts();
    expect(objects.size).toBe(0);
  } finally { time.mockRestore(); }
});
