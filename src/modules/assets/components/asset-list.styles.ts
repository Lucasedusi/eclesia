"use client";

import styled from "styled-components";
import { HeaderActions as PanelActions, MobileMeta, PrimaryCell, Search, Stats, Table } from "@/modules/organization/components/organization.styles";

export const Summary = styled(Stats)`
  article > div { min-width: 0; overflow-wrap: anywhere; }
  @media (min-width: 701px) {
    grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(310px, 1fr);
  }
  @media (max-width: 700px) {
    article:last-child { grid-column: 1 / -1; }
  }
`;

export const HeaderActions = styled(PanelActions)`
  flex: none;
  @container (max-width: 750px) {
    button { padding-inline: 12px; }
  }
  @media (max-width: 620px) {
    width: 100%;
    button { flex: 1 1 auto; font-size: calc(13px + var(--eclesia-font-size-adjustment, 0px)); }
  }
`;

export const SearchField = styled(Search)`
  input { padding-right: 40px; }
  input::-webkit-search-cancel-button { display: none; }
`;

export const SearchButton = styled.button<{ $clear?: boolean }>`
  position: absolute;
  inset: ${({ $clear }) => $clear ? "0 0 0 auto" : "0 auto 0 0"};
  width: 39px;
  border-radius: 6px;
  cursor: pointer;
  &:focus-visible { outline: 2px solid ${({ theme }) => theme.colors.brand.primary}; }
  &:disabled { opacity: 0.55; cursor: default; }
  && svg { color: ${({ $clear, theme }) => $clear ? theme.colors.text.muted : theme.colors.brand.primary}; }
`;

export const Identity = styled(PrimaryCell)`
  min-width: 0;
  overflow-wrap: anywhere;
  svg { flex: none; color: ${({ theme }) => theme.colors.brand.primary}; }
  small { color: ${({ theme }) => theme.colors.text.muted}; }
`;

export const AssetTable = styled(Table)`
  th, td { overflow-wrap: anywhere; }
  th:first-child { width: 25%; }
  th:nth-child(2) { width: 16%; }
  th:nth-child(3) { width: 19%; }
  th:nth-child(4) { width: 9%; text-align: center; }
  td:nth-child(4) { text-align: center; }
  th:nth-child(5) { width: 16%; }
  th:nth-child(5), td:nth-child(5) { text-align: right; }
  td:nth-child(5) strong { color: ${({ theme }) => theme.colors.text.body}; font-variant-numeric: tabular-nums; }
  th:last-child, td:last-child { padding-left: clamp(30px, 3vw, 52px); }
  td:last-child button { flex: none; }

  @container (max-width: 850px) {
    th:not(:first-child):not(:last-child), td:not(:first-child):not(:last-child) { padding-inline: 9px; }
    th:nth-child(5), td:nth-child(5) { min-width: 124px; }
    th:last-child, td:last-child { padding-left: 36px; }
  }
`;

export const Estimate = styled.small`
  display: block;
  margin-top: 3px;
  font-size: calc(10px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 500;
  color: #92520d;
`;

export const Details = styled(MobileMeta)`
  dd { white-space: normal; overflow-wrap: anywhere; }
  dt { color: ${({ theme }) => theme.colors.text.muted}; }
  div:first-child { grid-column: 1 / -1; }
`;
