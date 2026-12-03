import { Divider, Field, Grid, Section } from "./member-detail-fields.styles";

export function SkeletonLine({ width }: { width: number | string }) {
  return <span className="app-skeleton-block" aria-hidden="true" style={{
    display: "inline-block", verticalAlign: "middle", maxWidth: "100%", height: "0.8em", width,
  }} />;
}

function FieldGroup({ title, count }: { title: string; count: number }) {
  return <>
    <h4>{title}</h4>
    <Grid>
      {Array.from({ length: count }, (_, index) => <Field key={index}>
        <dt><SkeletonLine width={60} /></dt>
        <dd><SkeletonLine width={96} /></dd>
      </Field>)}
    </Grid>
  </>;
}

export function MemberDataSkeleton() {
  return <div role="status" aria-busy="true" aria-label="Carregando ficha do membro">
    <Section aria-hidden="true">
      <FieldGroup title="Identificação e vínculo" count={14} />
      <Divider />
      <FieldGroup title="Contato, endereço e família" count={6} />
      <Divider />
      <div><SkeletonLine width={115} /></div>
      <Divider />
      <FieldGroup title="Histórico de fé" count={8} />
    </Section>
  </div>;
}
