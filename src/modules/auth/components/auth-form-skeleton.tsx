import { AuthFormCard, LoginHeader, RegistrationHeader } from "./auth-shell/auth-shell";
import * as S from "./auth-shell/auth-shell.styles";

function FieldSkeleton({ recoveryLink = false }: { recoveryLink?: boolean }) {
  return (
    <S.Field>
      <S.FieldTop>
        <S.LoginSkeletonLine $width="22%" $height="16px" />
        {recoveryLink && (
          <S.FieldLink as="span"><S.LoginSkeletonLine $width="100px" $height="13px" /></S.FieldLink>
        )}
      </S.FieldTop>
      <S.LoginSkeletonLine $width="100%" $height="54px" />
    </S.Field>
  );
}

export function LoginFormSkeleton() {
  return (
    <AuthFormCard loading>
      <LoginHeader />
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
