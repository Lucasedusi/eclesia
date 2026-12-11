import { Suspense } from "react";
import { PositionsWorkspace } from "@/modules/organization/components/organization-workspace";
import { readPositionPage } from "@/modules/organization/services/position-page.service";

async function PositionsContent() {
  const initial = await readPositionPage({ page: 1, search: "", status: "ALL", sort: "ORDER" });
  return <PositionsWorkspace initial={initial} />;
}

export default function PositionsPage() {
  return (
    <Suspense fallback={<p role="status">Carregando cargos…</p>}>
      <PositionsContent />
    </Suspense>
  );
}
