import { CheckCircle2, Church, Users, Wallet } from "lucide-react";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import * as S from "./auth-shell.styles";

export function AuthShell({ children, registration = false, entry = false }: { children: React.ReactNode; registration?: boolean; entry?: boolean }) {
  return (
    <S.Page data-auth-entry={entry || undefined}>
      {/* As curvas e a marca são visíveis na primeira pintura. O navegador seleciona a variante pela largura. */}
      {["superior", "inferior"].map(position => (
        <link key={position} rel="preload" as="image" fetchPriority="high" media="(max-width: 640px)"
          href={`/identidade/v1-1/login/celular-${position}.svg`} />
      ))}
      {!registration && (
        <link rel="preload" as="image" fetchPriority="high" media="(max-width: 640px)"
          href="/identidade/v1-1/login/compacta.svg" />
      )}
      <link rel="preload" as="image" fetchPriority="high"
        media={registration ? "(min-width: 641px) and (max-width: 1040px)" : "(min-width: 641px)"}
        href="/identidade/v1-1/marca/eklesias-horizontal-colorida.svg" />
      {["login/painel-superior", "login/painel-inferior", "marca/eklesias-b3-branco"].map(asset => (
        <link key={asset} rel="preload" as="image" fetchPriority="high" media="(min-width: 1041px)"
          href={`/identidade/v1-1/${asset}.svg`} />
      ))}

      {registration ? (
        <S.RegistrationPanel>
          <S.FormContent>{children}</S.FormContent>
        </S.RegistrationPanel>
      ) : children}

      <S.VisualPanel aria-label="Sobre o Eklesias">
        <S.VisualFrame>
          <S.VisualBrand aria-hidden="true" />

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
      <span role="img" aria-label="Eklesias" />
    </S.Brand>
  );
}

export function AuthSignature() {
  return (
    <S.MobileSignature>
      <span role="img" aria-label="Eklesias" />
    </S.MobileSignature>
  );
}

export function RegistrationHeader() {
  return (
    <>
      <S.RegistrationBrandSlot><AuthBrand /></S.RegistrationBrandSlot>
      <S.Title>Crie a primeira conta</S.Title>
      <S.Description>
        <S.DesktopDescription>Você será o primeiro administrador. Em seguida, cadastrará a igreja e a Congregação Sede.</S.DesktopDescription>
        <S.MobileDescription>Crie sua conta para administrar a sua igreja.</S.MobileDescription>
      </S.Description>
    </>
  );
}

export const loginHeading = { title: "Acesse sua conta", description: "Entre com seu e-mail e senha." };
export const recoveryHeading = {
  title: "Esqueceu a senha?",
  description: "Informe seu e-mail para solicitar um link de recuperação.",
};

export function AuthFormCard({ title, description, children, loadingLabel, login = false }: {
  title: string;
  description?: string;
  children: React.ReactNode;
  loadingLabel?: string;
  login?: boolean;
}) {
  const Panel = login ? S.LoginPanel : S.FormPanel;
  return (
    <Panel>
      <S.FormContent>
        <S.LoginStack
          role={loadingLabel ? "status" : undefined}
          aria-busy={loadingLabel ? true : undefined}
          aria-label={loadingLabel}
        >
          <S.LoginBrandSlot><AuthBrand alwaysVisible /></S.LoginBrandSlot>
          <S.LoginCard>
            <AuthSignature />
            <S.Title>{title}</S.Title>
            {description && <S.Description>{login ? (
              <>
                <S.DesktopDescription>{description}</S.DesktopDescription>
                <S.MobileDescription>Que bom ter você de volta!</S.MobileDescription>
              </>
            ) : description}</S.Description>}
            {children}
          </S.LoginCard>
        </S.LoginStack>
      </S.FormContent>
    </Panel>
  );
}
