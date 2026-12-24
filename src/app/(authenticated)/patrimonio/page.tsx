import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { AssetList } from "@/modules/assets/components/asset-list";
import { INITIAL_ASSET_FILTERS } from "@/modules/assets/constants/assets";
import { readAssetPage } from "@/modules/assets/services/asset-page.service";
import LoadingAssets from "./loading";

export const metadata: Metadata = { title: "Patrimônio" };

async function AssetsContent() {
  const initial = await readAssetPage(INITIAL_ASSET_FILTERS);
  return (
    <>
      <PageHeader
        title="Patrimônio"
        badge="Administração · Catedral"
        subtitle="Consulte os bens cadastrados e seus valores."
      />
      <AssetList key={initial.status === "success" ? initial.scope.accessId : initial.status} initial={initial} />
    </>
  );
}

export default function AssetsPage() {
  return <Suspense fallback={<LoadingAssets />}><AssetsContent /></Suspense>;
}
