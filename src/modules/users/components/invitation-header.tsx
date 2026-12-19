import { EklesiasSymbol } from "@/components/ui/eklesias-symbol";
import { APP_CONFIG } from "@/constants/app";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import * as S from "./invitation-accept.styles";

export function InvitationHeader({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <S.Header>
      <S.Brand>
        <EklesiasSymbol $tone="blue" $size={20} />
        <strong>{APP_CONFIG.fullName}</strong>
      </S.Brand>
      <S.Icon><ShieldCheck size={30} aria-hidden="true" /></S.Icon>
      <S.Eyebrow>Convite de acesso</S.Eyebrow>
      <S.Title>{title}</S.Title>
      <S.Text>{children}</S.Text>
    </S.Header>
  );
}

export function InvitationLoading() {
  return (
    <S.Page>
      <S.Card>
        <InvitationHeader title={<span role="status">Validando convite…</span>}>
          <S.SkeletonText aria-hidden="true" className="app-skeleton-block" />
        </InvitationHeader>
        <S.SkeletonForm aria-hidden="true">
          {Array.from({ length: 4 }, (_, field) => (
            <div key={field}>
              <span className="app-skeleton-block" />
              <span className="app-skeleton-block" />
            </div>
          ))}
        </S.SkeletonForm>
        <S.SkeletonFooter aria-hidden="true">
          <span className="app-skeleton-block" />
          <span className="app-skeleton-block" />
        </S.SkeletonFooter>
      </S.Card>
    </S.Page>
  );
}
