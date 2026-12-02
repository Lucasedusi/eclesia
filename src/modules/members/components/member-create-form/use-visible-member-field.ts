"use client";

import { useEffect, type RefObject } from "react";

export function useVisibleMemberField(ref: RefObject<HTMLFormElement | null>, enabled: boolean) {
  useEffect(() => {
    const form = ref.current;
    const page = form?.closest<HTMLElement>("[data-member-create]");
    if (!enabled || !form || !page) return;
    const viewport = window.visualViewport;
    const mobile = window.matchMedia("(max-width: 850px)");
    const header = page.closest("[data-app-shell]")?.querySelector("header");
    const navigation = page.closest("[data-app-shell]")?.querySelector("nav[aria-label='Navegação inferior']");
    let frame = 0;

    function update() {
      if (!page || !form) return;
      const field = document.activeElement;
      const typing = mobile.matches && field instanceof HTMLElement && form.contains(field)
        && field.matches('textarea, input:not([type="checkbox"], [type="radio"], [type="hidden"], [readonly])');
      page.toggleAttribute("data-typing", typing);
      if (!typing) {
        page.style.removeProperty("--keyboard-space");
        return;
      }

      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const obscured = Math.max(0, document.documentElement.clientHeight - bottom);
      page.style.setProperty("--keyboard-space", obscured + "px");
      const visibleTop = Math.max(top, header?.getBoundingClientRect().bottom ?? top) + 12;
      const visibleBottom = Math.min(bottom, navigation?.getBoundingClientRect().top ?? bottom) - 16;
      const group = field.closest("label");
      const bounds = group?.getBoundingClientRect();
      const rect = bounds && bounds.height <= visibleBottom - visibleTop ? bounds : field.getBoundingClientRect();
      if (rect.bottom > visibleBottom) window.scrollBy({ top: rect.bottom - visibleBottom, behavior: "instant" });
      else if (rect.top < visibleTop) window.scrollBy({ top: rect.top - visibleTop, behavior: "instant" });
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    form.addEventListener("focusin", schedule);
    form.addEventListener("focusout", schedule);
    viewport?.addEventListener("resize", schedule);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("focusin", schedule);
      form.removeEventListener("focusout", schedule);
      viewport?.removeEventListener("resize", schedule);
      window.removeEventListener("resize", schedule);
      page.removeAttribute("data-typing");
      page.style.removeProperty("--keyboard-space");
    };
  }, [ref, enabled]);
}
