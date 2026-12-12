import { beforeEach, expect, it, vi } from "vitest";
import { cacheTags } from "@/lib/cache-tags";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { submitFinanceCommand } from "./finance-command.actions";

const mocks = vi.hoisted(() => ({
  access: vi.fn(), rpc: vi.fn(), updateTag: vi.fn(), revalidatePath: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
vi.mock("next/cache", () => ({
  updateTag: mocks.updateTag, revalidatePath: mocks.revalidatePath,
}));
vi.mock("../services/finance-access.service", () => ({ requireFinanceContext: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: mocks.rpc }) }));

const churchId = crypto.randomUUID();
const congregationId = crypto.randomUUID();
const base = { operationKey: crypto.randomUUID(), congregationId };
const payment = {
  date: "2026-10-04", cashboxId: crypto.randomUUID(), paymentMethodId: crypto.randomUUID(),
  direction: "INCOME", contributor: { kind: "COLLECTIVE" }, documentIds: [],
};
const item = { categoryId: crypto.randomUUID(), departmentId: crypto.randomUUID(), amountCents: 12345 };
const entry = { ...base, ...payment, kind: "RECORD", mode: "SINGLE", items: [item], issueReceipt: true };
const target = { ...base, id: crypto.randomUUID(), expectedRevision: 1, reason: "Revisão do lançamento" };
const correction = { ...target, kind: "CORRECT_TRANSACTION", replacement: { ...payment, item } };
const cancellation = { ...target, kind: "CANCEL_TRANSACTION" };
const result = {
  operationId: crypto.randomUUID(), transactionIds: [target.id], attendanceId: null,
  transferId: null, receiptId: crypto.randomUUID(), revision: 1, replayed: false,
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.access.mockResolvedValue({ churchId, congregationId });
  mocks.rpc.mockResolvedValue({ data: result, error: null });
});

it.each([
  [entry, PERMISSIONS.financeCreate],
  [correction, PERMISSIONS.financeUpdate],
  [cancellation, PERMISSIONS.financeCancel],
] as const)("confirma $kind com uma gravação e invalida a unidade autorizada", async (input, permission) => {
  expect(await submitFinanceCommand(input)).toEqual({ ok: true, data: result });
  expect(mocks.access).toHaveBeenCalledExactlyOnceWith({ congregationId, permission });
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("execute_finance_command", {
    p_church_id: churchId, p_payload: input,
  });
  expect(mocks.updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.financeUnit(churchId, congregationId));
  expect(mocks.revalidatePath.mock.calls).toEqual([["/financeiro", "layout"], ["/membros", "layout"]]);
});

it("recusa outra unidade e não usa a igreja enviada pelo cliente", async () => {
  expect(await submitFinanceCommand({ ...entry, churchId })).toMatchObject({ code: "INVALID_INPUT" });
  mocks.access.mockResolvedValueOnce({ churchId, congregationId: crypto.randomUUID() });
  expect(await submitFinanceCommand(entry)).toMatchObject({ code: "FORBIDDEN" });
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.updateTag).not.toHaveBeenCalled();
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

it("não confirma uma revisão desatualizada", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: "CONFLICT" } });
  expect(await submitFinanceCommand(correction)).toMatchObject({ ok: false, code: "CONFLICT" });
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
  expect(mocks.updateTag).not.toHaveBeenCalled();
});

it("trata uma resposta incompleta como incerta e aceita a confirmação da mesma operação", async () => {
  const replay = { ...result, replayed: true };
  mocks.rpc.mockResolvedValueOnce({ data: { operationId: result.operationId }, error: null })
    .mockResolvedValueOnce({ data: replay, error: null });
  expect(await submitFinanceCommand(entry)).toMatchObject({ ok: false, code: "UNAVAILABLE" });
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
  expect(mocks.updateTag).not.toHaveBeenCalled();
  expect(await submitFinanceCommand(entry)).toEqual({ ok: true, data: replay });
  expect(mocks.rpc.mock.calls[1]).toEqual(mocks.rpc.mock.calls[0]);
  expect(mocks.updateTag).toHaveBeenCalledTimes(1);
});
