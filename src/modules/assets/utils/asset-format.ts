const wholeNumber = new Intl.NumberFormat("pt-BR");

export function formatAssetNumber(number: string) {
  return `PAT-${number.padStart(6, "0")}`;
}

// The database sends decimal strings, including totals above Number.MAX_SAFE_INTEGER.
export function formatAssetAmount(amount: string) {
  return "R$\u00a0" + formatAssetPrice(amount);
}

export function formatAssetPrice(amount: string) {
  const [whole, fraction = ""] = amount.split(".");
  return `${wholeNumber.format(BigInt(whole))},${fraction.slice(0, 2).padEnd(2, "0")}`;
}
