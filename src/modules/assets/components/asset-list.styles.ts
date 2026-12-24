"use client";

import styled from "styled-components";
import { MobileMeta, PrimaryCell, Stats, Table } from "@/modules/organization/components/organization.styles";

export const Summary = styled(Stats)`
  article > div { min-width: 0; overflow-wrap: anywhere; }
  @media (min-width: 701px) {
    grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(310px, 1fr);
  }
  @media (max-width: 700px) {
    article:last-child { grid-column: 1 / -1; }
  }
`;

export const Identity = styled(PrimaryCell)`
  min-width: 0;
  overflow-wrap: anywhere;
  svg { flex: none; color: ${({ theme }) => theme.colors.brand.primary}; }
  small { color: ${({ theme }) => theme.colors.text.muted}; }
`;

export const AssetTable = styled(Table)`
  th, td { overflow-wrap: anywhere; }
  th:nth-child(4), td:nth-child(4), th:nth-child(5), td:nth-child(5) { text-align: right; }
  td:first-child { width: 26%; }
  td:nth-child(3) { width: 21%; }
  td:nth-child(5) strong { color: ${({ theme }) => theme.colors.text.body}; font-variant-numeric: tabular-nums; }
  td:last-child { width: 1%; }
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
