import { Building2, CheckCircle2, Church, Users, Wallet } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import * as S from "./auth-shell.styles";

export function AuthShell({ children, registration = false }: { children: React.ReactNode; registration?: boolean }) {
  return (
    <S.Page>
      {registration ? (
        <S.FormPanel>
          <S.MobileHeader><AuthBrand alwaysVisible /></S.MobileHeader>
          <S.FormContent>{children}</S.FormContent>
        </S.FormPanel>
      ) : children}

      <S.VisualPanel aria-label={`Sobre o ${APP_CONFIG.name}`}>
        <S.VisualFrame>
          <S.VisualBrand>
            <S.VisualBrandMark><Building2 /></S.VisualBrandMark>
            <S.VisualBrandText>
              <strong>{APP_CONFIG.name}</strong>
              <span>Gestão de igrejas</span>
            </S.VisualBrandText>
          </S.VisualBrand>

          <S.VisualContent>
            <S.VisualBadge>
              <CheckCircle2 size={15} /> Gestão simples, segura e organizada
            </S.VisualBadge>
            <S.VisualTitle>
              Toda a secretaria da sua igreja em um só lugar.
            </S.VisualTitle>
            <S.ModuleList aria-label="Módulos do sistema">
              <li><Users aria-hidden="true" />Membros</li>
              <li><Church aria-hidden="true" />Congregações</li>
              <li><Wallet aria-hidden="true" />Financeiro</li>
            </S.ModuleList>
          </S.VisualContent>
        </S.VisualFrame>
      </S.VisualPanel>
    </S.Page>
  );
}

export function AuthBrand({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  return (
    <S.Brand $alwaysVisible={alwaysVisible}>
      <S.BrandMark><Building2 /></S.BrandMark>
      <S.BrandText><strong>{APP_CONFIG.name}</strong><span>Gestão de igrejas</span></S.BrandText>
    </S.Brand>
  );
}

export function RegistrationHeader() {
  return (
    <>
      <S.RegistrationBrandSlot><AuthBrand /></S.RegistrationBrandSlot>
      <S.Title>Crie a primeira conta</S.Title>
      <S.Description>
        Você será o primeiro administrador. Em seguida, cadastrará a igreja e a Congregação Sede.
      </S.Description>
    </>
  );
}

export const loginHeading = { title: "Acesse sua conta", description: "Entre com seu e-mail e senha." };

export function AuthFormCard({ title, description, children, loading = false }: {
  title: string;
  description?: string;
  children: React.ReactNode;
  loading?: boolean;
}) {
  const heading = (
    <>
      <S.Title>{title}</S.Title>
      {description && <S.Description>{description}</S.Description>}
    </>
  );
  return (
    <S.LoginPanel>
      <S.LoginHero>
        <S.LoginSignature>
          <Church aria-hidden="true" size={42} strokeWidth={1.5} />
          <strong>{APP_CONFIG.name}</strong>
        </S.LoginSignature>
        {heading}
      </S.LoginHero>
      <S.FormContent>
        <S.LoginStack aria-busy={loading || undefined} aria-label={loading ? "Preparando formulário de acesso" : undefined}>
          <S.LoginBrandSlot><AuthBrand alwaysVisible /></S.LoginBrandSlot>
          <S.LoginCard>{heading}{children}</S.LoginCard>
        </S.LoginStack>
      </S.FormContent>
    </S.LoginPanel>
  );
}
