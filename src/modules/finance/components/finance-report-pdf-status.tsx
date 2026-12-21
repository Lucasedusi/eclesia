import { ExternalLink, FileDown } from "lucide-react";
import type { useFinanceReportPdf } from "../hooks/use-finance-report-pdf";

export function FinanceReportPdfStatus({
  busy,
  error,
  pdf,
}: Pick<ReturnType<typeof useFinanceReportPdf>, "busy" | "error" | "pdf">) {
  if (error)
    return <div role="alert" className="notice finance-report-error no-print">{error}</div>;
  if (busy)
    return (
      <section className="notice no-print" aria-label="Gerando relatório" aria-busy="true">
        <p role="status">Preparando o PDF…</p>
      </section>
    );
  if (!pdf) return null;
  return (
    <section className="card stack finance-report-ready no-print" aria-label="Relatório gerado">
      <div className="row spread">
        <div role="status">
          <h2>Seu relatório está pronto</h2>
          <p className="muted">
            {pdf.opened
              ? "O PDF foi aberto em uma nova aba. Use o visualizador para imprimir ou salvar."
              : "Use Abrir PDF para visualizar o relatório em uma nova aba."}
          </p>
        </div>
        <div className="row finance-report-ready-actions">
          <a
            className="finance-report-link"
            href={pdf.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={17} aria-hidden="true" />
            Abrir PDF
          </a>
          <a className="finance-report-link" href={pdf.url} download={pdf.name}>
            <FileDown size={17} aria-hidden="true" />
            Baixar PDF
          </a>
        </div>
      </div>
    </section>
  );
}
