import type { Metadata } from "next";
import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { AUDIT_PAGE_SIZE, getAuditLogs, type AuditItem, type AuditSearchParams } from "@/modules/audit/services/audit.service";
import { Empty, MobileCard, MobileList, MobileMeta, Pagination, Panel, Table, TableWrap } from "@/modules/members/components/members.styles";

export const metadata: Metadata = { title: "Auditoria" };

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});
const severityStyles = {
  INFO: { Icon: ShieldCheck, label: "Informação", color: "bg-indigo-50 text-[#415BA5]" },
  WARNING: { Icon: Activity, label: "Atenção", color: "bg-amber-50 text-amber-700" },
  CRITICAL: { Icon: AlertTriangle, label: "Crítico", color: "bg-red-50 text-red-600" },
};

function Actor({ log }: { log: AuditItem }) {
  const { Icon, label, color } = severityStyles[log.severity] ?? severityStyles.INFO;
  return <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
    <span className={`grid size-9 shrink-0 place-items-center rounded-[6px] ${color}`} title={label}>
      <Icon size={17} aria-hidden /><span className="sr-only">{label}</span>
    </span>
    <span className="[overflow-wrap:anywhere]">{log.actor}</span>
  </div>;
}

function Timestamp({ value }: { value: string }) {
  return <time className="whitespace-nowrap" dateTime={value}>{dateFormatter.format(new Date(value))}</time>;
}

function PageLink({ cursor, direction }: { cursor: string | null; direction: "antes" | "depois" }) {
  const content = direction === "depois" ? <><ArrowLeft aria-hidden /> Anterior</> : <>Próxima <ArrowRight aria-hidden /></>;
  if (!cursor) return <Button variant="secondary" size="sm" disabled>{content}</Button>;
  return <Link className="app-button-secondary" href={{ pathname: "/auditoria", query: { [direction]: cursor }, hash: "registros" }}
    prefetch={false}>{content}</Link>;
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<AuditSearchParams> }) {
  const page = await getAuditLogs(await searchParams);
  return <>
    {page && <AdministrativeReady screen="audit" />}
    <PageHeader title="Auditoria" subtitle="Acompanhe ações administrativas e alterações sensíveis realizadas na igreja." badge={`${AUDIT_PAGE_SIZE} registros por página`} />
    <Panel id="registros" className="scroll-mt-24" tabIndex={-1}>
      {!page ? <Empty role="alert">Não foi possível carregar os registros de auditoria.</Empty> :
        page.items.length === 0 ? <Empty>
          {page.hasCursor ? <div>Não há registros nesta página.<Link href="/auditoria" className="underline">Ver registros mais recentes</Link></div>
            : "Nenhuma ação de auditoria registrada."}
        </Empty> : <>
        <TableWrap>
          <Table aria-label="Registros de auditoria" $lastColumnAlign="left" className="[overflow-wrap:anywhere]">
            <thead><tr>
              <th scope="col">Responsável</th><th scope="col">Módulo e ação</th><th scope="col">Entidade</th>
              <th scope="col" className="w-[32%]">Descrição</th><th scope="col">Data</th>
            </tr></thead>
            <tbody>{page.items.map((log) => <tr key={log.id}>
              <td><Actor log={log} /></td>
              <td><strong>{log.module}</strong><br />{log.action}</td>
              <td>{log.entity}</td><td>{log.description}</td><td><Timestamp value={log.createdAt} /></td>
            </tr>)}</tbody>
          </Table>
        </TableWrap>
        <MobileList>{page.items.map((log) => <MobileCard key={log.id} className="min-w-0 [overflow-wrap:anywhere]">
          <Actor log={log} />
          <MobileMeta>
            <div><span>Módulo e ação</span><strong>{log.module} · {log.action}</strong></div>
            <div><span>Entidade</span><strong>{log.entity}</strong></div>
            <div className="col-span-2"><span>Descrição</span><strong>{log.description}</strong></div>
            <div className="col-span-2"><span>Data</span><strong><Timestamp value={log.createdAt} /></strong></div>
          </MobileMeta>
        </MobileCard>)}</MobileList>
        {(page.previous || page.next) && <Pagination className="flex-wrap">
          <span>{page.items.length} {page.items.length === 1 ? "registro" : "registros"} nesta página</span>
          <nav aria-label="Páginas de auditoria" className="flex flex-wrap gap-2">
            <PageLink cursor={page.previous} direction="depois" />
            <PageLink cursor={page.next} direction="antes" />
          </nav>
        </Pagination>}
      </>}
    </Panel>
  </>;
}
