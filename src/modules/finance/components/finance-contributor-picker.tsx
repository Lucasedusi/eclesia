"use client";
import { FinanceSelect } from "./finance-select";
import { useRef, useState, useId } from "react";
import { Search, UserCheck, QrCode, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ContributorRef } from "../types/finance-command.types";
import type {
  ContributorOption,
  ContributorSearch,
} from "../types/finance-contributor.types";
import { FinanceCongregationPicker } from "./finance-congregation-picker";
import { FinanceCredentialReader } from "./finance-credential-reader";
import { searchFinanceContributorsAction } from "../actions/finance-contributor.actions";
export function FinanceContributorPicker({
  unit,
  value,
  label,
  canLookup,
  allowCredential,
  onChange,
  allowCollective = true,
  direction = "INCOME",
}: {
  unit: string;
  value: ContributorRef | null;
  label: string;
  canLookup: boolean;
  allowCredential: boolean;
  onChange: (
    value: ContributorRef | null,
    label: string,
    classification?: string | null,
  ) => void;
  allowCollective?: boolean;
  direction?: "INCOME" | "EXPENSE";
}) {
  const inputId = useId();
  const [kind, setKind] = useState(
      value?.kind ?? (canLookup ? "MEMBER" : "UNREGISTERED"),
    ),
    [searchKind, setSearchKind] = useState<ContributorSearch["kind"]>("NAME"),
    [query, setQuery] = useState(""),
    [camera, setCamera] = useState(false),
    [results, setResults] = useState<ContributorOption[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    sequence = useRef(0);
  async function search(raw?: string) {
    const request = ++sequence.current;
    setBusy(true);
    setError("");
    try {
      const result = await searchFinanceContributorsAction(unit, {
        kind: raw ? "CREDENTIAL" : searchKind,
        value: raw ?? query,
      });
      if (request !== sequence.current) return;
      if (result.ok) {
        setResults(result.data);
        if (!result.data.length)
          setError(
            "Nenhuma pessoa encontrada. Confira a busca ou identifique como não cadastrada.",
          );
      } else setError(result.message);
    } catch {
      setError("Não foi possível concluir a busca.");
    } finally {
      if (request === sequence.current) setBusy(false);
    }
  }
  return (
    <div className="stack">
      <FinanceSelect label={direction === "INCOME" ? "Recebido de" : "Pago a"}
        aria-label={`${direction === "INCOME" ? "Recebido de" : "Pago a"} — Identificação`}
        value={kind}
        onChange={(e) => {
          ++sequence.current;
          setBusy(false);
          const next = e.target.value as typeof kind;
          setKind(next);
          setCamera(false);
          setResults([]);
          setQuery("");
          setError("");
          onChange(
            next === "COLLECTIVE"
              ? { kind: "COLLECTIVE" }
              : next === "UNREGISTERED" || next === "ORGANIZATION"
                ? { kind: next, name: "" }
                : null,
            "",
          );
        }}
      >
        {canLookup && <option value="MEMBER">Pessoa cadastrada</option>}
        <option value="UNREGISTERED">Pessoa não cadastrada</option>
        <option value="CONGREGATION">Congregação</option>
        <option value="ORGANIZATION">Empresa, instituição ou outros</option>
        {direction === "EXPENSE" && (
          <option value="COLLECTIVE">Sem identificação</option>
        )}
        {allowCollective && direction === "INCOME" && (
          <option value="COLLECTIVE">Contribuição coletiva</option>
        )}
      </FinanceSelect>
      {(kind === "UNREGISTERED" || kind === "ORGANIZATION") && (
        <label>
          {kind === "ORGANIZATION" ? "Nome ou identificação" : "Nome da pessoa"}
          <input
            data-person-search
            value={value?.kind === kind ? value.name : ""}
            onChange={(e) =>
              onChange({ kind, name: e.target.value }, e.target.value)
            }
            required
            minLength={2}
            maxLength={160}
          />
        </label>
      )}
      {kind === "CONGREGATION" && (
        <FinanceCongregationPicker
          unit={unit}
          value={
            value?.kind === "CONGREGATION"
              ? { id: value.congregationId, name: label }
              : null
          }
          onChange={(option) =>
            onChange(
              option
                ? { kind: "CONGREGATION", congregationId: option.id }
                : null,
              option?.name ?? "",
            )
          }
        />
      )}
      {kind === "MEMBER" && value?.kind === "MEMBER" ? (
        <div className="notice finance-selected-person">
          <span className="finance-selected-person-identity">
            <UserCheck size={20} aria-hidden="true" />
            <strong>{label}</strong>
          </span>
          <Button
            variant="outline"
            size="sm"
            className="finance-selected-person-remove"
            aria-label="Remover pessoa selecionada"
            onClick={() => {
              onChange(null, "");
              setResults([]);
              setQuery("");
            }}
          >
            <Trash2 size={18} aria-hidden="true" />
          </Button>
        </div>
      ) : (
        kind === "MEMBER" && (
          <>
            <div className="finance-person-search">
              <FinanceSelect label="Buscar por"
                value={searchKind}
                onChange={(e) => {
                  ++sequence.current;
                  setBusy(false);
                  setSearchKind(e.target.value as ContributorSearch["kind"]);
                  setQuery("");
                  setResults([]);
                }}
              >
                <option value="NAME">Nome</option>
                <option value="CPF">CPF</option>
                <option value="MEMBER_CODE">Matrícula</option>
                {allowCredential && (
                  <option value="CREDENTIAL">QR da credencial</option>
                )}
              </FinanceSelect>
              <div className="finance-person-query">
                <label htmlFor={inputId}>
                  {searchKind === "CPF"
                    ? "CPF"
                    : searchKind === "MEMBER_CODE"
                      ? "Matrícula"
                      : searchKind === "CREDENTIAL"
                        ? "Conteúdo do QR da credencial"
                        : "Nome para busca"}
                </label>
                <div className="finance-search-controls">
                  <div className="finance-search-input">
                    <input
                      id={inputId}
                      data-person-search
                      value={query}
                      onChange={(e) => {
                        ++sequence.current;
                        setBusy(false);
                        setResults([]);
                        setQuery(e.target.value);
                      }}
                      autoComplete="off"
                      maxLength={searchKind === "CREDENTIAL" ? 2048 : 160}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void search();
                        }
                      }}
                    />
                    <button
                      type="button"
                      aria-label="Buscar pessoa"
                      title="Buscar pessoa"
                      disabled={busy}
                      aria-busy={busy}
                      onClick={() => void search()}
                    >
                      {busy ? (
                        <Loader2 size={18} className="finance-spin" />
                      ) : (
                        <Search size={18} />
                      )}
                    </button>
                  </div>
                  {allowCredential && (
                    <Button
                      variant="outline"
                      className="finance-icon-button"
                      aria-label="Ler credencial com a câmera"
                      title="Ler credencial com a câmera"
                      onClick={() => setCamera(true)}
                    >
                      <QrCode size={20} />
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <div aria-live="polite">
              {error && <p role="alert">{error}</p>}
              {results.map((r) => (
                <Button
                  key={r.id}
                  variant="outline"
                  fullWidth
                  style={{ justifyContent: "space-between", marginTop: 8 }}
                  onClick={() => {
                    ++sequence.current;
                    setQuery("");
                    setResults([]);
                    onChange(
                      { kind: "MEMBER", memberId: r.id },
                      r.name,
                      r.suggestedClassificationId,
                    );
                  }}
                >
                  <span>
                    {r.name}
                    <small style={{ display: "block", fontWeight: 400 }}>
                      {r.congregationName} · {r.memberCode ?? "Sem matrícula"}
                    </small>
                  </span>
                  <UserCheck size={17} />
                </Button>
              ))}
            </div>
          </>
        )
      )}
      {allowCredential && camera && (
        <FinanceCredentialReader
          onClose={() => setCamera(false)}
          onRead={(raw) => {
            setCamera(false);
            void search(raw);
          }}
        />
      )}
    </div>
  );
}
