import { expect, it, vi } from "vitest";
import { completeEventRows, confirmExport, verifyReport } from "./event-pages";

vi.mock("server-only", () => ({}));

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }));

it.each([0, 199, 200, 201, 299, 300, 301, 499, 500, 501, 999, 1000, 1001])("confere as %i linhas com contagem exata", async (count) => {
  const source = rows(count);
  const result = await completeEventRows(async (from, to) => ({
    data: source.slice(from, to + 1), error: null, count,
  }));
  expect(result.data).toEqual(source);
});

it.each(["repetida", "ausente", "nova", "sem contagem", "erro"])("recusa página com linha %s", async (kind) => {
  const source = rows(1001);
  await expect(completeEventRows(async (from, to) => ({
    data: kind === "repetida" && from ? [source[0]] : source.slice(from, kind === "ausente" ? from + 1 : to + 1),
    count: kind === "sem contagem" ? null : kind === "nova" && from ? 1002 : 1001,
    error: kind === "erro" ? { message: "interno" } : null,
  }))).rejects.toThrow(/novamente/);
});

it("recusa alteração mesmo com o mesmo total e permite apenas a variação do instante de emissão", () => {
  const original = { issuedAt: "a", rows: [{ id: "1", value: 1 }] };
  expect(() => verifyReport(original, { ...original, issuedAt: "b" })).not.toThrow();
  expect(() => verifyReport(original, { ...original, rows: [{ id: "1", value: 2 }] })).toThrow(/novamente/);
});

it("só libera a emissão depois da confirmação da auditoria", async () => {
  const record = vi.fn().mockResolvedValueOnce({ error: {} }).mockRejectedValueOnce(new Error("interno")).mockResolvedValueOnce({ error: null });
  await expect(confirmExport(record)).rejects.toThrow(/auditoria/);
  await expect(confirmExport(record)).rejects.toThrow(/auditoria/);
  await expect(confirmExport(record)).resolves.toBeUndefined();
  expect(record).toHaveBeenCalledTimes(3);
});
