import { Suspense } from "react";
import { EventCheckin } from "@/modules/events/components/event-checkin";
import { getEventCheckin } from "@/modules/events/services/event.service";
import LoadingEvent from "../loading";

type CheckinParams = Promise<{ eventId: string }>;

async function Content({ params }: { params: CheckinParams }) {
  const { eventId } = await params;
  return <EventCheckin data={await getEventCheckin(eventId)} />;
}

export default function CheckinPage({ params }: { params: CheckinParams }) {
  return <Suspense fallback={<LoadingEvent />}><Content params={params} /></Suspense>;
}
