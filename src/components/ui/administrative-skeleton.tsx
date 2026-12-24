import type { CSSProperties } from "react";
import { ResultsSkeleton } from "./results-skeleton";
import { memberFormSteps } from "@/modules/members/constants/member-form-options";
import styles from "./administrative-skeleton.module.css";

const labels = {
  dashboard: "Carregando painel",
  organization: "Carregando estrutura eclesiástica",
  members: "Carregando membros",
  newMember: "Preparando cadastro de membro",
  memberBirthdays: "Carregando aniversariantes",
  events: "Carregando eventos",
  documents: "Carregando documentos administrativos",
  assets: "Carregando patrimônio",
  users: "Carregando usuários",
  audit: "Carregando auditoria",
  settings: "Carregando configurações",
};
export type AdministrativeScreen = keyof typeof labels;
const statCounts = { members: 4, documents: 5, organization: 3, assets: 3, users: 3, events: 4 };

function Mark({ shape = "line" }: { shape?: "title" | "line" | "short" | "icon" | "control" | "number" }) {
  return <span className={`app-skeleton-block ${styles[shape]}`} aria-hidden="true" />;
}

function Heading({ actions = 0 }: { actions?: number }) {
  return <div className={styles.heading}>
    <div><Mark shape="title" /><Mark /></div>
    {actions > 0 && <div className={styles.actions}>{Array.from({ length: actions }, (_, i) => <Mark key={i} shape="control" />)}</div>}
  </div>;
}

export function AdministrativeStatsSkeleton({ screen }: { screen: keyof typeof statCounts }) {
  return <div className={styles.stats} data-stats={screen} style={{ "--count": statCounts[screen] } as CSSProperties}
    aria-busy="true" aria-label="Carregando indicadores">
    {Array.from({ length: statCounts[screen] }, (_, i) => <div className={styles.stat} key={i}>
      <Mark shape="icon" /><div><Mark shape="number" /><Mark /></div>
    </div>)}
  </div>;
}

function Tabs({ count }: { count: number }) {
  return <div className={styles.tabs}>{Array.from({ length: count }, (_, i) => <Mark key={i} shape="control" />)}</div>;
}

function Filters({ count }: { count: number }) {
  return <div className={styles.filters}>{Array.from({ length: count }, (_, i) => <Mark key={i} shape="control" />)}</div>;
}

function Fields({ count }: { count: number }) {
  return <div className={styles.fields}>{Array.from({ length: count }, (_, i) => <div key={i}><Mark shape="short" /><Mark shape="control" /></div>)}</div>;
}

function Rows({ columns, rows = 5, header = true }: { columns: number; rows?: number; header?: boolean }) {
  return <div className={styles.records}>
    {header && <div className={styles.tableHeading} style={{ "--count": columns } as CSSProperties}>
      {Array.from({ length: columns }, (_, i) => <Mark key={i} shape="short" />)}
    </div>}
    <ResultsSkeleton label="Carregando registros" columns={columns} rows={rows} />
  </div>;
}

function Organization() {
  return <><Tabs count={3} /><AdministrativeStatsSkeleton screen="organization" />
    <div className={styles.panel}><Heading actions={2} /><Filters count={3} /><Rows columns={5} /></div>
  </>;
}

export function MemberResultsSkeleton({ rows = 5, canEdit = true }: { rows?: number; canEdit?: boolean }) {
  return <div className={styles.memberResults} data-member-results role="status" aria-label="Carregando membros" aria-busy="true">
    <header className={styles.memberColumns} aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => <Mark shape="short" key={i} />)}
    </header>
    {Array.from({ length: rows }, (_, i) => <div className={styles.memberRow} key={i} aria-hidden="true">
      <div className={styles.memberIdentity}><Mark shape="icon" /><div><Mark /><Mark shape="short" /></div></div>
      <div className={styles.memberCongregation}><Mark /><Mark shape="short" /></div>
      <Mark shape="short" />
      <Mark />
      <span className={`app-skeleton-block ${styles.memberStatus}`} />
      <div className={styles.memberRowActions}><Mark shape="icon" />{canEdit && <Mark shape="icon" />}<Mark shape="icon" /></div>
    </div>)}
    <footer className={styles.memberPagination} aria-hidden="true">
      <Mark /><div><Mark shape="control" /><Mark shape="control" /><Mark shape="control" /></div>
    </footer>
  </div>;
}

function Members() {
  return <>
    <div className={styles.memberHeading}>
      <div><Mark shape="title" /><Mark shape="short" /></div><Mark />
    </div>
    <Tabs count={2} />
    <AdministrativeStatsSkeleton screen="members" />
    <div className={`${styles.panel} ${styles.memberPanel}`}>
      <Heading actions={3} />
      <Filters count={6} />
      <MemberResultsSkeleton />
    </div>
  </>;
}

function NewMemberFormSkeleton() {
  return <div className={styles.memberForm}>
    <div className={`${styles.panel} ${styles.steps}`}>
      <div className={styles.heading}><div><Mark shape="short" /><Mark /></div><Mark shape="icon" /></div>
      <div className={`app-skeleton-block ${styles.progressTrack}`} />
      {memberFormSteps.map(step => <div className={styles.step} key={step.id}>
        <Mark shape="icon" /><div><Mark /><Mark shape="short" /></div>
      </div>)}
    </div>
    <div className={`${styles.panel} ${styles.personalForm}`}>
      <Heading /><Fields count={9} />
      <div className={styles.memberFooter}><Mark /><Mark shape="control" /></div>
    </div>
  </div>;
}

export function MemberBirthdayResultsSkeleton({ columns = 5 }: { columns?: number }) {
  return <div role="status" aria-label="Carregando aniversariantes" aria-busy="true"
    className={styles.birthdayResults} style={{ "--count": columns } as CSSProperties}>
    <div className={styles.tableHeading}>{Array.from({ length: columns }, (_, i) => <Mark shape="short" key={i} />)}</div>
    {Array.from({ length: 4 }, (_, i) => <div className={styles.birthdayRow} key={i}>
      <div className={styles.memberIdentity}><Mark shape="icon" /><div><Mark /><Mark shape="short" /></div></div>
      {Array.from({ length: columns - 1 }, (_, column) => <div key={column}><Mark shape="short" /><Mark /></div>)}
      <div className={styles.mobileRegion}><Mark shape="short" /><Mark /></div>
    </div>)}
    <div className={styles.memberFooter}><Mark shape="short" /><div className={styles.actions}><Mark shape="control" /><Mark shape="control" /></div></div>
  </div>;
}

export function MemberBirthdayPanelSkeleton() {
  return <div className={`${styles.panel} ${styles.birthdayPanel}`} aria-busy="true">
    <div className={styles.birthdayHeader}><Heading /><div className={styles.periodActions}><Tabs count={3} /><Mark shape="control" /></div></div>
    <div className={styles.birthdayFilters}><Mark shape="control" /><Mark shape="control" /><Mark shape="control" /><Mark shape="control" /></div>
    <MemberBirthdayResultsSkeleton />
  </div>;
}

function Documents() {
  return <><AdministrativeStatsSkeleton screen="documents" /><div className={styles.documents}>
    {["categories", "folders"].map(rail => <div className={styles.rail} key={rail}><Mark shape="short" />
      {Array.from({ length: 3 }, (_, i) => <div className={styles.railItem} key={i}><Mark shape="icon" /><Mark /></div>)}
    </div>)}
    <div className={styles.panel}><Mark shape="short" /><Filters count={4} /><Mark /><Rows columns={4} /></div>
  </div></>;
}

function Users() {
  return <><AdministrativeStatsSkeleton screen="users" /><div className={styles.users}>
    <div className={styles.panel}><Heading /><Filters count={3} /><Rows columns={4} header={false} /></div>
    <div className={styles.stack}><div className={styles.panel}><Heading /><Fields count={4} /><Mark shape="control" /></div>
      <div className={styles.panel}><Heading /><Rows columns={2} rows={2} header={false} /></div>
    </div>
  </div></>;
}

function Settings() {
  return <><div className={styles.panel}><Heading /><Fields count={9} />
    <div className={styles.divider}><Mark shape="title" /></div><Fields count={2} /><div className={styles.actions}><Mark shape="control" /></div>
  </div><div className={styles.panel}><Heading /><div className={styles.logoUpload}>
    <Mark shape="icon" /><div><Mark shape="short" /><Mark shape="control" /></div>
  </div></div></>;
}

export function DashboardBirthdaysSkeleton() {
  return <div className={`${styles.panel} ${styles.birthdays}`} aria-busy="true" aria-label="Carregando aniversariantes">
    <Heading actions={1} /><div className={styles.birthdayRecords}><Rows columns={4} rows={3} /></div>
  </div>;
}

export function DashboardIndicatorsSkeleton() {
  return <div className={styles.stack} aria-busy="true" aria-label="Carregando indicadores">
    <div className={styles.dashboardHeading}><Heading /></div><div className={styles.dashboard}>
      {["members", "regions", "congregations"].map(card => <div key={card} data-card={card} className={styles.kpi}>
        <Mark shape="short" /><Mark shape="icon" /><Mark shape="number" />
        {card === "members" && <div className={styles.footerMark}><Mark shape="short" /><Mark shape="short" /></div>}
      </div>)}
      <div className={styles.mobileRankingTabs}><Tabs count={3} /></div>
      <div className={styles.ranking}><Heading actions={1} /><div className={styles.rankingBars}>
        {[92, 65, 48, 34, 22].map(size => <div key={size} style={{ "--bar-size": size + "%" } as CSSProperties}>
          <Mark shape="short" /><span className="app-skeleton-block" />
        </div>)}
      </div></div>
      <div className={styles.roles}><Heading /><div className={styles.columns}>
        {[90, 72, 46, 30].map(height => <span className="app-skeleton-block" key={height} style={{ height: height + "%" }} />)}
      </div></div>
    </div>
  </div>;
}

export function AdministrativeSkeleton({ screen }: { screen: AdministrativeScreen }) {
  return <section className={styles.page} data-screen={screen} aria-busy="true" aria-label={labels[screen]}>
    {screen !== "dashboard" && screen !== "members" && <Heading actions={screen === "documents" ? 3 : screen === "events" || screen === "newMember" ? 1 : 0} />}
    {screen === "dashboard" && <><DashboardIndicatorsSkeleton /><DashboardBirthdaysSkeleton /></>}
    {screen === "organization" && <Organization />}
    {screen === "members" && <Members />}
    {screen === "newMember" && <NewMemberFormSkeleton />}
    {screen === "memberBirthdays" && <><Tabs count={2} /><MemberBirthdayPanelSkeleton /></>}
    {screen === "events" && <><AdministrativeStatsSkeleton screen={screen} /><div className={styles.panel}><Filters count={4} /></div><Tabs count={6} /><div className={styles.panel}><Rows columns={6} /></div></>}
    {screen === "documents" && <Documents />}
    {screen === "assets" && <><AdministrativeStatsSkeleton screen={screen} />
      <div className={styles.panel}><Heading actions={1} /><Filters count={3} /><Rows columns={6} /></div>
    </>}
    {screen === "users" && <Users />}
    {screen === "audit" && <div className={styles.panel}><Rows columns={5} rows={9} /></div>}
    {screen === "settings" && <Settings />}
  </section>;
}
