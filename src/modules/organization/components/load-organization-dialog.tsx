"use client";

import { useEffect, useState, type ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

// Only component code is shared across openings. Records belong to each click.
export function loadOrganizationDialog<P extends { onClose: () => void }>(
  title: string,
  importComponent: () => Promise<ComponentType<P>>,
) {
  let component: ComponentType<P> | undefined;
  let pending: Promise<ComponentType<P>> | undefined;

  function load() {
    pending ??= importComponent().then(
      (loaded) => {
        component = loaded;
        return loaded;
      },
      (error: unknown) => {
        pending = undefined;
        throw error;
      },
    );
    return pending;
  }

  function Dialog(props: P) {
    const [View, setView] = useState(() => component);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
      if (View) return;
      let active = true;
      void load().then(
        (loaded) => { if (active) setView(() => loaded); },
        () => { if (active) setFailed(true); },
      );
      return () => { active = false; };
    }, [View, attempt]);

    if (View) return <View {...props} />;
    return (
      <Modal title={title} onClose={props.onClose}>
        {failed ? (
          <>
            <p role="alert">Não foi possível abrir esta janela.</p>
            <Button onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>
              Tentar novamente
            </Button>
          </>
        ) : <p role="status">Carregando…</p>}
      </Modal>
    );
  }

  function preload() {
    void load().catch(() => { /* Opening the dialog will retry the import. */ });
  }

  return { Dialog, preload };
}
