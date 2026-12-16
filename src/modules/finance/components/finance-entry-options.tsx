import { Fragment, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, Search, X } from "lucide-react";
import type { PickerPanelProps } from "@/components/form/pickers/picker-select";
import { useFinanceMobileViewport } from "../hooks/use-finance-entry-viewport";
import { filterEntryOptions, prepareEntryOptions } from "../utils/finance-entry-options";

export function FinanceMobileOptions({
  field, choices, selected, listId, label, alwaysSearch, choose, dismiss,
}: PickerPanelProps) {
  const dialog = field.closest<HTMLElement>(".entry-guided, .finance-mobile-surface");
  const list = useRef<HTMLDivElement>(null);
  useFinanceMobileViewport(list, !dialog);
  const back = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const { options, grouped, searchable } = useMemo(
    () => prepareEntryOptions(choices, field.required, alwaysSearch),
    [choices, field, alwaysSearch],
  );
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(() => Math.max(0, options.findIndex(item => item.value === selected)));
  const visible = useMemo(() => filterEntryOptions(options, query), [options, query]);
  const activeId = visible[active] ? listId + "-" + active : undefined;

  // In a nested panel the draft stays mounted but inert. A standalone panel
  // already has a modal and owns its viewport.
  useLayoutEffect(() => {
    if (!dialog) return;
    list.current?.focus({ preventScroll: true });
    const siblings = dialog.querySelectorAll<HTMLElement>(":scope > :not([data-entry-options], [inert])");
    const scroll = field.closest<HTMLElement>("[data-entry-scroll]");
    const previous = scroll?.scrollTop ?? 0;
    siblings.forEach(element => { element.inert = true; });
    return () => {
      siblings.forEach(element => { element.inert = false; });
      if (field.isConnected) field.focus({ preventScroll: true });
      if (scroll) scroll.scrollTop = previous;
    };
  }, [dialog, field]);

  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    if (!activeId || active === 0) {
      box.scrollTop = 0;
      return;
    }
    const item = document.getElementById(activeId);
    if (!item) return;
    function reveal() {
      if (!box || !item) return;
      const rect = item.getBoundingClientRect();
      const bounds = box.getBoundingClientRect();
      // Leave space for the focus outline even when scroll offsets round to pixels.
      if (rect.top < bounds.top) box.scrollTop += rect.top - bounds.top - 8;
      else if (rect.bottom > bounds.bottom) box.scrollTop += rect.bottom - bounds.bottom + 8;
    }
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(box);
    return () => observer.disconnect();
  }, [active, activeId, query]);

  function select(index: number) {
    const item = visible[index];
    if (!item) return;
    // A second tap on the same value should not reset dependent fields.
    if (item.value === selected) dismiss();
    else choose(item);
  }
  function filter(value: string) {
    setQuery(value);
    setActive(0);
  }
  function navigate(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    const { key, target } = event;
    if (key === "Escape") {
      event.preventDefault();
      dismiss();
    } else if (key === "Tab") {
      if (event.shiftKey && target === back.current) {
        event.preventDefault();
        list.current?.focus();
      } else if (!event.shiftKey && target === list.current) {
        event.preventDefault();
        back.current?.focus();
      }
    } else if (target === search.current && ["Enter", "ArrowDown", "ArrowUp"].includes(key)) {
      event.preventDefault();
      // The keyboard's search action dismisses the keyboard, never confirms an item.
      if (visible.length) {
        setActive(key === "ArrowUp" ? visible.length - 1 : 0);
        list.current?.focus({ preventScroll: true });
      }
    } else if (target === list.current && visible.length) {
      const last = visible.length - 1;
      switch (key) {
        case "Home": setActive(0); break;
        case "End": setActive(last); break;
        case "ArrowUp": setActive(Math.max(0, active - 1)); break;
        case "ArrowDown": setActive(Math.min(last, active + 1)); break;
        case "Enter":
        case " ": select(active); break;
        default: return;
      }
      event.preventDefault();
    }
  }
  const panel = (
    <div data-entry-options="" onKeyDown={navigate}>
      <div className="entry-options-header">
        <button type="button" ref={back} data-entry-options-close="" aria-label="Voltar sem alterar"
          onMouseDown={event => event.preventDefault()} onClick={dismiss}>
          <ArrowLeft aria-hidden="true" size={22} />
        </button>
        <h3 id={listId + "-label"}>{label}</h3>
      </div>
      {searchable && (
        <div className="entry-options-search">
          <Search aria-hidden="true" size={19} />
          <input ref={search} type="search" enterKeyHint="search" autoComplete="off" spellCheck={false}
            placeholder="Buscar na lista"
            aria-label={`Buscar em ${label}`} aria-controls={listId} value={query}
            onChange={event => { event.stopPropagation(); filter(event.target.value); }} />
          {query && <button type="button" aria-label="Limpar busca" onMouseDown={event => event.preventDefault()} onClick={() => {
            filter("");
            search.current?.focus({ preventScroll: true });
          }}><X aria-hidden="true" size={18} /></button>}
        </div>
      )}
      <div role="status" className="entry-options-status">
        {visible.length === 0
          ? options.length ? "Nenhuma opção encontrada. Tente outro termo." : "Nenhuma opção disponível."
          : visible.length === 1 ? "1 opção" : `${visible.length} opções`}
      </div>
      <div ref={list} tabIndex={0} role="listbox" aria-labelledby={listId + "-label"} id={listId}
        aria-activedescendant={activeId} className="entry-options-list">
        {visible.map((item, i) => (
          <Fragment key={item.value}>
            {grouped && !query.trim() && item.group && item.group !== visible[i - 1]?.group && (
              <div className="entry-options-letter" aria-hidden="true">{item.group}</div>
            )}
            <div role="option" id={listId + "-" + i} aria-selected={item.value === selected}
              data-active={i === active} onMouseDown={event => event.preventDefault()}
              onClick={() => select(i)}>
              <span>{item.text}</span>
              {item.value === selected && <Check size={20} aria-hidden="true" />}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
  return dialog ? createPortal(panel, dialog) : panel;
}
