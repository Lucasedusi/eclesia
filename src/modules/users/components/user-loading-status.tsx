import * as S from "./user-management.styles";

export function UserLoadingStatus({ children, compact = false }: { children: string; compact?: boolean }) {
  return (
    <S.LoadingStatus role="status" $compact={compact}>
      <S.Spinner aria-hidden="true" />
      <span className={compact ? "sr-only" : undefined}>{children}</span>
    </S.LoadingStatus>
  );
}
