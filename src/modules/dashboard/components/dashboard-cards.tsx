import type { ReactNode } from "react";
import { Church, Network, UsersRound, type LucideIcon } from "lucide-react";
import type { DashboardSummary } from "../services/dashboard.service";

function Metric({ label, count, icon: Icon, color, bars, children }: {
  label: string; count: number; icon: LucideIcon; color?: string; bars?: number[]; children?: ReactNode;
}) {
  const variant = children ? "church-dashboard-members" : "church-dashboard-organization";
  return <article className={`church-dashboard-metric church-dashboard-unit ${variant}`} aria-label={label}>
    <div><h2>{label}</h2><strong className="church-dashboard-metric-value">{count.toLocaleString("pt-BR")}</strong></div>
    <span className={`church-dashboard-icon ${color ?? ""}`}><Icon size={34} strokeWidth={1.65} aria-hidden /></span>
    {children}
    {bars && <div className="church-dashboard-mini-bars" aria-hidden="true">
      {bars.map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}
    </div>}
  </article>;
}

export function DashboardCards({ summary }: { summary: DashboardSummary }) {
  const unknown = summary.total - summary.male - summary.female;
  return <>
    <Metric label="Total de membros" count={summary.total} icon={UsersRound}>
      <dl className="church-dashboard-member-composition" aria-label="Membros por sexo">
        <div><dt>Masculino</dt><dd>{summary.male.toLocaleString("pt-BR")}</dd></div>
        <div><dt>Feminino</dt><dd>{summary.female.toLocaleString("pt-BR")}</dd></div>
        {unknown > 0 && <div className="church-dashboard-unreported"><dt>Não informado</dt><dd>{unknown.toLocaleString("pt-BR")}</dd></div>}
      </dl>
    </Metric>
    {summary.regions && <Metric label="Regionais" count={summary.regions.length} icon={Network} color="church-dashboard-green"
      bars={[84, 100, 42, 51, 26, 92, 100]} />}
    {summary.congregations && <Metric label="Congregações" count={summary.congregations.length} icon={Church} color="church-dashboard-gold"
      bars={[100, 53, 80, 42, 32, 53, 69]} />}
  </>;
}
