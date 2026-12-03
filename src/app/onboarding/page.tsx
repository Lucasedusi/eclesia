import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedDestination, requireAuthenticatedUser } from "@/modules/auth/services/access-context.service";
import { OnboardingWizard } from "@/modules/onboarding/components/onboarding-wizard";

async function OnboardingContent() {
  const destination = await getAuthenticatedDestination();
  if (destination !== "/onboarding") redirect(destination);

  const user = await requireAuthenticatedUser();
  const administratorName =
    String(user.user_metadata.full_name ?? "").trim() ||
    user.email?.split("@")[0] ||
    "Responsável inicial";

  return <OnboardingWizard administratorName={administratorName} />;
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<main aria-busy="true">Preparando configuração inicial...</main>}>
      <OnboardingContent />
    </Suspense>
  );
}
