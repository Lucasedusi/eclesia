import styled from "styled-components";
import { Modal } from "@/components/ui/modal";
import { Body, CloseButton, Footer, Header, Title, TitleArea } from "@/components/ui/modal.styles";

export const MemberPanel = styled(Modal)`
  height: min(860px, calc(100dvh - 40px));
  ${Body} { flex: 1; }
  @media (max-width: 850px) {
    div:has(> &) { width: 100dvw; height: 100dvh; padding: 0; overflow: hidden; animation: none; }
    && {
      position: fixed; inset: 0;
      width: 100dvw; max-width: none; height: 100dvh; max-height: 100dvh;
      padding: env(safe-area-inset-top) max(16px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
      border-radius: 0;
      animation: none;
    }
    ${Header} {
      position: relative; z-index: 1;
      display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px;
      align-items: center; gap: 4px; padding-block: 8px; border-bottom: 1px solid #e1e6ef;
    }
    ${TitleArea} { grid-area: 1 / 2; text-align: center; }
    ${Title} { font-size: 16px; }
    ${CloseButton} { grid-area: 1 / 1; margin: 0; width: 44px; height: 44px; }
    .member-section-menu { grid-area: 1 / 3; position: relative; }
    .member-section-menu button { color: #344054; cursor: pointer; }
    .member-section-menu > button, .member-section-menu > div > button {
      display: grid; place-items: center; width: 44px; height: 44px; border-radius: 8px;
    }
    .member-section-menu button:disabled { opacity: .45; }
    .member-section-menu nav:not([hidden]) {
      position: absolute; inset: calc(100% + 4px) 0 auto auto;
      display: grid; width: min(224px, calc(100vw - 32px)); padding: 4px;
      max-height: calc(100dvh - 84px - env(safe-area-inset-top)); overflow-y: auto;
      border: 1px solid #e1e6ef; border-radius: 12px; background: white;
      box-shadow: 0 6px 20px rgb(31 47 75 / 14%);
    }
    .member-section-menu nav button {
      display: flex; align-items: center; gap: 10px; padding-inline: 12px;
      min-height: 44px; font-size: 14px; border-radius: 8px;
    }
    .member-section-menu nav button[aria-current] { background: #eef2fb; color: var(--eclesia-primary); }
    ${Body} { margin-top: 0; padding-block: 16px; overscroll-behavior: contain; }
    ${Body} > nav[aria-label="Seções da ficha"] { display: none; }
    ${Footer} { margin-top: 0; padding-top: 12px; border-top: 1px solid #e1e6ef; }
  }
`;

export const FooterActions = styled.div`
  display: flex; align-items: center; justify-content: flex-end; gap: 8px;
  @media (max-width: 850px) {
    width: 100%;
    a { width: 100%; min-height: 48px; justify-content: center; }
  }
`;

export const HeaderCard = styled.section`@media (max-width: 850px) { margin-bottom: 16px; } display: flex; align-items: center; justify-content: space-between; gap: 16px; border: 1px solid #e8ebf0; border-radius: 6px; background: linear-gradient(135deg, #f7f9ff, #fff); padding: 16px;`;
export const Identity = styled.div`
  @media (max-width: 850px) {
    min-width: 0;
    > span { flex-shrink: 0; }
    && h3 { font-size: 13px; overflow-wrap: anywhere; }
  }
display: flex; align-items: center; gap: 13px; > span { display: grid; width: 48px; height: 48px; place-items: center; border-radius: 6px; background: #415ba5; color: #fff; font-weight: 700; } h3 { margin: 0; color: #101828; font-size: calc(16px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 700; } p { margin: 4px 0 0; color: #667085; font-size: calc(10px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 500; }`;
