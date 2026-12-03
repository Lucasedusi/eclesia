"use client";

import { BookOpen, CalendarDays, CreditCard, Ellipsis, FolderOpen, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MemberCapabilities } from "../types/member.types";
import { Tab, Tabs } from "./member-details.styles";

const sections = [
  { id: "data", label: "Dados de cadastro", icon: UserRound },
  { id: "history", label: "Histórico eclesiástico", icon: BookOpen, permission: "viewHistory" },
  { id: "events", label: "Eventos", icon: CalendarDays, permission: "viewEvents" },
  { id: "finance", label: "Financeiro", icon: CreditCard, permission: "viewFinance" },
  { id: "documents", label: "Documentos", icon: FolderOpen, permission: "viewDocuments" },
] as const;

export type MemberDetailSection = typeof sections[number]["id"];

export function MemberDetailSections({ active, capabilities, host, onSelect }: {
  active: MemberDetailSection;
  capabilities: MemberCapabilities;
  host: HTMLElement | null;
  onSelect: (section: MemberDetailSection) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const available = sections.filter(section => (!host || section.id !== "documents") &&
    (!("permission" in section) || capabilities[section.permission]));

  useEffect(() => {
    if (!host || !open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !host?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [host, open]);

  if (!host) return <Tabs aria-label="Seções da ficha">
    {available.map(({ id, label, icon: Icon }) => <Tab type="button" key={id} $active={id === active} onClick={() => onSelect(id)}>
      <Icon /> {label}
    </Tab>)}
  </Tabs>;
  if (available.length === 1) return null;

  return createPortal(<div onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (open && event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }
  }}>
    <button type="button" ref={trigger} aria-label="Seções da ficha" aria-controls={id} aria-expanded={open}
      onClick={() => setOpen(!open)}><Ellipsis size={20} aria-hidden="true" /></button>
    <nav id={id} aria-label="Seções da ficha" hidden={!open}>
      {available.filter(section => section.id !== "data" || active !== "data").map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-current={id === active ? "true" : undefined} onClick={() => {
          host.closest('[role="dialog"]')?.querySelector("[data-modal-body]")?.scrollTo({ top: 0, behavior: "instant" });
          onSelect(id);
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}><Icon size={17} aria-hidden="true" />{label}</button>
      ))}
    </nav>
  </div>, host);
}
