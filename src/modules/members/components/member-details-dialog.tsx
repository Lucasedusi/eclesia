"use client";

import { Activity, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Ellipsis, FileText, IdCard, Pencil, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { MemberDataSkeleton } from "./member-data-skeleton";
import { MemberDetailIdentity } from "./member-detail-identity";
import { getMemberDetailsAction } from "../actions/member.actions";
import type { MemberCapabilities, MemberFilters, MemberListItem } from "../types/member.types";
import { MemberPanel, FooterActions } from "./member-details-dialog.styles";

function loadMemberDetails(memberId: string) {
  return Promise.all([getMemberDetailsAction(memberId), import("./member-details-modal")])
    .then(([result, module]) => result.success
      ? { success: true as const, details: result.data, views: module }
      : { success: false as const, message: result.message })
    .catch(() => ({ success: false as const, message: "Não foi possível carregar a ficha. Tente novamente." }));
}

const mobileQuery = "(max-width: 850px)";
function subscribeViewport(notify: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
const isMobile = () => window.matchMedia(mobileQuery).matches;
const serverViewport = () => false;

export function MemberDetailsModal({ member, filters, capabilities, onClose, onChanged, onEdit }: {
  onEdit: (memberId: string) => void;
  member: Pick<MemberListItem, "id" | "fullName" | "memberCode" | "congregationName" | "memberStatus" | "regionName">;
  filters?: Promise<MemberFilters | null>;
  capabilities: MemberCapabilities; onClose: () => void; onChanged: () => void;
}) {
  const mobile = useSyncExternalStore(subscribeViewport, isMobile, serverViewport);
  const memberId = member.id;
  const [result, setResult] = useState<Awaited<ReturnType<typeof loadMemberDetails>> | null>(null);
  const [menuHost, setMenuHost] = useState<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [credential, setCredential] = useState(false);

  useEffect(() => {
    let active = true;
    let task: number | undefined;
    // Give the shell a paint before the server action and detail bundle compete for the main thread.
    const frame = requestAnimationFrame(() => {
      task = window.setTimeout(() => {
        void loadMemberDetails(memberId).then(value => { if (active) setResult(value); });
      }, 0);
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.clearTimeout(task);
    };
  }, [memberId]);

  const exportSheet = !mobile && result?.success && capabilities.exportSheet && !result.details.archived;
  const hasSections = capabilities.viewHistory || capabilities.viewEvents || capabilities.viewFinance;
  const issueCredential = !mobile && result?.success && capabilities.issueCredential;
  const edit = capabilities.update && (result?.success || (mobile && !result));
  const footer = (exportSheet || issueCredential || edit) && (
    <FooterActions>
      {exportSheet && <Button variant="secondary" onClick={() => setSheet(true)}><FileText size={16} /> Baixar ficha em PDF</Button>}
      {issueCredential && <Button variant="secondary" onClick={() => setCredential(true)}><IdCard size={16} /> Gerar credencial</Button>}
      {edit && <Link href={`/membros/${memberId}/editar`} onNavigate={() => onEdit(memberId)} className="app-button-primary"><Pencil size={16} /> Editar cadastro</Link>}
    </FooterActions>
  );

  return <>
    <Activity mode={sheet || credential ? "hidden" : "visible"}>
      <MemberPanel title="Ficha do membro" description={mobile ? undefined : "Consulta cadastral, eclesiástica, de eventos, financeira e documental."}
        icon={mobile ? undefined : <UserRound />}
        headerActions={mobile && <div className="member-section-menu" ref={setMenuHost}>
          {hasSections && !result?.success && <button type="button" disabled aria-label="Seções da ficha"><Ellipsis size={20} /></button>}
        </div>}
        size="xl" onClose={onClose} busy={busy} footer={footer}>
        {(mobile || !result || result.success) && <MemberDetailIdentity member={result?.success ? result.details : member} />}
        {!result && (mobile
          ? <MemberDataSkeleton />
          : <PageSkeleton variant="details" label="Carregando ficha do membro" />)}
        {result && (result.success
          ? <result.views.MemberDetailsContent mobile={mobile} menuHost={menuHost} initial={result.details} memberId={memberId} capabilities={capabilities} filters={filters}
              busy={busy} setBusy={setBusy} onClose={onClose} onChanged={onChanged} />
          : <p role="alert">{result.message}</p>)}
      </MemberPanel>
    </Activity>
    {sheet && result?.success && <result.views.MemberSheetModal memberId={memberId} memberName={result.details.fullName}
      canHistory={capabilities.viewHistory} canEvents={capabilities.viewEvents} onClose={() => setSheet(false)} />}
    {credential && result?.success && <result.views.MemberCredentialModal memberId={memberId} onClose={() => setCredential(false)} />}
  </>;
}
