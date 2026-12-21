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

  a:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--eclesia-primary-hover);
    outline-offset: 3px;
  }

  @media (max-width: 1040px) {
    display: block;
    background:
      radial-gradient(circle at 12% 4%, rgba(65, 91, 165, 0.1), transparent 34%),
      #f3f5fa;
  }

  @media (max-width: 640px) {
    --auth-entry-background:
      url("/identidade/v1-1/login/celular-superior.svg") right top no-repeat,
      url("/identidade/v1-1/login/celular-inferior.svg") left bottom no-repeat,
      #fff;
    --auth-top-arc: clamp(48px, calc(10.5svh - 11px), 86px);
    --auth-bottom-arc: min(15svh, 132px);
    --auth-short-arc: min(5svh, 42px);
    height: auto;
    min-height: 100dvh;
    overflow: visible;
    background: #fff;

    @media (max-height: 700px) {
      --auth-top-arc: 38px;
      --auth-bottom-arc: min(11svh, 66px);
      --auth-short-arc: 18px;
    }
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
    background: var(--auth-entry-background);
    background-size: auto var(--auth-top-arc), auto var(--auth-short-arc);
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
  box-shadow: 0 10px 30px -12px #101d3a26, 0 0 0 1px #101d3a0b;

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

// A marca e o esqueleto usam a mesma altura do cabeçalho anterior.
export const Brand = styled.div<{ $alwaysVisible?: boolean }>`
  display: ${({ $alwaysVisible }) => $alwaysVisible ? "flex" : "none"};
  height: 48.5px;
  align-items: center;

  > span {
    width: 216px;
    aspect-ratio: 424 / 114;
    transform: translateY(-5px);
    background: url("/identidade/v1-1/marca/eklesias-horizontal-colorida.svg") center / contain no-repeat;
  }

  @media (max-width: 1040px) {
    display: flex;
    margin-bottom: ${({ $alwaysVisible }) => $alwaysVisible ? "0" : "clamp(28px, 5vh, 44px)"};
  }

  @media (max-height: 720px) {
    margin-bottom: ${({ $alwaysVisible }) => $alwaysVisible ? "0" : "26px"};
  }
`;

export const MobileSignature = styled.div`
  display: none;

  @media (max-width: 640px) {
    display: flex;
    height: 24px;
    align-items: center;
    justify-content: center;

    > span {
      width: 138px;
      height: 34px;
      transform: translateY(-5px);
      background: url("/identidade/v1-1/login/compacta.svg") center / contain no-repeat;
    }

    @media (max-height: 700px) {
      > span { width: 113px; height: 28px; transform: none; }
    }
  }
`;

export const Title = styled.h1`
  margin: 0;
  color: #101d3a;
  font-size: clamp(calc(26px + var(--eclesia-font-size-adjustment, 0px)), 2.6vw, calc(32px + var(--eclesia-font-size-adjustment, 0px)));
  font-weight: 650;
  letter-spacing: -0.03em;
  line-height: 1.08;
  @media (max-width: 640px) {
    margin-top: clamp(26px, 8svh, 72px);
    color: var(--eclesia-primary);
    text-align: center;
    letter-spacing: normal;
    font-weight: 700;
    text-wrap: balance;
  }
`;

export const Description = styled.p`
  margin: 12px 0 26px;
  color: #56657b;
  font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 400;
  line-height: 1.6;
  @media (max-width: 640px) {
    max-width: 32ch;
    color: #192a49;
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
  border: 1px solid ${({ $invalid }) => ($invalid ? "#f57e77" : "#cad3e3")};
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
    color: #566680;
    @media (max-width: 640px) { color: #495b75; }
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
  &:focus-visible {
    outline: 3px solid #415ba526;
    outline-offset: 1px;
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
  color: #576a8c;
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
  box-shadow: 0 6px 14px -5px #415ba555;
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
  ${Title} + & {
    margin-top: 20px;
  }

  border: 1px solid ${({ $success }) => ($success ? "#bfe8d4" : "#ffd0ce")};
  border-radius: 6px;
  background: ${({ $success }) => ($success ? "#edf9f3" : "#fff4f3")};
  color: ${({ $success }) => ($success ? "#267c5b" : "#b5423c")};
  padding: ${({ $success }) => ($success ? "14px 16px" : "12px 14px")};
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

export const DesktopDescription = styled.span`
  @media (max-width: 640px) { display: none; }
`;

export const MobileDescription = styled.span`
  display: none;
  @media (max-width: 640px) { display: inline; }
`;

export const EntryPanel = styled(FormPanel)`
  @media (max-width: 640px) {
    --eclesia-font-size-adjustment: 0px;
    font-family: "Poppins", sans-serif;
    &:not(:has(${Alert}, ${SwitchText})) {
      background-size: auto var(--auth-top-arc), auto var(--auth-bottom-arc);
    }

    ${FormContent} {
      padding: max(clamp(36px, 10.5svh, 97px), env(safe-area-inset-top))
        max(clamp(20px, 7.5vw, 32px), env(safe-area-inset-right))
        max(32px, env(safe-area-inset-bottom))
        max(clamp(20px, 7.5vw, 32px), env(safe-area-inset-left));
    }

    ${Title} {
      margin: 0;
      font-size: calc(30px + var(--eclesia-font-size-adjustment, 0px));
      letter-spacing: normal;
      line-height: 1.5;
    }

    ${Description} {
      max-width: 228px;
      margin: clamp(12px, 2.8svh, 26px) auto clamp(30px, 8svh, 74px);
      font-size: calc(20px + var(--eclesia-font-size-adjustment, 0px));
      font-weight: 600;
      line-height: 1.5;
    }

    ${Form}, ${LoginSkeletonForm} { gap: clamp(18px, 3.2svh, 30px); }
    ${Field}, ${PasswordGroup} { position: relative; }
    ${Label} {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    ${Input} {
      min-height: 62px;
      padding-inline-start: 18px;
      border-color: #d8dbe4;
      border-radius: 10px !important;
      background: #f1f4fc;
      font-family: inherit;
      font-weight: 400;
      &:focus { background: #f1f4fc; }
    }

    ${Form}:not(:focus-within) ${Input}[data-entry-start]:placeholder-shown,
    ${Input}:focus {
      border: 2px solid var(--eclesia-primary);
      padding-inline-start: 17px;
    }

    ${PasswordGroup} { row-gap: 12px; }
    ${FieldLink} { font-size: 14px; font-weight: 600; }
    ${Submit} {
      min-height: 60px;
      margin: 0;
      border-radius: 10px;
      font-family: inherit;
      font-size: 20px;
      font-weight: 600;
      box-shadow: 0 7px 15px -5px rgb(65 91 165 / 32%);
    }

    ${SwitchText} a {
      display: inline-flex;
      min-height: 44px;
      align-items: center;
      color: #343434;
      font-size: 14px;
      font-weight: 400;
    }

    ${LoginSkeletonForm} ${InputWrap} > span { height: 62px; }
    ${LoginSkeletonForm} > ${LoginSkeletonLine} { height: 60px; margin: 0; }
  }
`;

export const LoginPanel = styled(EntryPanel)`
  @media (max-width: 640px) {
    ${FormContent} { padding-top: max(clamp(36px, 10.5svh, 97px), calc(env(safe-area-inset-top) + 36px)); }
    ${LoginCard} { position: relative; }
    @media (max-height: 700px) {
      ${FormContent} { padding-top: max(44px, env(safe-area-inset-top)); padding-bottom: max(16px, env(safe-area-inset-bottom)); }
      ${Description} { margin-block: 8px 20px; }
      ${Form}, ${LoginSkeletonForm} { gap: 16px; }
      ${Input}, ${Submit} { min-height: 50px; }
      ${LoginSkeletonForm} ${InputWrap} > span,
      ${LoginSkeletonForm} > ${LoginSkeletonLine} { height: 50px; }
    }
    ${MobileSignature} {
      position: absolute;
      inset-inline: 0;
      bottom: calc(100% + 10px);
    }
  }
`;

export const RegistrationPanel = styled(EntryPanel)`
  ${SwitchText} ${LoginSkeletonLine} { margin-inline: auto; }

  @media (max-width: 640px) {
    ${Description} {
      max-width: 32ch;
      margin: 6px auto clamp(22px, 5.2svh, 48px);
      font-size: 14px;
      font-weight: 400;
    }

    ${CheckRow} {
      align-items: center;
      min-height: 44px;
      font-size: 13px;
      font-weight: 400;
      input { flex-shrink: 0; margin: 0; }
    }

    ${SwitchText}[aria-hidden] { min-height: 44px; align-items: center; }
  }
`;

export const VisualPanel = styled.aside`
  position: relative;
  display: block;
  min-width: 0;
  height: 100%;
  overflow: hidden;
  color: #fff;
  background:
    url("/identidade/v1-1/login/painel-superior.svg") right top / 58.6% clamp(0px, 50% - 126px, 30%) no-repeat,
    url("/identidade/v1-1/login/painel-inferior.svg") left bottom / 67.6% clamp(0px, 50% - 219px, 22.5%) no-repeat,
    var(--eclesia-primary);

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
  display: flex;
  align-items: center;
  height: 48.5px;

  &::before {
    content: "";
    width: 52px;
    height: 52px;
    margin-left: -1px;
    background: url("/identidade/v1-1/marca/eklesias-b3-branco.svg") center / contain no-repeat;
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
  border: 1px solid #ffffff5e;
  border-radius: 6px;
  background: #ffffff12;
  padding: 9px 13px;
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;
`;

export const VisualTitle = styled.h2`
  text-wrap: balance;
  max-width: 730px;
  margin: 22px 0 30px;
  font-size: clamp(calc(36px + var(--eclesia-font-size-adjustment, 0px)), 4.2vw, calc(58px + var(--eclesia-font-size-adjustment, 0px)));
  font-weight: 650;
  letter-spacing: -0.032em;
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
  background: #fff;
  box-shadow: 0 8px 22px -8px #101d3a35;

  li {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    color: #1f3158;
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
