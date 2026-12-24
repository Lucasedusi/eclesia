import { beforeEach, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { FinanceContext } from "../types/finance.types";
import { readFinanceReviewKey } from "./finance-transaction-review.service";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ request: vi.fn(), admin: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient("http://127.0.0.1:54321", "test", { global: { fetch: mocks.request } }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));

const context = {
  auth: { profile: { id: "reader" }, access: { id: "membership", role: "TREASURER", scope: "CONGREGATION" } },
  churchId: "church", congregationId: "unit", capabilities: { view: true },
} as FinanceContext;
const id = "30000000-0000-4000-8000-000000000003";
const row = () => ({
  id, revision: 1, status: "CONFIRMED", created_by: "creator", attendance_id: "group",
  documents: [{ id: "a", file_name: "a" }, { id: "b", file_name: "b" }], documentCount: [{ count: 2 }],
  revisions: [{ id: "v1", revision: 1, created_by: "creator" }], revisionCount: [{ count: 1 }],
  receipts: [], receiptCount: [{ count: 0 }],
  attendance: { revision: 1, receipts: [{ id: "r", receipt_number: "1", revision: 1, receipt_status: "ISSUED" }], receiptCount: [{ count: 1 }] },
});
let record: ReturnType<typeof row> | null;
let author: string;
beforeEach(() => {
  vi.resetAllMocks();
  record = row();
  author = "Autor";
  mocks.request.mockImplementation(async () => Response.json(record ? [record] : []));
  mocks.admin.mockImplementation(() => createClient("http://127.0.0.1:54321", "test", {
    global: { fetch: async () => Response.json([{ id: "creator", full_name: author }]) },
  }));
});
const read = () => readFinanceReviewKey(context, id);

it("checks only the selected transaction and its scoped, active relations", async () => {
  const key = await read();
  expect(key).toMatch(/^[a-f0-9]{64}$/);
  expect(mocks.request).toHaveBeenCalledTimes(1);
  const params = new URL(mocks.request.mock.calls[0][0]).searchParams;
  expect(params.get("id")).toBe("eq." + id);
  expect(params.get("select")).not.toMatch(/previous_values|new_values|snapshot/);
  for (const path of ["", "documents.", "documentCount.", "receipts.", "receiptCount.", "revisions.",
    "revisionCount.", "attendance.", "attendance.receipts.", "attendance.receiptCount."]) {
    expect(params.get(path + "church_id")).toBe("eq.church");
    expect(params.get(path + "congregation_id")).toBe("eq.unit");
    expect(params.get(path + "deleted_at")).toBe("is.null");
  }
  expect(params.get("documents.status")).toBe("eq.ACTIVE");
  expect(params.get("documentCount.status")).toBe("eq.ACTIVE");
  record!.documents.reverse();
  expect(await read()).toBe(key);
  expect(await readFinanceReviewKey({ ...context, churchId: "other" }, id)).not.toBe(key);
  expect(await readFinanceReviewKey({ ...context, congregationId: "other" }, id)).not.toBe(key);
});
it("detects changes without relying solely on the transaction revision", async () => {
  const key = await read();
  for (const change of [
    () => { record!.documents[0].id = "replacement"; },
    () => { record!.documents[0].file_name = "renamed"; },
    () => { record!.attendance.receipts[0].receipt_status = "SUPERSEDED"; },
    () => { record!.attendance.revision++; },
    () => { record!.revisions[0].id = "replaced"; },
    () => { record!.status = "CANCELLED"; },
    () => { author = "Outro"; },
  ]) {
    record = row();
    change();
    const updated = await read();
    expect(updated).toBeTruthy();
    expect(updated).not.toBe(key);
  }
});
it("cannot certify truncated, repeated or inconsistent results", async () => {
  record!.documentCount[0].count++;
  expect(await read()).toBeNull();
  record = row();
  record.documents[0].id = "b";
  expect(await read()).toBeNull();
  record = row();
  record.revision = 3;
  expect(await read()).toBeNull();
  record = row();
  record.attendance.receiptCount[0].count++;
  expect(await read()).toBeNull();
  expect(mocks.admin).not.toHaveBeenCalled();
});
it("never resolves authors of an inaccessible record", async () => {
  record = null;
  await expect(read()).rejects.toThrow("FORBIDDEN");
  expect(mocks.admin).not.toHaveBeenCalled();
});
