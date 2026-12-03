const DEFAULT_REDIRECT = "/";

export function getSafeRedirect(
  value: FormDataEntryValue | string | null | undefined,
  fallback = DEFAULT_REDIRECT,
) {
  if (typeof value !== "string") return fallback;

  const candidate = value.trim();

  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    Array.from(candidate).some(char => char.charCodeAt(0) < 32)
  ) {
    return fallback;
  }

  const url = new URL(candidate, "https://app.invalid");
  if (url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search + url.hash;
}
