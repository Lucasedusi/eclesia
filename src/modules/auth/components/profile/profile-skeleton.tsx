import { PageSkeleton } from "@/components/ui/page-skeleton";
import styles from "./profile.module.css";

export function ProfileSkeleton() {
  return <>
    <div className={styles.desktopLoading}><PageSkeleton variant="form" label="Carregando perfil" /></div>
    <section className={styles.mobileLoading} aria-busy="true" aria-label="Carregando perfil">
      <div>
        <span className="app-skeleton-block app-skeleton-section-title" />
        {Array.from({ length: 3 }, (_, index) =>
          <span key={index} className="app-skeleton-block app-skeleton-field" />)}
        <span className="app-skeleton-block app-skeleton-action" />
      </div>
      <div><span className="app-skeleton-block app-skeleton-section-title" /><span className="app-skeleton-block app-skeleton-action" /></div>
      <span className="app-skeleton-block app-skeleton-action" />
    </section>
  </>;
}
