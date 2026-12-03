"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import styles from "./mobile-create.module.css";
import * as S from "./member-create-form.styles";

type MemberFormFooterProps = {
  isFirstStep: boolean;
  isLastStep: boolean;
  onBack: () => void;
  onNext: () => void;
  saving?: boolean;
};

export function MemberFormFooter({
  isFirstStep,
  isLastStep,
  onBack,
  onNext,
  saving = false,
}: MemberFormFooterProps) {
  const footer = useRef<HTMLElement>(null);
  const [belowViewport, setBelowViewport] = useState(false);
  useEffect(() => {
    const target = footer.current?.querySelector<HTMLButtonElement>("[data-step-action]");
    if (!target) return;
    const nav = target.closest("[data-app-shell]")?.querySelector<HTMLElement>('nav[aria-label="Navegação inferior"]');
    const viewport = window.visualViewport;
    let observer: IntersectionObserver;
    function observe() {
      const viewportBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      const bottom = Math.min(viewportBottom, nav?.offsetHeight ? nav.getBoundingClientRect().top : window.innerHeight);
      observer?.disconnect();
      observer = new IntersectionObserver(([entry]) => {
        setBelowViewport(entry.boundingClientRect.bottom > bottom);
      }, { rootMargin: `0px 0px -${Math.max(0, window.innerHeight - bottom)}px 0px`, threshold: [0, 1] });
      observer.observe(target!);
    }
    observe();
    viewport?.addEventListener("resize", observe);
    window.addEventListener("resize", observe);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", observe);
      window.removeEventListener("resize", observe);
    };
  }, []);

  return (
    <S.FormFooter ref={footer} className={styles.footer}>
      {belowViewport && <S.JumpToFooter type="button" aria-label="Ir para o fim da etapa" title="Ir para o fim da etapa"
        onClick={() => {
          footer.current?.scrollIntoView({ block: "end", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          footer.current?.querySelector<HTMLButtonElement>("[data-step-action]")?.focus({ preventScroll: true });
        }}>
        <ArrowDown size={20} aria-hidden />
      </S.JumpToFooter>}
      <S.FooterHint className={!saving && !isLastStep ? styles.text : undefined}>
        {saving
          ? "Aguarde enquanto o cadastro é salvo."
          : isLastStep
            ? "Revise as informações antes de finalizar."
            : "Os campos obrigatórios desta etapa precisam ser preenchidos para avançar."}
      </S.FooterHint>

      <S.FooterActions>
        {!isFirstStep && (
          <Button
            type="button"
            variant="secondary"
            aria-label="Voltar"
            onClick={onBack}
            disabled={saving}
          >
            <ArrowLeft aria-hidden="true" />
            <span className={styles.text}>Voltar</span>
          </Button>
        )}

        <Button type="button" data-step-action onClick={onNext} loading={saving}>
          {isLastStep ? (
            <>
              <Save aria-hidden="true" />
              {saving ? "Salvando..." : "Salvar cadastro"}
            </>
          ) : (
            <>
              Próximo
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </S.FooterActions>
    </S.FormFooter>
  );
}
