"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import { normalizeSearchText } from "@/utils/normalize-search-text";
import { FieldPopup } from "./field-popup";
import styles from "./pickers.module.css";

type Choice = { value: string; text: string; group?: string };
type PreparedList = {
  options: Choice[];
  filter: (query: string) => Choice[];
  searchable: boolean;
  grouped: boolean;
};
export type PickerPanelProps = {
  field: HTMLSelectElement;
  choices: Choice[];
  selected: string;
  listId: string;
  label: string;
  alwaysSearch?: boolean;
  choose: (choice: Choice) => void;
  dismiss: () => void;
};

export function PickerSelect({
  label,
  tone = "administrative",
  id: suppliedId,
  children,
  hideLabel,
  fieldClassName,
  popupWidth,
  renderValue,
  optionsPanel,
  prepareList,
  alwaysSearch,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  tone?: "administrative" | "finance";
  hideLabel?: boolean;
  fieldClassName?: string;
  popupWidth?: number;
  renderValue?: (value: string) => ReactNode;
  optionsPanel?: ComponentType<PickerPanelProps>;
  prepareList?: (choices: Choice[], required: boolean, alwaysSearch: boolean) => PreparedList;
  alwaysSearch?: boolean;
}) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const [optionLabel, setOptionLabel] = useState("");
  const select = useRef<HTMLSelectElement>(null);
  const [panel, setPanel] = useState<{
    choices: Choice[];
    field: HTMLSelectElement;
    component?: ComponentType<PickerPanelProps>;
    prepared?: PreparedList;
  } | null>(null);
  // Keep the presentation chosen at opening through viewport changes.
  const OptionsPanel = panel?.component;
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const handledTouch = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const open = panel !== null;
  const choices = OptionsPanel ? undefined : panel?.choices;
  const prepared = panel?.prepared;
  const searchable = prepared?.searchable ?? (alwaysSearch || (choices?.length ?? 0) > 8);
  const visible = prepared?.filter(query) ??
    choices?.filter((option) =>
      normalizeSearchText(option.text).includes(normalizeSearchText(query)),
    ) ?? [];

  function show() {
    const field = select.current;
    if (!field || field.matches(":disabled")) return;
    const options = Array.from(field.options)
      .filter((option) => !option.disabled)
      .map(({ value, text }) => ({ value, text }));
    const caption = field.labels?.[0];
    let accessibleName = label || field.getAttribute("aria-label");
    if (!accessibleName && caption) {
      const range = document.createRange();
      range.selectNodeContents(caption);
      const picker = field.closest("[data-picker]");
      if (picker && caption.contains(picker)) range.setEndBefore(picker);
      accessibleName = range.toString().trim();
    }
    setOptionLabel(accessibleName || "Opções");
    setSelected(field.value);
    if (optionsPanel) field.focus({ preventScroll: true });
    const prepared = optionsPanel ? undefined : prepareList?.(options, field.required, Boolean(alwaysSearch));
    setPanel({ field, choices: options, component: optionsPanel, prepared });
    setQuery("");
    setActive(
      Math.max(
        0,
        (prepared?.options ?? options).findIndex((option) => option.value === field.value),
      ),
    );
  }
  function choose(choice: Choice) {
    const field = select.current;
    if (!field || field.matches(":disabled")) return;
    field.value = choice.value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
    setPanel(null);
    if (!OptionsPanel) field.focus();
  }
  useEffect(() => {
    const field = select.current;
    if (!field || !optionsPanel) return;
    // A touch opens the full panel on pointerup. Suppress the subsequent
    // compatibility click, which can otherwise hit a newly mounted option.
    function finishTouch(event: TouchEvent) {
      if (handledTouch.current && event.cancelable) event.preventDefault();
    }
    field.addEventListener("touchend", finishTouch, { passive: false });
    return () => field.removeEventListener("touchend", finishTouch);
  }, [optionsPanel]);
  useEffect(() => {
    if (open) (search.current ?? list.current)?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (open)
      list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open, query]);

  function navigate(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    const last = Math.max(0, visible.length - 1);
    switch (event.key) {
      case "ArrowDown":
        setActive(Math.min(active + 1, last));
        break;
      case "ArrowUp":
        setActive(Math.max(0, active - 1));
        break;
      case "Home":
        if (event.target === search.current) return;
        setActive(0);
        break;
      case "End":
        if (event.target === search.current) return;
        setActive(last);
        break;
      case "Enter":
        if (visible[active]) choose(visible[active]);
        break;
      case " ":
        if (searchable) return;
        if (visible[active]) choose(visible[active]);
        break;
      case "Tab":
        select.current?.focus();
        setPanel(null);
        return;
      default: {
        if (
          searchable ||
          event.key.length !== 1 ||
          event.ctrlKey ||
          event.metaKey
        )
          return;
        const next = visible.findIndex((option) =>
          normalizeSearchText(option.text).startsWith(
            normalizeSearchText(event.key),
          ),
        );
        if (next >= 0) setActive(next);
        break;
      }
    }
    event.preventDefault();
  }
  const activeId = visible[active] ? id + "-item-" + active : undefined;
  return (
    <div data-picker="" className={[styles.field, tone === "finance" ? "finance-picker-field" : styles.admin, fieldClassName].filter(Boolean).join(" ")}>
      {label && !hideLabel && <label htmlFor={id}>{label}</label>}
      <div className={styles.control}>
        <select
          {...props}
          aria-label={props["aria-label"] ?? (hideLabel ? label : open ? optionLabel : undefined)}
          data-rich={renderValue ? true : undefined}
          ref={select}
          id={id}
          aria-expanded={open}
          aria-controls={open ? id + "-list" : undefined}
          onPointerDown={(event) => {
            handledTouch.current = false;
            if (event.button === 0) event.preventDefault();
          }}
          onPointerUp={(event) => {
            // WebKit may finish a touch on a select without dispatching a click.
            if (event.pointerType !== "touch") return;
            handledTouch.current = true;
            if (open) setPanel(null);
            else show();
          }}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.preventDefault();
            if (handledTouch.current && event.detail > 0) return;
            if (open) setPanel(null);
            else show();
          }}
          onKeyDown={(event) => {
            if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
              event.preventDefault();
              show();
            }
          }}
        >
          {children}
        </select>
        {renderValue && <span aria-hidden="true" className={styles.selectedContent}>{renderValue(String(props.value ?? ""))}</span>}
        <ChevronDown size={17} aria-hidden="true" className={styles.chevron} />
      </div>
      {panel && (OptionsPanel ? (
        <OptionsPanel field={panel.field} choices={panel.choices} label={optionLabel} selected={selected} alwaysSearch={alwaysSearch}
          listId={id + "-list"} choose={choose} dismiss={() => setPanel(null)} />
      ) : (
        <FieldPopup anchor={select} width={popupWidth} onDismiss={() => setPanel(null)}>
          <div onKeyDown={navigate}>
            {searchable && (
              <input
                ref={search}
                role="combobox"
                aria-expanded="true"
                aria-controls={id + "-list"}
                aria-activedescendant={activeId}
                aria-autocomplete="list"
                aria-label={`Buscar em ${optionLabel}`}
                placeholder="Buscar opção"
                value={query}
                onChange={(event) => {
                  event.stopPropagation();
                  setQuery(event.target.value);
                  setActive(0);
                }}
              />
            )}
            {prepared && visible.length > 0 && (
              <div className={styles.count} role="status">
                {visible.length === 1 ? "1 opção" : visible.length + " opções"}
              </div>
            )}
            <div
              id={id + "-list"}
              role="listbox"
              aria-label={optionLabel}
              ref={list}
              tabIndex={-1}
              aria-activedescendant={searchable ? undefined : activeId}
              className={styles.options}
            >
              {visible.map((option, i) => (
                <div
                  role="option"
                  aria-label={renderValue ? option.text : undefined}
                  id={id + "-item-" + i}
                  key={option.value}
                  aria-selected={option.value === selected}
                  data-active={active === i}
                  className={styles.option}
                  onPointerMove={(event) => {
                    if (event.pointerType === "mouse") setActive(i);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => { event.preventDefault(); choose(option); }}
                >
                  {prepared?.grouped && !query.trim() && option.group && option.group !== visible[i - 1]?.group &&
                    <span aria-hidden="true" className={styles.initial}>{option.group}</span>}
                  {renderValue ? renderValue(option.value) : option.text}
                  {option.value === selected && (
                    <Check size={16} aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
            {!visible.length && (
              <p role="status" className={styles.empty}>
                Nenhuma opção encontrada.
              </p>
            )}
          </div>
        </FieldPopup>
      ))}
    </div>
  );
}
