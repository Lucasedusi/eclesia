"use client";

import Link from "next/link";
import { Suspense, use, useEffect } from "react";
import { AuthSignature } from "./auth-shell/auth-shell";
import { LOGIN_FORM_URL, WELCOME_COOKIE } from "../constants/auth-entry";
import styles from "./mobile-welcome.module.css";

function WelcomeRegistration({ availability }: { availability: Promise<boolean | null> }) {
  const available = use(availability);
  if (available === null) return null;
  return available
    ? <Link className={styles.register} href="/cadastro">Criar primeira conta</Link>
    : <p>Primeiro acesso? Use o convite da sua igreja.</p>;
}

export function MobileWelcome({ availability }: { availability: Promise<boolean | null> }) {
  useEffect(() => {
    const viewport = window.matchMedia("(max-width: 640px)");
    function rememberVisit() {
      if (viewport.matches) {
        document.cookie = `${WELCOME_COOKIE}=1; Path=/; Max-Age=31536000; SameSite=Lax`;
      }
    }
    rememberVisit();
    viewport.addEventListener("change", rememberVisit);
    return () => viewport.removeEventListener("change", rememberVisit);
  }, []);

  return <section className={styles.welcome} aria-labelledby="welcome-title">
    <AuthSignature />
    <div className={styles.illustration} aria-hidden="true" />
    <div className={styles.introduction}>
      <h1 id="welcome-title">Bem-vindo ao Eklesias</h1>
      <p>Acompanhe os membros, as congregações e os eventos da sua igreja em um só lugar.</p>
    </div>
    <div className={styles.footer}>
      <div className={styles.actions}>
        <Link className={styles.enter} href={LOGIN_FORM_URL}>Entrar</Link>
        <Suspense fallback={null}><WelcomeRegistration availability={availability} /></Suspense>
      </div>
    </div>
  </section>;
}
