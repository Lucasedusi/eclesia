"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { canAccessNavigationItem, mobileNavigation } from "@/constants/navigation";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import styles from "./mobile-navigation.module.css";

export function MobileNavigation({ authContext }: { authContext: AuthContext }) {
  const pathname = usePathname();
  return <nav aria-label="Navegação inferior" className={styles.bar}>
    {mobileNavigation.filter(item => canAccessNavigationItem(authContext, item)).map(({ href, label, icon: Icon }) => {
      const active = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
      return <Link key={href} href={href} aria-current={active ? "page" : undefined}>
        <Icon size={22} strokeWidth={1.8} aria-hidden />
        <span>{label}</span>
      </Link>;
    })}
  </nav>;
}
