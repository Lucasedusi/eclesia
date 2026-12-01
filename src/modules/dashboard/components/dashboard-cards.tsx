import type { ReactNode } from "react";
import { House, MapPin, UsersRound, type LucideIcon } from "lucide-react";
import type { DashboardSummary } from "../services/dashboard.service";

function Metric({ label, count, icon: Icon, children }: {
  label: string; count: number; icon: LucideIcon; children?: ReactNode;
}) {
  const variant = children ? "church-dashboard-members" : "church-dashboard-organization";
  return <article className={`church-dashboard-metric church-dashboard-unit ${variant}`} aria-label={label}>
    <div><h2>{label}</h2><strong className="church-dashboard-metric-value">{count.toLocaleString("pt-BR")}</strong></div>
    <span className="church-dashboard-icon"><Icon size={34} strokeWidth={1.4} aria-hidden /></span>
    {children}
  </article>;
}

export function DashboardCards({ summary }: { summary: DashboardSummary }) {
  return <>
    <Metric label="Total de membros" count={summary.total} icon={UsersRound}>
      <dl className="church-dashboard-member-composition" aria-label="Membros por sexo">
        <div><dt>Masculino</dt><dd>{summary.male.toLocaleString("pt-BR")}</dd></div>
        <div><dt>Feminino</dt><dd>{summary.female.toLocaleString("pt-BR")}</dd></div>
      </dl>
    </Metric>
    {summary.regions && <Metric label="Regionais" count={summary.regions.length} icon={MapPin} />}
    {summary.congregations && <Metric label="Congregações" count={summary.congregations.length} icon={House} />}
  </>;
}
