import Link from "next/link";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { BIRTHDAY_PAGE_SIZE, readBirthdayBatch } from "@/modules/members/services/member-birthdays.service";
import { whatsappUrl } from "@/modules/members/utils/member-formatters";
import { birthdayMonths } from "@/modules/members/utils/birthday-filters";
import { birthdayCalendar, birthdayFiltersSchema } from "@/modules/members/validations/member-birthdays";
import { formatPersonName, getInitials } from "@/utils/person-name";
import { formatBrazilPhone } from "@/utils/input-masks";
import { dashboardPeriod, type DashboardPeriod } from "../dashboard";
import { BirthdayPeriod } from "./birthday-period";

export type DashboardParams = Promise<Record<string, string | string[] | undefined>>;
const pageNumber = z.coerce.number().int().min(1).max(1_000_000).catch(1);

function pageHref(period: DashboardPeriod, page: number) {
  const search = new URLSearchParams();
  if (period !== "today") search.set("period", period);
  if (page > 1) search.set("page", String(page));
  return search.size ? `/?${search}` : "/";
}

export async function DashboardBirthdays({ context, searchParams }: {
  context: AuthContext; searchParams: DashboardParams;
}) {
  const query = await searchParams;
  const showCongregation = context.access.scope === "CHURCH" && hasPermission(context.permissions, PERMISSIONS.organizationView);
  const showContact = hasPermission(context.permissions, PERMISSIONS.membersViewFull);
  const period = dashboardPeriod(query.period);
  const page = pageNumber.parse(query.page);
  const filters = birthdayFiltersSchema.parse({ period });
  const { ranges, label, today } = birthdayCalendar(filters);
  const start = (page - 1) * BIRTHDAY_PAGE_SIZE;
  const result = await createClient()
    .then(client => readBirthdayBatch(client, context, filters, ranges, start, start + BIRTHDAY_PAGE_SIZE - 1, "dashboard"))
    .catch(() => null);
  const pages = Math.ceil((result?.count ?? 0) / BIRTHDAY_PAGE_SIZE);
  const missingPage = result && page > 1 && (result.error?.code === "PGRST103" || (!result.error && !result.data?.length));

  const birthdays = (result?.data ?? []).map(row => {
    const mmdd = String(row.birthday_mmdd).padStart(4, "0");
    const day = mmdd.slice(2);
    const month = birthdayMonths[Number(mmdd.slice(0, 2)) - 1];
    const contact = showContact ? whatsappUrl(row.whatsapp) : null;
    const whatsapp = contact && row.whatsapp ? (
      <a className="church-dashboard-whatsapp" href={contact} target="_blank" rel="noopener noreferrer"
        aria-label={`Abrir WhatsApp de ${row.full_name}`}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path fillRule="evenodd" d="M12 2a10 10 0 0 0-8.68 14.98L2 22l5.15-1.35A10 10 0 1 0 12 2Zm0 1.8a8.2 8.2 0 1 1-4.26 15.2l-.32-.19-2.92.77.76-2.85-.2-.34A8.2 8.2 0 0 1 12 3.8Z" />
          <path d="M8.35 7.1c-.4 0-1.28.5-1.28 1.96 0 2.3 3.49 6.77 7.53 7.56 1.06.21 2.57-.56 2.75-1.62.04-.24.12-.8-.12-.92l-2.25-1.07c-.23-.1-.39-.06-.54.16l-.91 1.1c-.13.16-.28.18-.5.08a7.28 7.28 0 0 1-3.49-3.06c-.13-.23-.06-.35.1-.52l.67-.85c.14-.2.16-.35.07-.58l-.91-2.12c-.1-.2-.22-.29-.43-.29Z" />
        </svg>
        <span>{formatBrazilPhone(row.whatsapp)}</span>
      </a>
    ) : null;
    return { id: row.id, name: row.full_name, day, month, dateTime: `${mmdd.slice(0, 2)}-${day}`,
      congregation: showCongregation ? row.congregations?.name : null, isToday: period === "month" && Number(mmdd) === today, whatsapp };
  });

  return <BirthdayPeriod period={period} label={label} columns={2 + Number(showContact) + Number(showCongregation)}>
    {missingPage ? <p className="church-dashboard-empty"><Link href={pageHref(period, 1)} scroll={false}>Voltar à primeira página</Link></p>
      : !result || result.error || !result.data || result.count === null ? <p role="alert" className="church-dashboard-empty">Não foi possível carregar os aniversariantes.</p>
      : result.data.length === 0 ? <p className="church-dashboard-empty">{period === "today" ? "Nenhum aniversariante hoje." : "Nenhum aniversariante neste período."}</p>
      : <>
        <table className="church-dashboard-table" aria-label="Aniversariantes do período">
          <thead><tr>
            <th scope="col" aria-label="Aniversário" /><th scope="col">Nome</th>
            {showCongregation && <th scope="col">Congregação</th>}
            {showContact && <th scope="col" className="church-dashboard-contact-heading">WhatsApp</th>}
          </tr></thead>
          <tbody>{birthdays.map(person => <tr key={person.id}>
            <td><time className="church-dashboard-date" dateTime={person.dateTime} aria-label={`${person.day} de ${person.month.toLowerCase()}`}>
              <b>{person.day}</b><span>{person.month.slice(0, 3)}</span>
            </time></td>
            <td>{person.name.toLocaleUpperCase("pt-BR")}
              {person.isToday && <span className="church-dashboard-today">Hoje</span>}
            </td>
            {showCongregation && <td>{person.congregation ?? "—"}</td>}
            {showContact && <td className="church-dashboard-contact">{person.whatsapp ?? "—"}</td>}
          </tr>)}</tbody>
        </table>
        <ul className="church-dashboard-birthday-cards" aria-label="Aniversariantes do período">
          {birthdays.map(person => <li key={person.id}>
            <span className="birthday-avatar" aria-hidden="true">{getInitials(person.name)}</span>
            <div className="birthday-identity">
              <strong>{formatPersonName(person.name)}</strong>
              <span><time dateTime={person.dateTime}>{person.isToday && "Hoje · "}{person.day} de {person.month.toLowerCase()}</time>
                {person.congregation && ` · ${person.congregation}`}</span>
            </div>
            {person.whatsapp}
          </li>)}
        </ul>
        {pages > 1 && <nav className="church-dashboard-pagination" aria-label="Páginas de aniversariantes">
          <span>Página {page} de {pages}</span>
          {page > 1 && <Link href={pageHref(period, page - 1)} scroll={false}>Anterior</Link>}
          {page < pages && <Link href={pageHref(period, page + 1)} scroll={false}>Próxima</Link>}
        </nav>}
      </>}
  </BirthdayPeriod>;
}
