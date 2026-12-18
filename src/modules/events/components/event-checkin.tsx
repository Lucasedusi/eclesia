"use client";

import { PickerSelect } from "@/components/form/pickers/picker-select";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, CameraOff, CheckCircle2, LoaderCircle, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Toast, ToastViewport } from "@/components/ui/toast";
import { registerCheckinAction, reverseCheckinAction, searchCheckinAction } from "../actions/event.actions";
import { CHECKIN_METHODS, eventLabel } from "../constants/events";
import type { CheckinRow, CheckinPage, EventCheckinData } from "../types/event.types";
import * as S from "./events.styles";

type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

export function EventCheckin({ data }: { data: EventCheckinData }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const processingRef = useRef(false);
  const [camera, setCamera] = useState(false);
  const [query, setQuery] = useState("");
  const [congregationId, setCongregationId] = useState("");
  const [pending, startTransition] = useTransition();
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ message: string; danger?: boolean } | null>(null);
  const [reverseTarget, setReverseTarget] = useState<CheckinRow | null>(null);
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; source: EventCheckinData; data?: CheckinPage; error?: string } | null>(null);
  const key = JSON.stringify([data.event.id, query, congregationId, page, revision]);
  const initial = !query && !congregationId && page === 1 && revision === 0;
  const current = initial ? { data, error: undefined } : result?.key === key && result.source === data ? result : null;

  useEffect(() => {
    if (initial || !data.canSearch) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const response = await searchCheckinAction({ eventId: data.event.id, query, congregationId, page });
        if (active) setResult({ key, source: data, ...response });
      } catch {
        if (active) setResult({ key, source: data, error: "Falha na conexão. Tente novamente." });
      }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [initial, data, key, query, congregationId, page]);

  function reload() {
    setRevision((value) => value + 1);
    router.refresh();
  }

  function stop() {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCamera(false);
  }

  useEffect(() => stop, []);

  function perform(input: { registrationId?: string; qrToken?: string; method: "MANUAL" | "SEARCH" | "QR_CODE" }) {
    if (processingRef.current) return;
    processingRef.current = true;
    setProcessingId(input.registrationId ?? "qr-code");
    startTransition(async () => {
      try {
        const result = await registerCheckinAction({ eventId: data.event.id, registrationId: input.registrationId ?? "", qrToken: input.qrToken ?? "", method: input.method, notes: "" });
        setNotice({ message: result.message, danger: result.status === "error" });
        if (result.status === "success" || input.qrToken) stop();
      } catch {
        if (input.qrToken) stop();
        setNotice({ message: "Confira as entradas recentes antes de repetir o check-in.", danger: true });
      } finally {
        processingRef.current = false;
        setProcessingId(null);
        reload();
      }
    });
  }

  function reverse() {
    if (!reverseTarget) return;
    setProcessingId(`reverse-${reverseTarget.id}`);
    startTransition(async () => {
      try {
        const result = await reverseCheckinAction({ checkinId: reverseTarget.id, reason }, data.event.id);
        setNotice({ message: result.message, danger: result.status === "error" });
        if (result.status === "success") {
          setReverseTarget(null);
          setReason("");
        }
      } catch {
        setNotice({ message: "Confira as entradas recentes antes de repetir a reversão.", danger: true });
      } finally {
        setProcessingId(null);
        reload();
      }
    });
  }

  async function startCamera() {
    try {
      const DetectorClass = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
      if (!DetectorClass) { setNotice({ message: "Este navegador não oferece leitura nativa de QR. Use a busca manual.", danger: true }); return; }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setCamera(true);
      const detector = new DetectorClass({ formats: ["qr_code"] });
      const scan = async () => {
        if (videoRef.current && videoRef.current.readyState >= 2 && !processingRef.current) {
          const codes = await detector.detect(videoRef.current).catch(() => []);
          if (codes[0]?.rawValue) { perform({ qrToken: codes[0].rawValue, method: "QR_CODE" }); return; }
        }
        frameRef.current = requestAnimationFrame(scan);
      };
      frameRef.current = requestAnimationFrame(scan);
    } catch {
      setNotice({ message: "Não foi possível acessar a câmera. Verifique a permissão ou use a busca manual.", danger: true });
      stop();
    }
  }

  const recent = data.checkins;
  return <S.Module>
    <PageHeader title={`Check-in · ${data.event.name}`} subtitle="Leia a credencial QR ou localize a inscrição confirmada." action={<Link className="app-button-secondary" href={`/eventos/${data.event.id}`}><ArrowLeft size={16} />Voltar</Link>} />
    <S.Grid>
      <S.Section><S.Toolbar><h2>Leitor de QR Code</h2><div>{camera ? <Button variant="outline" onClick={stop}><CameraOff size={16} />Encerrar câmera</Button> : <Button onClick={startCamera}><Camera size={16} />Ativar câmera</Button>}</div></S.Toolbar><S.Scanner aria-label="Área do leitor QR"><video ref={videoRef} playsInline muted /><div aria-hidden="true" /></S.Scanner><p>A câmera permanece ativa somente durante esta operação. Nenhuma identificação do dispositivo é armazenada.</p></S.Section>
      {data.canSearch ? <S.CheckinSearchPanel>
        <h2>Busca manual</h2>
        <S.CheckinFilters>
          <S.Field><span>Nome, número ou telefone</span><S.FilterSearch><Search aria-hidden="true" /><input maxLength={120} value={query} onChange={(event) => { setPage(1); setQuery(event.target.value); }} placeholder="Digite para localizar" /></S.FilterSearch></S.Field>
          <S.Field><span>Congregação</span><PickerSelect value={congregationId} onChange={(event) => { setPage(1); setCongregationId(event.target.value); }}><option value="">Todas as congregações</option>{data.references.congregations.map((congregation) => <option key={congregation.id} value={congregation.id}>{congregation.name}</option>)}</PickerSelect></S.Field>
        </S.CheckinFilters>
        <S.CheckinResults>
          {current?.data?.registrations.map((registration) => <S.CheckinResult key={registration.id}><div><strong>{registration.participantName}</strong><small>{registration.registrationNumber} · {registration.congregationName || "Sem congregação"}</small></div><S.CheckinConfirm type="button" disabled={pending} onClick={() => perform({ registrationId: registration.id, method: "SEARCH" })}>{pending && processingId === registration.id ? <LoaderCircle data-loading /> : <CheckCircle2 />}Confirmar</S.CheckinConfirm></S.CheckinResult>)}
          <div role="status">
            {!current ? "Buscando inscrições…" : current.error ?? (current.data?.registrations.length === 0 ? "Nenhuma inscrição confirmada nesta página." : null)}
          </div>
        </S.CheckinResults>
        {current?.error ? <Button variant="outline" onClick={reload}>Tentar novamente</Button> : null}
        {page > 1 || current?.data?.hasMore ? <S.Toolbar>
          <Button variant="outline" disabled={pending || page === 1} onClick={() => setPage(page - 1)}>Anterior</Button>
          <span>Página {page}</span>
          <Button variant="outline" disabled={pending || !current?.data?.hasMore} onClick={() => setPage(page + 1)}>Próxima</Button>
        </S.Toolbar> : null}
      </S.CheckinSearchPanel> : null}
    </S.Grid>
    <S.Section><h2>Entradas recentes</h2>{recent.length ? <S.TableWrap><table><thead><tr><th>Participante</th><th>Inscrição</th><th>Horário</th><th>Método</th><th>Ações</th></tr></thead><tbody>{recent.map((item) => <tr key={item.id}><td><strong>{item.participantName}</strong></td><td>{item.registrationNumber}</td><td>{item.checkedInAt ? new Date(item.checkedInAt).toLocaleString("pt-BR") : "—"}</td><td>{eventLabel(CHECKIN_METHODS, item.method)}</td><td><S.ReverseAction type="button" onClick={() => { setReverseTarget(item); setReason(""); }}><RotateCcw />Reverter</S.ReverseAction></td></tr>)}</tbody></table></S.TableWrap> : <p>Nenhum check-in realizado.</p>}</S.Section>
    {reverseTarget ? <Modal open size="sm" title="Reverter check-in" description="O participante poderá realizar um novo check-in." icon={<RotateCcw />} onClose={() => setReverseTarget(null)} busy={pending} footer={<S.ModalFooter><Button variant="outline" onClick={() => setReverseTarget(null)}>Voltar</Button><Button variant="danger" onClick={reverse} loading={pending && processingId === `reverse-${reverseTarget.id}`} disabled={reason.trim().length < 3}>Confirmar reversão</Button></S.ModalFooter>}><S.DeleteWarning>Participante: <strong>{reverseTarget.participantName}</strong></S.DeleteWarning><S.Field style={{ marginTop: 14 }}><span>Motivo *</span><textarea data-autofocus value={reason} onChange={(change) => setReason(change.target.value)} maxLength={1000} placeholder="Descreva o motivo" /></S.Field></Modal> : null}
    <ToastViewport>{notice ? <Toast title={notice.danger ? "Check-in não realizado" : "Check-in atualizado"} description={notice.message} variant={notice.danger ? "danger" : "success"} onClose={() => setNotice(null)} /> : null}</ToastViewport>
  </S.Module>;
}
