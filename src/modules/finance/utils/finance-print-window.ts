// Reserve a window during the user's click. Browser failures must never
// change the result of a financial operation or cause it to be resubmitted.
export function reservePrintWindow() {
  let popup: Window | null = null;
  try {
    popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    return popup;
  } catch {
    closePrintWindow(popup);
    return null;
  }
}

export function closePrintWindow(popup: Window | null) {
  try { popup?.close(); } catch { /* Browser already detached the window. */ }
}

export function showPrintWindow(popup: Window | null, url: string) {
  try {
    if (!popup || popup.closed) return false;
    popup.location.href = url;
    return true;
  } catch {
    closePrintWindow(popup);
    return false;
  }
}
