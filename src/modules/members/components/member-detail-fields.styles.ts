import styled from "styled-components";

export const Section = styled.section`display: grid; gap: 18px; h4 { margin: 2px 0 0; color: #101828; font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 700; }`;

export const Grid = styled.dl`display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 0; @media (max-width: 780px) { grid-template-columns: 1fr 1fr; } @media (max-width: 520px) { grid-template-columns: 1fr; }`;

export const Field = styled.div`border: 1px solid #e8ebf0; border-radius: 6px; background: #fbfcfd; padding: 11px 12px; dt { color: #98a2b3; font-size: calc(8px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 700; text-transform: uppercase; } dd { margin: 4px 0 0; color: #344054; font-size: calc(11px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 600; line-height: 1.45; word-break: break-word; }`;

export const Divider = styled.hr`width: 100%; height: 1px; border: 0; background: #edf0f4; margin: 10px 0;`;
