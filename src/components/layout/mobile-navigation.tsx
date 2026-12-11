"use client";

import { startAdministrativeVisit } from "@/lib/performance/administrative-navigation";

import Link from "next/link";
import { mobileNavigation } from "@/constants/navigation";
import styles from "./mobile-navigation.module.css";

export function MobileNavigation({ hrefs, pathname, navigate }: {
  hrefs: readonly string[];
  pathname: string;
  navigate: (href: string) => void;
}) {
  return <nav aria-label="Navegação inferior" className={styles.bar}>
    {mobileNavigation.filter(item => hrefs.includes(item.href)).map(({ href, label, icon: Icon }) => {
      const active = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
      return <Link key={href} href={href} aria-current={active ? "page" : undefined}
        onNavigate={event => {
          event.preventDefault();
          startAdministrativeVisit(href);
          navigate(href);
        }}>
        <Icon size={22} strokeWidth={1.8} aria-hidden />
        <span>{label}</span>
      </Link>;
    })}
  </nav>;
}
