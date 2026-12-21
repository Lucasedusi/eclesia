import type { Metadata } from "next";
import { Suspense } from "react";
import { PositionsLoading, PositionsWorkspace } from "@/modules/organization/components/organization-workspace";
import { readPositionPage } from "@/modules/organization/services/position-page.service";

export const metadata: Metadata = { title: "Cargos" };

async function PositionsContent() {
  const initial = await readPositionPage({ page: 1, search: "", status: "ALL", sort: "ORDER" });
  return <PositionsWorkspace initial={initial} />;
}

export default function PositionsPage() {
  return (
    <Suspense fallback={<PositionsLoading />}>
      <PositionsContent />
    </Suspense>
  );
}
