"use client";

import { useLayoutEffect, type RefObject } from "react";

// Keep the opaque dialog at full height. Only its content follows the keyboard.
// Browsers can shrink the visual viewport, the layout viewport, or both.
export function useFinanceMobileViewport(form: RefObject<HTMLElement | null>, guided = true) {
  useLayoutEffect(() => {
    if (!guided) return;
    const dialog = form.current?.closest<HTMLElement>(".entry-guided, .finance-mobile-surface");
    if (!dialog) return;
    const viewport = window.visualViewport;
    let width = window.innerWidth;
    let expanded = window.innerHeight;
    let frame = 0;

    function fit() {
      if (!dialog) return;
      const focused = document.activeElement;
      const input = focused instanceof HTMLElement && dialog.contains(focused) &&
        focused.matches("input, textarea") ? focused : null;
      if (width !== window.innerWidth) {
        width = window.innerWidth;
        expanded = window.innerHeight;
      }
      if (!input) expanded = window.innerHeight;
      const unzoomed = viewport && viewport.scale === 1;
      const height = unzoomed ? viewport.height : window.innerHeight;
      const top = unzoomed ? Math.max(0, viewport.offsetTop) : 0;
      const compact = height <= 520 || expanded - height > 100;
      const search = compact && input?.closest(".finance-member-search");

      dialog.style.setProperty("--entry-height", height + "px");
      dialog.style.setProperty("--entry-top", top + "px");
      dialog.toggleAttribute("data-entry-compact", compact);
      dialog.toggleAttribute("data-entry-searching", Boolean(search));
      if (!input || !compact) return;
      const scroll = input.closest<HTMLElement>("[data-entry-scroll]");
      if (!scroll) return;
      const bounds = scroll.getBoundingClientRect();
      const field = input.getBoundingClientRect();
      if (search) {
        // Align the query once, leaving room for the label and the first result.
        // Do not scroll the page or move the caret as more results arrive.
        const query = input.closest(".finance-person-query");
        if (query) scroll.scrollTop += query.getBoundingClientRect().top - bounds.top - 8;
      } else if (field.bottom > bounds.bottom || field.top < bounds.top) {
        scroll.scrollTop += field.top - bounds.top - (bounds.height - field.height) / 2;
      }
    }

    function schedule() {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        fit();
      });
    }
    function focusIn(event: FocusEvent) {
      // A resize can precede focus in the same frame. Measure the new baseline
      // before the keyboard opens, keeping it when switching between fields.
      const previous = event.relatedTarget;
      if (!(previous instanceof HTMLElement && previous.matches("input, textarea"))) {
        expanded = window.innerHeight;
      }
      schedule();
    }
    fit();
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    dialog.addEventListener("focusin", focusIn);
    dialog.addEventListener("focusout", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      dialog.removeEventListener("focusin", focusIn);
      dialog.removeEventListener("focusout", schedule);
      dialog.removeAttribute("data-entry-compact");
      dialog.removeAttribute("data-entry-searching");
      dialog.style.removeProperty("--entry-height");
      dialog.style.removeProperty("--entry-top");
    };
  }, [form, guided]);
}
