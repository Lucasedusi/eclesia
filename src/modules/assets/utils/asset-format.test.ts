import { expect, it } from "vitest";
import { formatAssetAmount, formatAssetNumber } from "./asset-format";

it("formata reais sem perder centavos em totais acima do limite seguro dos números JS", () => {
  expect(formatAssetAmount("9007199254740993.01")).toBe("R$\u00a09.007.199.254.740.993,01");
  expect(formatAssetAmount("0")).toBe("R$\u00a00,00");
  expect(formatAssetAmount("1234.5")).toBe("R$\u00a01.234,50");
});

it("mantém todos os dígitos do código patrimonial", () => {
  expect(formatAssetNumber("42")).toBe("PAT-000042");
  expect(formatAssetNumber("1234567")).toBe("PAT-1234567");
});
