import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { canAccessNavigationItem, mobileProfileNavigation } from "@/constants/navigation";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import styles from "./mobile-navigation.module.css";

export function MobileProfileAreas({ authContext }: { authContext: AuthContext }) {
  const areas = mobileProfileNavigation.filter(item => canAccessNavigationItem(authContext, item));
  if (!areas.length) return null;
  return <nav className={styles.areas} aria-label="Áreas administrativas">
    <h2>Áreas administrativas</h2>
    {areas.map(({ href, label, icon: Icon }) => <Link key={href} href={href}>
      <Icon aria-hidden size={19} /><span>{label}</span><ChevronRight aria-hidden size={16} />
    </Link>)}
  </nav>;
}
