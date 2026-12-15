import { it, expect } from "vitest";
import {
  contributorSearchSchema,
  extractFinanceCredential,
} from "./finance-contributor";
it("validates exact CPF and limits name searches", () => {
  expect(
    contributorSearchSchema.safeParse({ kind: "NAME", value: "Jo" }).success,
  ).toBe(false);
  expect(
    contributorSearchSchema.safeParse({ kind: "CPF", value: "00000000000" })
      .success,
  ).toBe(false);
  expect(
    contributorSearchSchema.safeParse({ kind: "CPF", value: "529.982.247-25" })
      .success,
  ).toBe(true);
});
it("reads a credential as data and rejects arbitrary navigation", () => {
  const token = "a".repeat(43);
  expect(
    extractFinanceCredential(
      `https://igreja.example/verificar/membro/${token}`,
    ),
  ).toBe(token);
  expect(() => extractFinanceCredential("javascript:alert(1)")).toThrow();
  expect(() =>
    extractFinanceCredential(`https://external.example/path/${token}`),
  ).toThrow();
});

it("accepts paginated names, not invalid pages or a claimed scope", () => {
  const query = { kind: "NAME", value: "  Maria    Silva ", page: 2, memberUnitId: "30000000-0000-4000-8000-000000000001" };
  expect(contributorSearchSchema.safeParse(query)).toMatchObject({ success: true, data: { value: "Maria Silva", page: 2 } });
  for (const patch of [{ page: 0 }, { page: 1.3 }, { memberUnitId: "invalid" }, { admin: true }]) {
    expect(contributorSearchSchema.safeParse({ ...query, ...patch }).success).toBe(false);
  }
});
