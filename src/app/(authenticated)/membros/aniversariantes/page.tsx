import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { BirthdayControls } from "@/modules/members/components/birthday-controls";
import { BirthdayList } from "@/modules/members/components/birthday-list";
import { MemberListTabs } from "@/modules/members/components/member-list-tabs";
import { Panel } from "@/modules/members/components/members.styles";
import { BIRTHDAY_PAGE_SIZE } from "@/modules/members/constants/member-birthdays";
import { birthdayCongregations, listBirthdays } from "@/modules/members/services/member-birthdays.service";
import { getMemberCapabilities } from "@/modules/members/services/member.service";
import { birthdayHref } from "@/modules/members/utils/birthday-filters";
import { birthdayCalendar, birthdayPageSchema } from "@/modules/members/validations/member-birthdays";
import { MemberBirthdayPanelSkeleton } from "@/components/ui/administrative-skeleton";

export const metadata: Metadata = { title: "Membros" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function BirthdaysContent({ searchParams }: Props) {
  const context = await requireAccessContext(PERMISSIONS.membersViewBasic);
  const parsed = birthdayPageSchema.safeParse(await searchParams);
  if (!parsed.success) return <Panel className="p-6">
    <p>Algum filtro é inválido.</p><Link className="text-[#415ba5] underline" href="/membros/aniversariantes">Voltar aos aniversariantes de hoje</Link>
  </Panel>;
  const { page, ...filters } = parsed.data;
  const caps = getMemberCapabilities(context);
  const calendar = birthdayCalendar(filters);
  const congregations = hasPermission(context.permissions, PERMISSIONS.organizationView)
    ? birthdayCongregations(context).catch(() => null)
    : null;
  const result = await listBirthdays(context, filters, calendar.ranges, page);
  if (result.outOfRange) redirect(birthdayHref(filters));
  return <Panel>
    <BirthdayControls key={context.access.id} filters={filters} month={calendar.month} label={calendar.label} page={page} pages={Math.ceil(result.total / BIRTHDAY_PAGE_SIZE)}
      columns={3 + Number(caps.viewRoles) + Number(caps.viewFull)} total={result.total} canExport={caps.exportSheet} congregations={congregations}>
      <BirthdayList filters={filters} items={result.items} viewContact={caps.viewFull} viewRoles={caps.viewRoles} />
    </BirthdayControls>
  </Panel>;
}

export default function MemberBirthdaysPage(props: Props) {
  return <>
    <PageHeader title="Membros" subtitle="Consulte os aniversários de membros e crianças ativos." badge="Administração" />
    <MemberListTabs active="birthdays" />
    <Suspense fallback={<MemberBirthdayPanelSkeleton />}><BirthdaysContent {...props} /></Suspense>
  </>;
}
