import { SkeletonLine } from "./member-data-skeleton";
import * as S from "./member-details.styles";

const rows = [0, 1, 2];

export function MemberTabSkeleton({ section }: { section: "history" | "events" | "finance" }) {
  const label = { history: "Carregando histórico eclesiástico", events: "Carregando eventos do membro", finance: "Carregando financeiro" }[section];
  return <div role="status" aria-busy="true" aria-label={label}>
    <S.Section aria-hidden="true">
      {section === "history" && <>
        <S.HistoryHeader><div><h4>Linha do tempo</h4><p><SkeletonLine width={76} /></p></div></S.HistoryHeader>
        <S.Timeline>{rows.map(i => <S.Event key={i}>
          <article>
            <S.TabHeader><h5><SkeletonLine width={126} /></h5><time><SkeletonLine width={64} /></time></S.TabHeader>
            <p><SkeletonLine width="65%" /></p>
          </article>
        </S.Event>)}</S.Timeline>
      </>}
      {section === "events" && <S.MemberCards>{rows.map(i => <li key={i}>
        <strong><SkeletonLine width="62%" /></strong><time><SkeletonLine width={70} /></time>
      </li>)}</S.MemberCards>}
      {section === "finance" && <>
        <S.TabHeader><p><SkeletonLine width={150} /></p></S.TabHeader>
        <S.FinanceSummary>
          <S.FinanceSummaryCard $tone="success"><span className="app-skeleton-block" />
            <div><small>Entradas</small><strong><SkeletonLine width={92} /></strong></div>
          </S.FinanceSummaryCard>
        </S.FinanceSummary>
        <S.IncomeCards>{rows.map(i => <li key={i}>
          <strong><SkeletonLine width="65%" /></strong><strong className="amount"><SkeletonLine width={64} /></strong>
          <span><SkeletonLine width={82} /></span><time><SkeletonLine width={55} /></time>
        </li>)}</S.IncomeCards>
      </>}
    </S.Section>
  </div>;
}
