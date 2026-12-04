const storageKey = "eclesias-sidebar-collapsed";
const collapsedAttribute = "data-admin-sidebar-collapsed";

// The browser runs this before parsing the streamed shell or its loading state.
export const sidebarPreferenceScript = `try { document.body.toggleAttribute("${collapsedAttribute}", localStorage.getItem("${storageKey}") === "true"); } catch {}`;

export function isSidebarCollapsed() {
  return document.body.hasAttribute(collapsedAttribute);
}

export function subscribeToSidebarPreference(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { attributes: true, attributeFilter: [collapsedAttribute] });
  return () => observer.disconnect();
}

export function toggleSidebar() {
  const collapsed = document.body.toggleAttribute(collapsedAttribute);
  try {
    localStorage.setItem(storageKey, String(collapsed));
  } catch {
    // The choice still applies to the current document when storage is unavailable.
  }
}
