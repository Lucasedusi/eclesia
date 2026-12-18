// Tab-scoped recovery stores only an opaque request ID. The draft stays in React.
const key = (accessId: string) => "member-creation:" + accessId;

export function pendingCreation(accessId: string) {
  try {
    const request = sessionStorage.getItem(key(accessId));
    return request && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(request) ? request : null;
  } catch {
    return null;
  }
}

export function rememberCreation(accessId: string, requestId: string) {
  try {
    sessionStorage.setItem(key(accessId), requestId);
  } catch { /* The open form still holds its request ID. */ }
}

export function finishCreation(accessId: string, requestId: string) {
  try {
    if (pendingCreation(accessId) === requestId) sessionStorage.removeItem(key(accessId));
  } catch { /* A later lookup can still confirm the same receipt. */ }
}
