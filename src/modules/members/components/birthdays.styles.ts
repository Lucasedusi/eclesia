"use client";
import styled from "styled-components";
import { Tab, Tabs } from "@/modules/organization/components/organization.styles";
import { HeaderActionButton, MobileMeta as MemberMeta, Pagination as MemberPagination, PanelHeader, Toolbar } from "./members.styles";

export const Header = styled(PanelHeader)`
  align-items: center;
  flex-wrap: wrap;
  @media (min-width: 721px) {
    > div:first-child { flex: 1; min-width: 0; container-type: inline-size; }
    @container (max-width: 22rem) { p { min-height: 2lh; } }
  }
  @media (max-width: 720px) { align-items: stretch; }
  @media (max-width: 540px) {
    gap: 12px;
    p { min-height: 2lh; }
  }
`;

export const PeriodActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  @media (max-width: 540px) {
    display: grid;
    width: 100%;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px;
  }
`;

export const PeriodTabs = styled(Tabs)`
  && {
    margin: 0;
    padding: 3px;
    gap: 2px;
    box-shadow: none;
    @media (max-width: 540px) { width: 100%; }
  }
`;

export const PeriodTab = styled(Tab)`
  && {
    min-height: 40px;
    justify-content: center;
    padding: 0 12px;
    @media (max-width: 540px) { flex: 1; padding: 0 4px; }
    @media (max-width: 360px) { padding: 0 2px; }
  }
`;

export const ExportButton = styled(HeaderActionButton)`
  &:disabled { opacity: .55; cursor: default; }
  @media (max-width: 540px) {
    && { gap: 4px; padding: 0 7px; }
    .export-verb { display: none; }
  }
`;

export const Filters = styled(Toolbar)`
  && {
    display: flex;
    > div:first-child { flex: 1.5; min-width: 245px; container-type: inline-size; }
    > [data-picker] { flex: 1; min-width: 125px; }
    > button { flex: none; }
    @container (max-width: 300px) {
      label:has(small[role="status"]) input { padding-right: 145px; }
      label:has(small[role="status"] svg) input { padding-right: 64px; }
      small[role="status"] > span { position: absolute; clip-path: inset(50%); }
    }
    @media (max-width: 1100px) {
      display: grid;
      > div:first-child, > [data-picker] { min-width: 0; }
      grid-template-columns: repeat(2, minmax(0, 1fr));
      > div:first-child { grid-area: 1 / 1 / 2 / -1; margin-right: 53px; }
      > button { grid-area: 1 / 2 / 2 / -1; }
    }
    @media (max-width: 620px) {
      grid-template-columns: minmax(0, 1fr) 44px;
      > div:first-child { grid-column: 1; margin-right: 0; }
      > button { grid-column: 2; }
      > [data-picker] { grid-column: 1 / -1; }
    }
    @media (max-width: 360px) { padding-inline: 12px; }
  }
`;

export const Results = styled.div`
  scroll-margin-top: calc(80px + env(safe-area-inset-top));
`;

export const Pagination = styled(MemberPagination)`
  @media (max-width: 850px) {
    nav > * { min-height: 44px; }
  }
  @media (max-width: 540px) {
    flex-direction: column;
    padding-inline: 12px;
    nav { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
    nav > * { padding-inline: 4px; }
  }
`;

export const MobileMeta = styled(MemberMeta)`
  grid-template-columns: repeat(2, minmax(0, 1fr));
  overflow-wrap: anywhere;
  .contact { grid-column: 1 / -1; }
  .contact a { min-height: 44px; }
`;

export const Contact = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  color: ${({ theme }) => theme.colors.brand.primary};
  white-space: nowrap;
  &:hover, &:focus-visible { text-decoration: underline; }
`;
