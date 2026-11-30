import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { BIRTHDAY_PAGE_SIZE, readBirthdayBatch } from "@/modules/members/services/member-birthdays.service";
import { whatsappUrl } from "@/modules/members/utils/member-formatters";
import { birthdayCalendar, birthdayFiltersSchema, birthdayMonths } from "@/modules/members/validations/member-birthdays";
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
          <tbody>{result.data.map(row => {
            const mmdd = String(row.birthday_mmdd).padStart(4, "0");
            const month = birthdayMonths[Number(mmdd.slice(0, 2)) - 1];
            const contact = showContact ? whatsappUrl(row.whatsapp) : null;
            return <tr key={row.id}>
              <td><time className="church-dashboard-date" dateTime={`${mmdd.slice(0, 2)}-${mmdd.slice(2)}`}
                aria-label={`${mmdd.slice(2)} de ${month.toLowerCase()}`}>
                <b>{mmdd.slice(2)}</b><span>{month.slice(0, 3)}</span>
              </time></td>
              <td>{row.full_name.toLocaleUpperCase("pt-BR")}
                {period === "month" && Number(mmdd) === today && <span className="church-dashboard-today">Hoje</span>}
              </td>{showCongregation && <td>{row.congregations?.name ?? "—"}</td>}
              {showContact && <td className="church-dashboard-contact">{contact && row.whatsapp
                ? <a className="church-dashboard-whatsapp" href={contact} target="_blank" rel="noopener noreferrer"
                    aria-label={`Abrir WhatsApp de ${row.full_name}`}>
                    <MessageCircle aria-hidden size={18} /><span>{formatBrazilPhone(row.whatsapp)}</span>
                  </a>
                : "—"}</td>}
            </tr>;
          })}</tbody>
        </table>
        {pages > 1 && <nav className="church-dashboard-pagination" aria-label="Páginas de aniversariantes">
          <span>Página {page} de {pages}</span>
          {page > 1 && <Link href={pageHref(period, page - 1)} scroll={false}>Anterior</Link>}
          {page < pages && <Link href={pageHref(period, page + 1)} scroll={false}>Próxima</Link>}
        </nav>}
      </>}
  </BirthdayPeriod>;
}
