"use client";

import { ChevronRight, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Modal, ModalLoading } from "@/components/ui/modal";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { formatPersonName, getInitials } from "@/utils/person-name";
import type { MemberQuickSearchResult, QuickSearchMember } from "../types/member.types";
import { quickSearchTerm } from "../utils/member-quick-search";
import styles from "./member-quick-search.module.css";

const MemberDetails = dynamic(() => import("./member-details-dialog").then(module => module.MemberDetailsModal), {
  loading: () => <ModalLoading title="Ficha do membro" />,
});

function Avatar({ member }: { member: QuickSearchMember }) {
  const [failed, setFailed] = useState(false);
  return <span className={styles.avatar} aria-hidden="true">
    {member.photoUrl && !failed
      ? <Image unoptimized width={40} height={40} alt="" src={member.photoUrl} onError={() => setFailed(true)} />
      : getInitials(member.fullName)}
  </span>;
}

function searchStatus(term: string, result: MemberQuickSearchResult | "error" | null) {
  if (!term) return "Digite pelo menos 3 caracteres.";
  if (!result) return "Buscando membros…";
  if (result === "error") return "Não foi possível buscar. Tente novamente.";
  const count = result.items.length;
  if (!count) return "Nenhum membro encontrado.";
  if (count === 5) return "Exibindo os primeiros 5 resultados.";
  return count === 1 ? "1 resultado" : `${count} resultados`;
}

function focusInput(dialog: HTMLElement) {
  return dialog.querySelector("input");
}

export default function MemberQuickSearch({ accessId, onClose }: { accessId: string; onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [result, setResult] = useState<MemberQuickSearchResult | "error" | null>(null);
  const [selected, setSelected] = useState<QuickSearchMember | null>(null);
  const term = quickSearchTerm(value);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1023px)");
    function checkViewport() { if (!mobile.matches) onClose(); }
    checkViewport();
    mobile.addEventListener("change", checkViewport);
    return () => mobile.removeEventListener("change", checkViewport);
  }, [onClose]);

  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/members/quick-search", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Eklesias-Access": accessId },
          body: JSON.stringify({ search: term }),
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data: MemberQuickSearchResult = await response.json();
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setResult("error");
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term, accessId]);

  function changeSearch(next: string) {
    if (quickSearchTerm(next) !== term) setResult(null);
    setValue(next);
  }

  if (selected && result && result !== "error") {
    return <MemberDetails member={{ ...selected, regionName: null }} capabilities={result.capabilities}
      onClose={() => setSelected(null)} onEdit={onClose} onChanged={() => router.refresh()} />;
  }

  const items = result && result !== "error" ? result.items : [];
  return <Modal title="Pesquisar membros" size="sm" className={styles.dialog} initialFocus={focusInput} onClose={onClose}>
    <div className={styles.search}>
      <Search size={19} aria-hidden="true" />
      <input ref={input} aria-label="Nome ou matrícula" placeholder="Nome ou matrícula" autoComplete="off"
        maxLength={80} value={value} onChange={event => changeSearch(event.target.value)}
        enterKeyHint="search" onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      {value && <button type="button" aria-label="Limpar pesquisa" onClick={() => { changeSearch(""); input.current?.focus(); }}>
        <X size={18} aria-hidden="true" />
      </button>}
    </div>
    <p role="status" className={styles.status}>{searchStatus(term, result)}</p>
    {items.length > 0 && <ul className={styles.results} aria-label="Resultados da pesquisa">
      {items.map(member => <li key={member.id}>
        <button type="button" className={styles.open} aria-label={`Ver ficha de ${member.fullName}`} onClick={() => setSelected(member)}>
          <Avatar member={member} />
          <span className={styles.identity}>
            <strong>{formatPersonName(member.fullName)}</strong>
            <span>{member.memberCode && `${member.memberCode} · `}{member.congregationName}</span>
          </span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
        {member.whatsappUrl && <a className={styles.contact} href={member.whatsappUrl} target="_blank"
          rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${member.fullName}`}><WhatsAppIcon /></a>}
      </li>)}
    </ul>}
  </Modal>;
}
