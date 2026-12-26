import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import Link from "next/link";
import { z } from "zod";
import { getDashboardBirthdays } from "../services/dashboard.service";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { BIRTHDAY_PAGE_SIZE } from "@/modules/members/constants/member-birthdays";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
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

function BirthdayWhatsApp({ name, href, label }: { name: string; href: string; label: string }) {
  return <a className="church-dashboard-whatsapp" href={href} target="_blank" rel="noopener noreferrer"
    aria-label={`Abrir WhatsApp de ${name}`}>
    <WhatsAppIcon />
    <span>{label}</span>
  </a>;
}

export async function DashboardBirthdays({ context, searchParams }: {
  context: AuthContext; searchParams: DashboardParams;
}) {
  const query = await searchParams;
  const period = dashboardPeriod(query.period);
  const page = pageNumber.parse(query.page);
  const filters = birthdayFiltersSchema.parse({ period });
  const { ranges, label, today } = birthdayCalendar(filters);
  let result;
  try {
    result = await getDashboardBirthdays(context, ranges, page);
  } catch {
    return <p role="alert" className="church-dashboard-empty">Não foi possível carregar os aniversariantes.</p>;
  }
  if (!result) return null;
  const { showContact, showCongregation } = result;
  const pages = Math.ceil(result.count / BIRTHDAY_PAGE_SIZE);
  const missingPage = page > 1 && !result.data.length;

  const birthdays = result.data.map(row => {
    const mmdd = String(row.birthday_mmdd).padStart(4, "0");
    const day = mmdd.slice(2);
    const month = birthdayMonths[Number(mmdd.slice(0, 2)) - 1];
    const contact = showContact ? whatsappUrl(row.whatsapp) : null;
    return { id: row.id, name: row.full_name, day, month, dateTime: `${mmdd.slice(0, 2)}-${day}`,
      congregation: showCongregation ? row.congregation : null, isToday: period === "month" && Number(mmdd) === today,
      whatsapp: contact && row.whatsapp ? { href: contact, number: formatBrazilPhone(row.whatsapp) } : null };
  });

  return <BirthdayPeriod period={period} label={label} columns={2 + Number(showContact) + Number(showCongregation)}>
    <AdministrativeReady screen="dashboard" part="birthdays" />
    {missingPage ? <p className="church-dashboard-empty"><Link href={pageHref(period, 1)} scroll={false}>Voltar à primeira página</Link></p>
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
            {showContact && <td className="church-dashboard-contact">
              {person.whatsapp
                ? <BirthdayWhatsApp name={person.name} href={person.whatsapp.href} label={person.whatsapp.number} />
                : "—"}
            </td>}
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
            {person.whatsapp && <BirthdayWhatsApp name={person.name} href={person.whatsapp.href} label="WhatsApp" />}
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
