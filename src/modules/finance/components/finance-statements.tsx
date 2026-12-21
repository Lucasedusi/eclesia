"use client";
import { announceFinanceChange } from "../hooks/use-finance-resume";
import { useFinanceReportPdf } from "../hooks/use-finance-report-pdf";
import { statementReportFilename } from "../utils/finance-report-transport";
import { FinanceReportPdfStatus } from "./finance-report-pdf-status";
import { useFinanceNavigation } from "./finance-shell";
import Link from "next/link";
import { useRef, useState } from "react";

import { Printer, FilePlus2, History } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import type {
  StatementVersionDTO,
  StatementListItem,
} from "../types/finance-statement.types";
import { generateStatementAction } from "../actions/finance-statement.actions";
import { financeLocation } from "../utils/finance-navigation";
import { FinanceStatementDetail } from "./finance-statement-detail";

type StatementSelection = Pick<StatementVersionDTO, "id" | "month" | "revision">;
function useStatementPdf(unit: string, version: StatementSelection | null) {
  return useFinanceReportPdf(
    { type: "STATEMENT", congregationId: unit, versionId: version?.id },
    version ? statementReportFilename(version.month, version.revision) : "",
  );
}

export function FinanceStatements({
  unit,
  month,
  versions,
  current,
  configured,
  canGenerate,
  canConfigure,
}: {
  unit: string;
  month: string;
  versions: StatementListItem[];
  current: StatementVersionDTO | null;
  configured: boolean;
  canGenerate: boolean;
  canConfigure: boolean;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const key = useRef<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [generated, setGenerated] = useState<StatementVersionDTO | null>(null),
    financeNavigation = useFinanceNavigation(),
    statement =
      generated && (!current || generated.revision > current.revision)
        ? generated
        : current;
  const report = useStatementPdf(unit, statement);
  return (
    <div className="stack">
      <div className="row spread no-print finance-secondary-heading">
        <div className="finance-mobile-page-heading">
          <h1>Demonstrativos</h1>
          <p className="muted">
            Confira a distribuição mensal e consulte todas as versões.
          </p>
        </div>
        <div className="row finance-secondary-heading-actions finance-statement-actions">
          {versions.length > 0 && (
            <Button aria-label="Visualizar histórico" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History size={16} aria-hidden="true" />
              <span className="finance-desktop-only">Visualizar histórico</span>
              <span className="finance-mobile-only" aria-hidden="true">Histórico</span>
            </Button>
          )}
          {statement && (
            <Button
              aria-label="Imprimir demonstrativo"
              variant="outline"
              aria-busy={report.busy}
              loading={report.busy}
              disabled={busy || report.isPending}
              onClick={() => void report.generate()}
            >
              <Printer size={16} aria-hidden="true" />
              <span className="finance-desktop-only">Imprimir demonstrativo</span>
              <span className="finance-mobile-only" aria-hidden="true">Imprimir</span>
            </Button>
          )}
          {canGenerate && (
            <Button
              className="finance-statement-generate"
              aria-label={versions.length ? "Gerar nova versão" : "Gerar demonstrativo"}
              aria-busy={busy}
              loading={busy}
              disabled={!configured || report.busy}
              onClick={async () => {
                key.current ??= crypto.randomUUID();
                setBusy(true);
                setError("");
                try {
                  const result = await generateStatementAction({
                    congregationId: unit,
                    month,
                    operationKey: key.current,
                  });
                  if (!result.ok) {
                    setError(result.message);
                    return;
                  }
                  key.current = null;
                  announceFinanceChange();
                  setGenerated(result.data);
                  financeNavigation.refresh();
                } catch {
                  setError(
                    "Não foi possível confirmar a geração. Tente novamente para consultar esta tentativa.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <FilePlus2 size={16} aria-hidden="true" />
              <span className="finance-desktop-only">{versions.length ? "Gerar nova versão" : "Gerar demonstrativo"}</span>
              <span className="finance-mobile-only" aria-hidden="true">Gerar</span>
            </Button>
          )}
        </div>
      </div>
      {error && <div role="alert">{error}</div>}
      <FinanceReportPdfStatus {...report} />
      {!configured && (
        <div className="notice">
          As regras de distribuição ainda não foram configuradas para este mês.
          {canConfigure && (
            <>
              {" "}
              <Link
                className="finance-desktop-only"
                href={financeLocation("/financeiro/configuracoes", unit, month)}
              >
                Abrir configurações
              </Link>
            </>
          )}
        </div>
      )}
      {statement ? (
        <FinanceStatementDetail statement={statement} />
      ) : (
        <div className="card empty">
          {configured
            ? "Nenhuma versão gerada neste período. Gere o demonstrativo para conferir os valores."
            : "Configure as regras para gerar o primeiro demonstrativo."}
        </div>
      )}
      {historyOpen && (
        <Modal
          title="Histórico de demonstrativos"
          className="finance-drawer finance-secondary-drawer"
          onClose={() => setHistoryOpen(false)}
        >
          <div className="table-scroll">
            <table className="finance-mobile-card-table">
              <thead>
                <tr>
                  <th>Versão</th>
                  <th>Geração</th>
                  <th>Responsável</th>
                  <th>Situação</th>
                  <th>Consulta</th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.id}>
                    <td data-label="Versão">{v.revision}</td>
                    <td data-label="Geração">
                      {new Date(v.createdAt).toLocaleString("pt-BR", {
                        timeZone: "America/Sao_Paulo",
                      })}
                    </td>
                    <td data-label="Responsável">{v.createdByName}</td>
                    <td data-label="Situação">
                      {v.superseded
                        ? "Substituída"
                        : v.stale
                          ? "Desatualizada"
                          : "Atual"}
                    </td>
                    <td data-label="Consulta">
                      <Link
                        href={financeLocation(
                          `/financeiro/demonstrativos/${v.id}`,
                          unit,
                          month,
                        )}
                      >
                        Ver demonstrativo
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function FinanceStatementVersionHeading({
  unit,
  version,
}: {
  unit: string;
  version: StatementSelection;
}) {
  const report = useStatementPdf(unit, version);
  return (
    <>
      <div className="row spread no-print finance-secondary-heading">
        <div>
          <h1>Demonstrativo</h1>
          <p className="muted">Consulta da versão preservada.</p>
        </div>
        <Button
          variant="outline"
          aria-busy={report.busy}
          loading={report.busy}
          disabled={report.isPending}
          onClick={() => void report.generate()}
        >
          <Printer size={16} aria-hidden="true" />
          Imprimir esta versão
        </Button>
      </div>
      <FinanceReportPdfStatus {...report} />
    </>
  );
}
