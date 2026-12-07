"use client";

import { createContext, useContext, useLayoutEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Footer } from "@/components/ui/modal.styles";
import { OrganizationDialogSkeleton } from "./organization-dialog-skeleton";
import { ArrowLeft, ArrowRight, Church, MapPinned, Network, Paperclip, Pencil, Printer, Save } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { FooterActions } from "./organization-details.styles";
import { ModalFooter } from "./organization.styles";
import styles from "./organization-dialog.module.css";

export type OrganizationDialogKind = "regionDetails" | "congregationDetails" | "regionForm" | "congregationForm";

type FrameProps = {
  kind: OrganizationDialogKind;
  recordName?: string;
  creating?: boolean;
  headquarters?: boolean;
  count?: number;
  retry?: () => void;
  canExport?: boolean;
  canManage?: boolean;
  canViewDocuments?: boolean;
  onClose: () => void;
  children?: ReactNode;
};

type FrameState = {
  renderSkeleton: (phase?: "code" | "data") => ReactNode;
  pendingFooter: ReactNode;
  setBusy: (busy: boolean) => void;
};

const FrameContext = createContext<FrameState | null>(null);

function useFrame() {
  const frame = useContext(FrameContext);
  if (!frame) throw new Error("OrganizationDialogFrame is required");
  return frame;
}

export function OrganizationDialogContents({ children, footer, busy = false }: {
  children: ReactNode; footer?: ReactNode; busy?: boolean;
}) {
  const { pendingFooter, setBusy } = useFrame();
  useLayoutEffect(() => {
    if (!busy) return;
    setBusy(true);
    return () => setBusy(false);
  }, [busy, setBusy]);

  return (
    <>
      <div className={styles.scroll}>{children}</div>
      <Footer>{footer ?? pendingFooter}</Footer>
    </>
  );
}

export function PendingOrganizationDialog({ error, retry, phase }: { error?: string; retry?: () => void; phase?: "code" | "data" }) {
  const { renderSkeleton } = useFrame();
  return <OrganizationDialogContents>
    {error || retry ? <div role="alert"><p>{error ?? "Não foi possível abrir esta janela."}</p>
      {retry && <Button variant="outline" onClick={retry}>Tentar novamente</Button>}</div>
      : renderSkeleton(phase)}
  </OrganizationDialogContents>;
}

type ShellProps = Pick<ComponentProps<typeof Modal>, "title" | "description" | "icon" | "size" | "className" | "onClose" | "children">
  & Pick<FrameState, "renderSkeleton" | "pendingFooter"> & { retry?: () => void };

export function OrganizationDialogShell({ pendingFooter, renderSkeleton, retry, children, ...modal }: ShellProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal {...modal} busy={busy}>
      <FrameContext.Provider value={{ renderSkeleton, pendingFooter, setBusy }}>
        {children ?? <PendingOrganizationDialog retry={retry} phase="code" />}
      </FrameContext.Provider>
    </Modal>
  );
}

export function OrganizationDialogFrame({
  kind, recordName, creating, headquarters, onClose, children, count, retry,
  canExport, canManage, canViewDocuments,
}: FrameProps) {
  const regional = kind === "regionDetails" || kind === "regionForm";
  const details = kind === "regionDetails" || kind === "congregationDetails";
  const entity = regional ? "Regional" : "Congregação";
  const Icon = regional ? (details ? Network : MapPinned) : Church;
  const title = details ? `Detalhes da ${entity}` : `${creating ? "Nova" : "Editar"} ${entity}`;
  const description = details ? recordName : regional ? "Organize as Congregações por área administrativa."
    : headquarters ? "Atualize os dados institucionais da Congregação Sede."
    : "Cadastre a identificação, liderança, contato e endereço.";

  const pendingFooter = details ? (
    <FooterActions>
      {canExport ? <Button variant="outline" disabled><Printer size={15} /> Imprimir / PDF</Button>
        : <Button variant="outline" onClick={onClose}>Fechar</Button>}
      {canViewDocuments && <Button variant="outline" disabled><Paperclip size={15} /> Documentos</Button>}
      {canManage && <Button disabled><Pencil size={15} /> Editar {entity}</Button>}
    </FooterActions>
  ) : (
    <ModalFooter>
      {regional ? <span /> : <Button variant="outline" disabled><ArrowLeft size={16} /> Voltar</Button>}
      <div>
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        {regional ? <Button disabled><Save size={16} /> Salvar Regional</Button>
          : <Button disabled>Continuar <ArrowRight size={16} /></Button>}
      </div>
    </ModalFooter>
  );
  return (
    <OrganizationDialogShell title={title} description={description} icon={<Icon size={22} />} onClose={onClose}
      size={kind === "regionForm" ? "lg" : "xl"}
      className={kind === "regionForm" ? styles.regionForm : styles.large}
      pendingFooter={pendingFooter} retry={retry}
      renderSkeleton={phase => <OrganizationDialogSkeleton kind={kind} count={count} headquarters={headquarters} phase={phase} />}>
      {children}
    </OrganizationDialogShell>
  );
}
