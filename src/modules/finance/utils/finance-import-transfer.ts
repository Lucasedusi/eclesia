import type { FinanceActionResult } from "../types/finance.types";

export const PREFIX_BYTES = 1024 * 1024;
export const DIRECT_BYTES = 4 * PREFIX_BYTES;
export const MAX_IMPORT_BYTES = DIRECT_BYTES + PREFIX_BYTES;

// Both multipart requests leave headroom for the action envelope. Never
// transport a ticket in a URL or persist it in the browser.
export async function sendFinanceImport<T>(
  form: FormData,
  file: File,
  stage: (form: FormData) => Promise<FinanceActionResult<string>>,
  finish: (form: FormData) => Promise<FinanceActionResult<T>>,
): Promise<FinanceActionResult<T>> {
  if (!file.size || file.size > MAX_IMPORT_BYTES)
    return { ok: false, code: "INVALID_INPUT", message: "Escolha um arquivo válido de até 5 MB." };
  if (file.size > DIRECT_BYTES) {
    const first = new FormData();
    for (const key of ["unit", "cashboxId"]) {
      const field = form.get(key);
      if (typeof field === "string") first.set(key, field);
    }
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    first.set("digest", Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,"0")).join(""));
    first.set("file", file.slice(0, PREFIX_BYTES), file.name);
    const result = await stage(first);
    if (!result.ok) return result;
    form.set("part", result.data);
    form.set("file", file.slice(PREFIX_BYTES), file.name);
  } else {
    form.set("file", file);
  }
  return finish(form);
}
