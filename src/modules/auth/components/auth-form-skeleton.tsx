import { AuthFormCard, loginHeading, RegistrationHeader } from "./auth-shell/auth-shell";
import * as S from "./auth-shell/auth-shell.styles";

function FieldSkeleton({ recoveryLink = false }: { recoveryLink?: boolean }) {
  return (
    <S.PasswordGroup>
      <S.LoginSkeletonLine $width="72px" $height="16px" />
      <S.InputWrap><S.LoginSkeletonLine $width="100%" $height="54px" /></S.InputWrap>
      {recoveryLink && (
        <S.FieldLink as="span"><S.LoginSkeletonLine $width="100px" $height="13px" /></S.FieldLink>
      )}
    </S.PasswordGroup>
  );
}

export function LoginFormSkeleton() {
  return (
    <AuthFormCard login {...loginHeading} loading>
      <S.LoginSkeletonForm aria-hidden="true">
        <FieldSkeleton />
        <FieldSkeleton recoveryLink />
        <S.LoginSkeletonLine $width="100%" $height="54px" $marginTop="4px" />
      </S.LoginSkeletonForm>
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
        <S.LoginSkeletonLine $width="85%" $height="20px" />
        <S.LoginSkeletonLine $width="100%" $height="54px" $marginTop="4px" />
      </S.LoginSkeletonForm>
    </div>
  );
}
