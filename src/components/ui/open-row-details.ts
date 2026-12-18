import type { MouseEvent } from "react";

// Keep the native details button as the keyboard entry point and focus return target.
export function openRowDetails(event: MouseEvent<HTMLElement>) {
  const row = event.currentTarget;
  const target = event.target;
  if (event.defaultPrevented || event.button !== 0 || event.detail > 1 ||
      !(target instanceof Element) || !row.contains(target) ||
      target.closest("button, a, input, select, textarea, [role=menu], [data-row-actions]")) return;
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && row.contains(selection.anchorNode)) return;
  const button = row.querySelector<HTMLButtonElement>("button[data-row-details]:enabled");
  if (!button) return;
  button.focus({ preventScroll: true });
  button.click();
}
