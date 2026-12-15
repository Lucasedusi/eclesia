"use client";

import { ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, X } from "lucide-react";
import { useModalPortalRoot } from "@/components/ui/modal-portal";
import { lockModalScroll } from "./modal-scroll-lock";
import * as S from "./modal.styles";

const FOCUSABLE_ELEMENTS = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function getFocusableElements(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_ELEMENTS)).filter(
    (element) => element.getClientRects().length > 0 && element.getAttribute("aria-hidden") !== "true",
  );
}

type ModalSize = S.StyledModalSize;

type ModalProps = {
  open?: boolean;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onClose?: () => void;
  size?: ModalSize;
  className?: string;
  busy?: boolean;
  headerActions?: ReactNode;
  initialFocus?: (dialog: HTMLElement) => HTMLElement | null;
  headerShadowOnScroll?: boolean;
};

export function Modal({
  open = true,
  title,
  description,
  icon,
  children,
  footer,
  onClose,
  size = "md",
  className,
  busy = false,
  headerActions,
  initialFocus,
  headerShadowOnScroll = false,
}: ModalProps) {
  const [bodyScrolled, setBodyScrolled] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const closeHandlerRef = useRef(onClose);
  const busyRef = useRef(busy);
  const titleId = useId();
  const descriptionId = useId();
  const portalRoot = useModalPortalRoot();

  useEffect(() => {
    closeHandlerRef.current = onClose;
    busyRef.current = busy;
  }, [busy, onClose]);

  useLayoutEffect(() => {
    if (!open || !portalRoot) return;

    const appShell = document.querySelector<HTMLElement>("[data-app-shell]");
    const currentBlurCount = Number(appShell?.dataset.modalBlurCount ?? "0");

    if (appShell) {
      appShell.dataset.modalBlurCount = String(currentBlurCount + 1);
      appShell.classList.add("modal-background-blur");
    }

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const releaseScroll = lockModalScroll();

    const frame = window.requestAnimationFrame(() => {
      const dialog = dialogRef.current;
      if (!dialog || (initialFocus && dialog.contains(document.activeElement))) return;
      const target = initialFocus?.(dialog) ?? dialog.querySelector<HTMLElement>(
        `[data-autofocus], ${FOCUSABLE_ELEMENTS}`,
      );
      (target ?? dialogRef.current)?.focus({ preventScroll: true });
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!busyRef.current) closeHandlerRef.current?.();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusableElements = getFocusableElements(dialogRef.current);
      if (focusableElements.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey && (activeElement === firstElement || !dialogRef.current.contains(activeElement))) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      if (appShell) {
        const nextBlurCount = Math.max(
          0,
          Number(appShell.dataset.modalBlurCount ?? "1") - 1,
        );

        if (nextBlurCount === 0) {
          delete appShell.dataset.modalBlurCount;
          appShell.classList.remove("modal-background-blur");
        } else {
          appShell.dataset.modalBlurCount = String(nextBlurCount);
        }
      }

      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      releaseScroll();

      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, [open, portalRoot, initialFocus]);

  if (!open || !portalRoot) return null;

  return createPortal(
    <S.Overlay
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose?.();
      }}
    >
      <S.Dialog
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        $size={size}
        className={className}
      >
        <S.Header data-modal-header data-scrolled={headerShadowOnScroll && bodyScrolled ? "true" : undefined}>
          {icon && <S.IconSlot>{icon}</S.IconSlot>}

          <S.TitleArea>
            <S.Title id={titleId}>{title}</S.Title>
            {description && <S.Description id={descriptionId}>{description}</S.Description>}
          </S.TitleArea>

          <S.CloseButton type="button" onClick={onClose} aria-label="Fechar modal" disabled={busy}>
            <X />
          </S.CloseButton>
          {headerActions}
        </S.Header>

        {children && <S.Body data-modal-body onScroll={headerShadowOnScroll ? (event) => setBodyScrolled(event.currentTarget.scrollTop > 4) : undefined}>{children}</S.Body>}
        {footer && <S.Footer>{footer}</S.Footer>}
      </S.Dialog>
    </S.Overlay>,
    portalRoot,
  );
}

export function ModalLoading({
  title = "Preparando informações",
  description = "O conteúdo será exibido em instantes.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <Modal open title={title} description={description} busy>
      <S.LoadingContent role="status" aria-live="polite">
        <LoaderCircle aria-hidden="true" />
        <span>Carregando conteúdo...</span>
      </S.LoadingContent>
    </Modal>
  );
}
