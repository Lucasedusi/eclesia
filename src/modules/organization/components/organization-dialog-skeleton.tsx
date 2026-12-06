"use client";

import type { ReactNode } from "react";
import { CongregationFormSteps } from "./congregation-form-steps";
import type { OrganizationDialogKind } from "./organization-dialog-frame";
import * as D from "./organization-details.styles";
import * as F from "./organization.styles";

function Mark({ width = "100%", height = 12 }: { width?: string; height?: number }) {
  return <span className="app-skeleton-block" aria-hidden="true" style={{ display: "block", width, height }} />;
}

function Summary({ count }: { count: number }) {
  return <D.SummaryGrid>{Array.from({ length: count }, (_, index) => (
    <D.SummaryCard key={index} $tone="neutral">
      <span><Mark width="22px" height={22} /></span>
      <div><Mark width="54px" height={17} /><Mark width="90px" height={12} /></div>
    </D.SummaryCard>
  ))}</D.SummaryGrid>;
}

function Section({ title, children, badge = false, search = false }: { title: string; children: ReactNode; badge?: boolean; search?: boolean }) {
  return (
    <D.Section>
      <D.SectionHeader>
        <D.SectionHeading>
          <D.SectionIcon><Mark width="19px" height={19} /></D.SectionIcon>
          <div><h3>{title}</h3><p><Mark width="185px" height={11} /></p></div>
        </D.SectionHeading>
        {badge && <Mark width="58px" height={24} />}
        {search && <D.SearchBox as="div"><Mark height={38} /></D.SearchBox>}
      </D.SectionHeader>
      {children}
    </D.Section>
  );
}

function Information({ labels, columns, wide }: { labels: string[]; columns: number; wide?: string }) {
  return (
    <D.InfoGrid $columns={columns}>
      {labels.map(label => (
        <D.InfoItem key={label} $wide={label === wide}>
          <dt>{label}</dt><dd><Mark width={label === wide ? "65%" : "55%"} height={15} /></dd>
        </D.InfoItem>
      ))}
    </D.InfoGrid>
  );
}

function RegionDetailsSkeleton({ count }: { count?: number }) {
  return (
    <D.Content>
      <Summary count={2} />
      <Section title="Informações da Regional" badge>
        <Information labels={["Nome", "Coordenador", "Telefone do coordenador", "Descrição"]} columns={3} wide="Descrição" />
      </Section>
      <Section title="Congregações pertencentes" search={count !== 0}>
        {count === 0 ? <D.EmptyState><Mark width="35%" /></D.EmptyState> : (
          <D.LinkedList>{Array.from({ length: Math.min(count ?? 3, 5) }, (_, index) => (
            <D.LinkedItem key={index}>
              <Mark width="75%" /><Mark width="65%" /><Mark width="60%" />
              <Mark width="48px" height={20} /><Mark width="32px" height={32} />
            </D.LinkedItem>
          ))}</D.LinkedList>
        )}
      </Section>
    </D.Content>
  );
}

function CongregationDetailsSkeleton() {
  return (
    <D.Content>
      <Summary count={1} />
      <Section title="Identificação" badge><Information labels={["Nome", "Regional"]} columns={2} /></Section>
      <Section title="Liderança e contato"><Information labels={["Dirigente ou Pastor", "Cônjuge", "WhatsApp", "E-mail"]} columns={2} /></Section>
      <Section title="Endereço"><Information labels={["Logradouro e número", "Complemento", "Bairro", "Cidade", "Estado", "CEP"]} columns={3} /></Section>
      <Section title="Observações"><D.Notes><Mark width="70%" /></D.Notes></Section>
    </D.Content>
  );
}

function FormField({ label, wide, multiline }: { label: string; wide?: boolean; multiline?: boolean }) {
  return <F.Field as="div" $span={wide ? 2 : 1}><span>{label}</span><Mark height={multiline ? 120 : 52} /></F.Field>;
}

function FormSkeleton({ regional, headquarters }: { regional: boolean; headquarters?: boolean }) {
  return (
    <F.Form as="div">
      {regional ? <F.FormIntro>O nome deve ser único dentro da igreja e facilitar a identificação da área atendida.</F.FormIntro>
        : <CongregationFormSteps currentStep={0} />}
      {headquarters && <F.FormIntro>Esta é a Congregação Sede. Ela deve permanecer ativa, não pode ser excluída e a Regional é opcional.</F.FormIntro>}
      <F.FieldGrid>
        {regional ? <>
          <FormField label="Nome da Regional *" /><FormField label="Status" />
          <FormField label="Nome do Coordenador" /><FormField label="Telefone do Coordenador" />
          <FormField label="Descrição" wide multiline />
        </> : <>
          <FormField label="Nome da Congregação *" /><FormField label={headquarters ? "Regional (opcional para a Sede)" : "Regional *"} />
          <FormField label="Status" wide />
        </>}
      </F.FieldGrid>
    </F.Form>
  );
}

export function OrganizationDialogSkeleton({ kind, count, headquarters, phase = "data" }: {
  kind: OrganizationDialogKind; count?: number; headquarters?: boolean; phase?: "code" | "data";
}) {
  return (
    <div role="status" aria-label="Carregando conteúdo" aria-busy="true" data-dialog-skeleton={kind} data-loading-phase={phase}>
      <div aria-hidden="true">
        {kind === "regionDetails" ? <RegionDetailsSkeleton count={count} />
          : kind === "congregationDetails" ? <CongregationDetailsSkeleton />
          : <FormSkeleton regional={kind === "regionForm"} headquarters={headquarters} />}
      </div>
    </div>
  );
}
