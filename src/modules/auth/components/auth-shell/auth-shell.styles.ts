"use client";

import styled, { keyframes } from "styled-components";

const rise = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
`;

const skeletonShimmer = keyframes`
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
`;

export const Page = styled.main`
  display: grid;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  background: #f3f5fa;
  overscroll-behavior: none;

  @media (max-width: 1040px) {
    display: block;
    background:
      radial-gradient(circle at 12% 4%, rgba(65, 91, 165, 0.1), transparent 34%),
      #f3f5fa;
  }

  @media (max-width: 640px) {
    height: auto;
    min-height: 100dvh;
    overflow: visible;
    background-color: var(--white);
    background-image:
      radial-gradient(ellipse at 100% 0%, #f2f4fb 0 46%, transparent 46.4%),
      radial-gradient(ellipse at 95% 0%, transparent 0 59%, #e9edf7 59.1% 59.35%, transparent 59.6%),
      linear-gradient(26deg, transparent 28%, #edf0f8 28.15% 28.45%, transparent 28.65%),
      linear-gradient(98deg, transparent 32%, #edf0f8 32.15% 32.45%, transparent 32.65%);
    background-size: 100% 320px, 100% 320px, 180px 160px, 140px 150px;
    background-position: right top, right top, left bottom, left bottom;
    background-repeat: no-repeat;
  }
`;

export const FormPanel = styled.section`
  display: flex;
  min-width: 0;
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  background: #fbfcfe;
  padding: clamp(28px, 4.4vw, 68px);
  overscroll-behavior-y: contain;

  @media (max-width: 1040px) {
    padding:
      max(28px, env(safe-area-inset-top))
      max(24px, env(safe-area-inset-right))
      max(28px, env(safe-area-inset-bottom))
      max(24px, env(safe-area-inset-left));
  }

  @media (max-width: 640px) {
    flex-direction: column;
    height: auto;
    min-height: 100dvh;
    overflow: visible;
    padding: 0;
    background: transparent;
  }
`;

export const FormContent = styled.div`
  width: 100%;
  max-width: 480px;
  margin: auto;
  animation: ${rise} 420ms ease both;

  @media (max-width: 640px) {
    flex: 1;
    width: min(100%, 480px);
    margin: 0 auto;
    padding: max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(30px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
    animation: none;

    > * { max-width: 480px; margin-inline: auto; }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const LoginStack = styled.div`
  display: grid;
  width: 100%;
  gap: 22px;
`;

export const LoginBrandSlot = styled.div`
  justify-self: center;
  @media (max-width: 640px) { display: none; }
`;

export const LoginCard = styled.div`
  width: 100%;
  border-radius: 6px;
  background: #fff;
  padding: clamp(28px, 3.2vw, 42px);
  box-shadow: 0 8px 32px -8px rgb(27 42 74 / 0.18);

  @media (max-width: 640px) {
    background: transparent;
    padding: 0;
    box-shadow: none;
  }
`;

export const RegistrationBrandSlot = styled.div`
  @media (max-width: 640px) { display: none; }
`;

export const LoginSkeletonLine = styled.span<{
  $width: string;
  $height: string;
  $marginTop?: string;
}>`
  position: relative;
  display: block;
  width: ${({ $width }) => $width};
  height: ${({ $height }) => $height};
  overflow: hidden;
  margin-top: ${({ $marginTop }) => $marginTop ?? "0"};
  border-radius: 6px;
  background: #e9edf4;

  &::after {
    position: absolute;
    inset: 0;
    content: "";
    background: linear-gradient(100deg, transparent 20%, rgba(255, 255, 255, 0.8) 50%, transparent 80%);
    animation: ${skeletonShimmer} 1.35s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    &::after { animation: none; }
  }
`;

export const LoginSkeletonForm = styled.div`
  display: grid;
  gap: 16px;
`;

export const Brand = styled.div<{ $alwaysVisible?: boolean }>`
  display: ${({ $alwaysVisible }) => $alwaysVisible ? "inline-flex" : "none"};
  align-items: center;
  gap: 13px;

  @media (max-width: 1040px) {
    display: inline-flex;
    margin-bottom: ${({ $alwaysVisible }) => $alwaysVisible ? "0" : "clamp(28px, 5vh, 44px)"};
  }

  @media (max-width: 520px), (max-height: 720px) {
    margin-bottom: ${({ $alwaysVisible }) => $alwaysVisible ? "0" : "26px"};
  }
`;

export const BrandMark = styled.span`
  display: grid;
  width: 48px;
  height: 48px;
  place-items: center;
  border-radius: 6px;
  color: #fff;
  background: linear-gradient(
    145deg,
    #6c82da,
    ${({ theme }) => theme.colors.brand.primary}
  );
  box-shadow: 0 13px 28px rgba(65, 91, 165, 0.25);

  svg {
    width: 25px;
    height: 25px;
  }
`;

export const BrandText = styled.div`
  strong {
    display: block;
    color: ${({ theme }) => theme.colors.text.title};
    font-size: calc(18px + var(--eclesia-font-size-adjustment, 0px));
    font-weight: 700;
  }
  span {
    display: block;
    margin-top: 2px;
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: calc(11px + var(--eclesia-font-size-adjustment, 0px));
    font-weight: 600;
  }
`;

export const MobileSignature = styled.div`
  display: none;
  @media (max-width: 640px) {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-inline: auto;
    color: var(--eclesia-primary);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: .12em;
    line-height: 24px;
    svg { flex: none; }
  }
`;

export const Title = styled.h1`
  margin: 0;
  color: ${({ theme }) => theme.colors.text.title};
  font-size: clamp(calc(26px + var(--eclesia-font-size-adjustment, 0px)), 2.6vw, calc(32px + var(--eclesia-font-size-adjustment, 0px)));
  font-weight: 700;
  letter-spacing: -0.045em;
  line-height: 1.08;
  @media (max-width: 640px) {
    margin-top: clamp(26px, 8svh, 72px);
    color: var(--eclesia-primary);
    text-align: center;
    font-weight: 700;
    text-wrap: balance;
  }
`;

export const Description = styled.p`
  margin: 12px 0 26px;
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 400;
  line-height: 1.6;
  @media (max-width: 640px) {
    max-width: 32ch;
    margin: 10px auto clamp(24px, 5svh, 44px);
    text-align: center;
    text-wrap: balance;
  }
`;

export const Form = styled.form`
  display: grid;
  gap: 16px;
`;

export const Field = styled.div`
  display: grid;
  gap: 8px;
`;

export const Label = styled.label`
  color: ${({ theme }) => theme.colors.text.title};
  font-size: calc(13px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;
`;

export const FieldLink = styled.a`
  color: ${({ theme }) => theme.colors.brand.primary};
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;

  @media (max-width: 640px) {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
  }

  &:hover {
    text-decoration: underline;
  }
`;

export const InputWrap = styled.div`
  position: relative;
`;

export const Input = styled.input<{ $invalid?: boolean }>`
  width: 100%;
  min-height: 54px;
  border: 1px solid ${({ $invalid }) => ($invalid ? "#f57e77" : "#d9deea")};
  border-radius: 6px;
  outline: none;
  background: #f6f8fc;
  color: ${({ theme }) => theme.colors.text.title};
  padding: 0 48px 0 16px;
  font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 500;
  transition: 160ms ease;

  @media (max-width: 640px) {
    background: #f4f6fb;
    font-size: max(16px, calc(14px + var(--eclesia-font-size-adjustment, 0px)));
  }

  &::placeholder {
    color: #a5adbd;
    font-weight: 400;
  }
  &:hover {
    border-color: #b7c0d5;
  }
  &:focus {
    border-color: ${({ theme }) => theme.colors.brand.primary};
    background: #fff;
    box-shadow: ${({ theme }) => theme.shadows.focus};
  }
`;

export const PasswordButton = styled.button`
  position: absolute;
  top: 50%;
  right: 14px;
  display: grid;
  width: 32px;
  height: 32px;
  transform: translateY(-50%);
  place-items: center;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #8c97aa;
  @media (max-width: 640px) {
    right: 4px;
    width: 44px;
    height: 44px;
  }
  &:hover {
    color: ${({ theme }) => theme.colors.brand.primary};
    background: rgba(65, 91, 165, 0.08);
  }
`;

export const FieldError = styled.p`
  margin: 0;
  color: #d74f49;
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 600;
`;

export const PasswordGroup = styled(Field)`
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;

  ${InputWrap}, ${FieldError} { grid-column: 1 / -1; }
  ${FieldLink} { grid-area: 1 / 2; }
  @media (max-width: 640px) {
    ${FieldLink} {
      grid-area: auto / 1 / auto / -1;
      justify-self: end;
      min-height: 44px;
    }
  }
`;

export const Submit = styled.button`
  display: inline-flex;
  min-height: 54px;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 4px;
  border: 0;
  border-radius: 6px;
  color: #fff;
  background: ${({ theme }) => theme.colors.brand.primary};
  box-shadow: 0 14px 28px rgba(65, 91, 165, 0.22);
  font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;
  transition: 180ms ease;

  @media (max-width: 640px) {
    background: var(--eclesia-primary);
    box-shadow: 0 4px 10px rgb(29 58 113 / 0.14);
  }

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    background: ${({ theme }) => theme.colors.brand.primaryHover};
  }
  &:disabled {
    cursor: wait;
    opacity: 0.7;
  }
`;

export const Spinner = styled.span`
  width: 17px;
  height: 17px;
  border: 2px solid rgba(255, 255, 255, 0.45);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 700ms linear infinite;

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export const Alert = styled.div<{ $success?: boolean }>`
  border: 1px solid ${({ $success }) => ($success ? "#bfe8d4" : "#ffd0ce")};
  border-radius: 6px;
  background: ${({ $success }) => ($success ? "#edf9f3" : "#fff4f3")};
  color: ${({ $success }) => ($success ? "#267c5b" : "#b5423c")};
  padding: 12px 14px;
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 600;
  line-height: 1.55;
  a { text-decoration: underline; }
`;

export const CheckRow = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 500;
  line-height: 1.55;

  input {
    width: 16px;
    height: 16px;
    margin-top: 1px;
    accent-color: ${({ theme }) => theme.colors.brand.primary};
  }
  a {
    color: ${({ theme }) => theme.colors.brand.primary};
    font-weight: 700;
  }
`;

export const SwitchText = styled.p`
  margin: 20px 0 0;
  color: ${({ theme }) => theme.colors.text.muted};
  text-align: center;
  font-size: calc(13px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 500;

  @media (max-width: 640px) {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: center;
    column-gap: 4px;
  }

  a {
    color: ${({ theme }) => theme.colors.brand.primary};
    font-weight: 700;
    @media (max-width: 640px) {
      padding-block: 6px;
    }
  }
`;

export const VisualPanel = styled.aside`
  position: relative;
  display: block;
  min-width: 0;
  height: 100%;
  overflow: hidden;
  background:
    radial-gradient(
      circle at 86% 18%,
      rgba(255, 255, 255, 0.16),
      transparent 28%
    ),
    radial-gradient(circle at 12% 85%, rgba(4, 16, 38, 0.22), transparent 38%),
    linear-gradient(145deg, #354b8e 0%, #415ba5 44%, #6c82da 100%);
  color: #fff;

  &::before,
  &::after {
    content: "";
    position: absolute;
    width: 360px;
    height: 360px;
    border: 1px solid rgba(255, 255, 255, 0.13);
    border-radius: 50%;
  }
  &::before {
    top: -180px;
    left: -90px;
  }
  &::after {
    right: -170px;
    bottom: -170px;
  }

  @media (max-width: 1040px) {
    display: none;
  }
`;

export const VisualFrame = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  width: 100%;
  max-width: 900px;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  margin: 0 auto;
  padding: clamp(30px, 4vw, 58px) clamp(34px, 5vw, 76px);

  @media (max-height: 760px) and (min-width: 1041px) {
    padding-top: 26px;
    padding-bottom: 26px;
  }
`;

export const VisualBrand = styled.div`
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 13px;
`;

export const VisualBrandMark = styled.span`
  display: grid;
  width: 46px;
  height: 46px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.26);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.15);
  box-shadow: 0 12px 28px rgba(7, 20, 38, 0.16);

  svg {
    width: 24px;
    height: 24px;
  }
`;

export const VisualBrandText = styled.div`
  strong {
    display: block;
    color: #fff;
    font-size: calc(18px + var(--eclesia-font-size-adjustment, 0px));
    font-weight: 700;
  }

  span {
    display: block;
    margin-top: 2px;
    color: rgba(255, 255, 255, 0.72);
    font-size: calc(11px + var(--eclesia-font-size-adjustment, 0px));
    font-weight: 600;
  }
`;

export const VisualContent = styled.div`
  position: relative;
  display: flex;
  width: 100%;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  padding: 22px 0 0;
  animation: ${rise} 520ms 80ms ease both;

  @media (max-height: 760px) and (min-width: 1041px) {
    padding-top: 16px;
  }
`;

export const VisualBadge = styled.span`
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.13);
  padding: 9px 13px;
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;
`;

export const VisualTitle = styled.h2`
  text-wrap: balance;
  max-width: 730px;
  margin: 22px 0 30px;
  font-size: clamp(calc(36px + var(--eclesia-font-size-adjustment, 0px)), 4.2vw, calc(58px + var(--eclesia-font-size-adjustment, 0px)));
  font-weight: 700;
  letter-spacing: -0.055em;
  line-height: 1;

  @media (max-height: 760px) and (min-width: 1041px) {
    max-width: 620px;
    margin: 16px 0 20px;
    font-size: clamp(calc(32px + var(--eclesia-font-size-adjustment, 0px)), 4vw, calc(48px + var(--eclesia-font-size-adjustment, 0px)));
  }
`;

export const ModuleList = styled.ul`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  padding: clamp(18px, 2vw, 28px) 8px;
  list-style: none;
  border: 1px solid rgba(255, 255, 255, 0.32);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 12px 28px rgba(7, 20, 38, 0.14);

  li {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    color: #253452;
    font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
    font-weight: 500;
  }

  li + li { border-inline-start: 1px solid #dce2f0; }

  svg {
    flex-shrink: 0;
    width: 22px;
    height: 22px;
    color: #415ba5;
  }

  @media (max-width: 1300px) {
    li { flex-direction: column; }
  }
`;

export const LoginPanel = styled(FormPanel)`
  @media (max-width: 640px) {
    background: radial-gradient(ellipse 90% 280px at 100% 0%, #edf2f7, transparent), #fdfcf9;
    font-family: system-ui, sans-serif;

    ${FormContent} {
      padding-inline: max(clamp(24px, 8vw, 40px), env(safe-area-inset-left)) max(clamp(24px, 8vw, 40px), env(safe-area-inset-right));
    }
    ${MobileSignature} {
      justify-content: flex-start;
      gap: 8px;
      color: #476080;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: .16em;
    }
    ${Title} {
      margin: clamp(30px, 10svh, 88px) 0 clamp(24px, 5svh, 40px);
      color: #253546;
      font-family: Georgia, "Times New Roman", serif;
      font-size: clamp(32px, 9vw, 40px);
      font-weight: 400;
      letter-spacing: -.045em;
      line-height: 1.14;
      text-align: left;
    }
    ${Description} { display: none; }
    ${Form}, ${LoginSkeletonForm} { gap: 20px; }
    ${Field} { gap: 0; }
    ${Label}, ${FieldLink}, ${SwitchText} a { font-weight: 500; }
    ${Label} { color: var(--text-body); font-size: 14px; }
    ${Input} {
      min-height: 50px;
      padding-inline: 2px 44px;
      border: 0;
      border-bottom: 1px solid #8b96a3;
      /* The global form reset enforces rounded controls with !important. */
      border-radius: 0 !important;
      background: transparent;
      font-weight: 400;
      &::placeholder { color: #687381; }
      &[aria-invalid="true"] { border-color: #ac4846; }
      &:focus { border-color: var(--eclesia-primary); box-shadow: 0 1px 0 var(--eclesia-primary); }
    }
    ${PasswordGroup} ${FieldLink} {
      grid-area: 1 / 2;
      font-size: 13px;
    }
    ${PasswordButton} { right: 0; color: #667585; }
    ${Submit} {
      min-height: 50px;
      margin-top: 10px;
      border-radius: 12px;
      background: #354f78;
      box-shadow: none;
      font-size: 16px;
      font-weight: 500;
    }
    ${SwitchText} { font-size: 13px; font-weight: 400; }
    ${LoginSkeletonForm} ${InputWrap} > span {
      height: 50px;
      border-bottom: 1px solid #bdc6cf;
      border-radius: 0;
      background: transparent;
    }
    ${LoginSkeletonForm} > ${LoginSkeletonLine} { height: 50px; margin-top: 10px; border-radius: 12px; }
  }
`;
