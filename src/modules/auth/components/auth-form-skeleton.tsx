import { AuthFormCard, loginHeading, recoveryHeading, RegistrationHeader } from "./auth-shell/auth-shell";
import * as S from "./auth-shell/auth-shell.styles";

function FieldSkeleton({ recoveryLink = false }: { recoveryLink?: boolean }) {
  return (
    <S.PasswordGroup>
      <S.Label as="span">
        <S.LoginSkeletonLine $width="72px" $height="1lh" />
      </S.Label>
      <S.InputWrap><S.LoginSkeletonLine $width="100%" $height="54px" /></S.InputWrap>
      {recoveryLink && (
        <S.FieldLink as="span"><S.LoginSkeletonLine $width="100px" $height="13px" /></S.FieldLink>
      )}
    </S.PasswordGroup>
  );
}

export function LoginFormSkeleton() {
  return (
    <AuthFormCard login {...loginHeading} loadingLabel="Preparando formulário de acesso">
      <S.LoginSkeletonForm aria-hidden="true">
        <FieldSkeleton />
        <FieldSkeleton recoveryLink />
        <S.LoginSkeletonLine $width="100%" $height="54px" $marginTop="4px" />
      </S.LoginSkeletonForm>
    </AuthFormCard>
  );
}

export function RecoveryFormSkeleton() {
  return (
    <AuthFormCard {...recoveryHeading} loadingLabel="Carregando formulário de recuperação">
      <S.LoginSkeletonForm aria-hidden="true">
        <FieldSkeleton />
        <S.LoginSkeletonLine $width="100%" $height="54px" $marginTop="4px" />
      </S.LoginSkeletonForm>
      <S.SwitchText aria-hidden="true">
        <S.LoginSkeletonLine $width="144px" $height="1lh" />
      </S.SwitchText>
    </AuthFormCard>
  );
}

export function RegistrationFormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Verificando disponibilidade do cadastro">
      <RegistrationHeader />
      <S.LoginSkeletonForm aria-hidden="true">
        <FieldSkeleton />
        <FieldSkeleton />
        <FieldSkeleton />
        <FieldSkeleton />
        <S.CheckRow as="div">
          <S.LoginSkeletonLine $width="85%" $height="1lh" />
        </S.CheckRow>
        <S.LoginSkeletonLine $width="100%" $height="54px" $marginTop="4px" />
      </S.LoginSkeletonForm>
      <S.SwitchText aria-hidden="true">
        <S.LoginSkeletonLine $width="144px" $height="1lh" />
      </S.SwitchText>
    </div>
  );
}
