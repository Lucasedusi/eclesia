"use client";

import Link from "next/link";
import { Bell, Cake, ListX, MessageCircle, Phone, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { birthdayListResetEvent } from "@/modules/members/utils/birthday-filters";
import * as S from "./app-header.styles";

const localDay = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "long" });
const freshnessMs = 60_000;
const requestTimeoutMs = 10_000;

type BirthdayNotice = {
  day: string;
  count: number;
  items: { id: string; name: string; congregation: string | null; whatsapp: string | null }[];
};

function NoticeSkeleton() {
  return <div role="status" aria-label="Carregando aniversariantes" aria-busy="true">
    {[0, 1, 2].map(index => <div key={index} className="notice-placeholder" aria-hidden="true">
      <span className="app-skeleton-block" />
      <div className="notice-person"><span className="app-skeleton-block" /><span className="app-skeleton-block" /></div>
    </div>)}
  </div>;
}

export function BirthdayNotification({ accessId }: { accessId: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [notice, setNotice] = useState<BirthdayNotice | "error" | "denied" | "cleared" | null>(null);
  const dismiss = useRef<() => void>(null);
  const retry = useRef<() => void>(null);

  useEffect(() => {
    const details = menu.current;
    const storageKey = `eklesias:birthday-notice:${accessId}`;
    let request: AbortController | undefined;
    let day = localDay.format(new Date());
    let clearedDay: string | null = null;
    let freshUntil = 0;
    let denied = false;
    let renewal: number | undefined;

    function scheduleRenewal() {
      window.clearTimeout(renewal);
      if (details?.open && !document.hidden && freshUntil) {
        renewal = window.setTimeout(onToggle, Math.max(0, freshUntil - Date.now()));
      }
    }

    function reset() {
      window.clearTimeout(renewal);
      request?.abort();
      request = undefined;
      freshUntil = 0;
      setNotice(null);
    }

    async function refresh() {
      if (denied || document.hidden) return;
      const today = localDay.format(new Date());
      if (day !== today) {
        day = today;
        reset();
      }
      if (clearedDay === day || request) return;
      if (Date.now() < freshUntil) {
        scheduleRenewal();
        return;
      }
      if (!freshUntil) setNotice(null);

      const controller = new AbortController();
      request = controller;
      const timeout = window.setTimeout(() => controller.abort(), requestTimeoutMs);
      try {
        const response = await fetch("/api/members/birthdays/today?view=list", {
          cache: "no-store", signal: controller.signal, headers: { "X-Eklesias-Access": accessId },
        });
        controller.signal.throwIfAborted();
        if (response.redirected || response.status === 401 || response.status === 403) {
          denied = true;
          setNotice("denied");
          return;
        }
        if (!response.ok) throw new Error();
        const result: BirthdayNotice = await response.json();
        controller.signal.throwIfAborted();
        if (day !== localDay.format(new Date())) {
          void refresh();
          return;
        }
        freshUntil = Date.now() + freshnessMs;
        setNotice(result);
        scheduleRenewal();
      } catch {
        // A timeout still owns the request. Dismissal, access changes and
        // unmounting detach it, so a late failure cannot overwrite their state.
        if (request === controller) {
          freshUntil = 0;
          setNotice("error");
        }
      } finally {
        window.clearTimeout(timeout);
        if (request === controller) request = undefined;
      }
    }

    function syncDismissal(value: string | null) {
      if (denied) return;
      clearedDay = value;
      if (value === localDay.format(new Date())) {
        reset();
        setNotice("cleared");
      } else {
        void refresh();
      }
    }
    dismiss.current = () => {
      if (day !== localDay.format(new Date())) {
        void refresh();
        return;
      }
      syncDismissal(day);
      try { localStorage.setItem(storageKey, day); } catch { /* Keep the choice in memory. */ }
    };
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) syncDismissal(event.newValue);
    }
    function onToggle() {
      if (details?.open) void refresh();
      else window.clearTimeout(renewal);
    }
    function onVisible() {
      if (!document.hidden) void refresh();
      else window.clearTimeout(renewal);
    }

    retry.current = refresh;
    try { clearedDay = localStorage.getItem(storageKey); } catch { /* Storage may be disabled. */ }
    syncDismissal(clearedDay);
    details?.addEventListener("toggle", onToggle);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      if (!document.hidden && day !== localDay.format(new Date())) void refresh();
    }, 30_000);
    return () => {
      request?.abort();
      request = undefined;
      dismiss.current = null;
      retry.current = null;
      window.clearTimeout(renewal);
      window.clearInterval(timer);
      details?.removeEventListener("toggle", onToggle);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
      if (details) details.open = false;
    };
  }, [accessId]);

  if (notice === "denied") return null;
  const data = notice && typeof notice === "object" ? notice : null;
  const hasBirthdays = Boolean(data && data.count > 0);
  const items = data?.items;
  const bellLabel = data && hasBirthdays
    ? `Notificações: ${data.count === 1 ? "1 aniversariante" : data.count + " aniversariantes"} hoje`
    : "Notificações";

  const message = notice === "cleared" ? "Notificações de hoje limpas."
    : notice === "error" ? "Não foi possível consultar os aniversariantes agora."
    : "Nenhum aniversariante hoje.";

  return (
    <S.UserMenu ref={menu} name="header-menu">
      <S.BellTrigger aria-label={bellLabel}>
        <Bell size={18} strokeWidth={1.7} aria-hidden />
        {hasBirthdays && <S.NotificationDot />}
      </S.BellTrigger>
      <S.NotificationPanel aria-label="Aniversariantes">
        <div className="notice-heading">
          <h2>Aniversariantes</h2>
          <button type="button" onClick={() => dismiss.current?.()} disabled={!hasBirthdays}
            aria-label="Limpar notificações de hoje" title="Limpar notificações de hoje">
            <ListX size={19} aria-hidden />
          </button>
        </div>
        <div className="notice-body">
          {notice === null ? <NoticeSkeleton /> : items?.length ? <>
            <ul>{items.map(person => <li key={person.id}>
              <span className="notice-cake"><Cake size={19} aria-hidden /></span>
              <div className="notice-person">
                <strong>{person.name}</strong>
                {person.congregation && <small>{person.congregation}</small>}
              </div>
              {person.whatsapp && <a className="notice-whatsapp" href={person.whatsapp} target="_blank" rel="noopener noreferrer"
                title={`Abrir WhatsApp de ${person.name}`} aria-label={`Abrir WhatsApp de ${person.name}`}>
                <MessageCircle size={23} strokeWidth={1.8} aria-hidden />
                <Phone size={11} fill="currentColor" strokeWidth={1} aria-hidden />
              </a>}
            </li>)}</ul>
            {data && data.count > items.length && <p>Exibindo {items.length} de {data.count} aniversariantes.</p>}
          </> : <p role="status">{message}</p>}
          {notice === "error" && <button type="button" className="notice-retry" onClick={() => retry.current?.()}>
            <RotateCw size={15} aria-hidden /> Tentar novamente
          </button>}
        </div>
        <Link className="notice-footer" prefetch={false} href="/membros/aniversariantes" onNavigate={() => {
          if (menu.current) menu.current.open = false;
          // The URL may already be today's list while a debounced search is pending.
          window.dispatchEvent(new Event(birthdayListResetEvent));
        }}>
          Ver Lista de Aniversariantes
        </Link>
      </S.NotificationPanel>
    </S.UserMenu>
  );
}
