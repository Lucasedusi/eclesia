"use client";

import styled, { css, keyframes } from "styled-components";

export type StyledToastVariant = "success" | "danger" | "warning" | "neutral";

type ToastRootProps = {
  $variant: StyledToastVariant;
  $filled: boolean;
};

const toastBackground = {
  success: css`
    background: ${({ theme }) => theme.colors.state.success};
  `,
  danger: css`
    background: ${({ theme }) => theme.colors.state.dangerGradient};
  `,
  warning: css`
    background: ${({ theme }) => theme.colors.state.warning};
  `,
  neutral: css`
    background: ${({ theme }) => theme.colors.brand.primary};
  `,
};

const mobileBackground = {
  success: "#0d694d",
  danger: "#bc203e",
  warning: "#8c4b00",
  neutral: "#0958a8",
} satisfies Record<StyledToastVariant, string>;

const countdown = keyframes`
  to { transform: scaleX(0); }
`;

const toastIn = keyframes`
  from {
    opacity: 0;
    transform: translate3d(18px, -4px, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
`;

export const Viewport = styled.div`
  &.public-flow-toast-viewport {
    --eclesia-font-size-adjustment: 0px;
  }

  position: fixed;
  z-index: 1200;
  top: 20px;
  right: 20px;
  display: grid;
  width: min(400px, calc(100vw - 40px));
  gap: 12px;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }

  @media (max-width: 850px) {
    top: auto;
    bottom: calc(12px + env(safe-area-inset-bottom));
    right: 12px;
    left: 12px;
    width: auto;
  }
`;

export const ToastRoot = styled.div<ToastRootProps>`
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) 28px;
  align-items: start;
  width: 100%;
  column-gap: 10px;
  overflow: hidden;
  border: 0;
  border-radius: 6px;
  padding: 14px;
  color: ${({ theme, $variant }) =>
    $variant === "warning"
      ? theme.colors.text.title
      : theme.colors.text.inverse};
  box-shadow: 0 18px 48px rgba(16, 24, 40, 0.2);
  ${({ $variant }) => toastBackground[$variant]}
  animation: ${toastIn} 180ms cubic-bezier(0.22, 1, 0.36, 1) both;

  @media (max-width: 850px) {
    position: relative;
    grid-template-columns: 22px minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 10px;
    min-height: 56px;
    padding: 12px 10px 14px 14px;
    border-radius: 9px;
    background: ${({ $variant }) => mobileBackground[$variant]};
    color: ${({ theme }) => theme.colors.text.inverse};
    box-shadow: 0 10px 28px rgba(16, 24, 40, 0.16);
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const IconSlot = styled.span<ToastRootProps>`
  display: grid;
  grid-column: 1;
  grid-row: 1;
  align-self: center;
  width: 22px;
  height: 22px;
  place-items: center;
  flex-shrink: 0;
  color: currentColor;

  svg {
    width: 19px;
    height: 19px;
    stroke-width: 2;
  }
`;

export const CloseButton = styled.button`
  display: inline-flex;
  grid-column: 3;
  grid-row: 1;
  align-self: start;
  justify-self: end;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: currentColor;
  cursor: pointer;
  opacity: 0.72;
  margin: -4px -4px 0 0;
  border-radius: 6px;
  padding: 5px;
  transition:
    background ${({ theme }) => theme.transitions.fast},
    opacity ${({ theme }) => theme.transitions.fast};

  &:hover {
    background: rgba(255, 255, 255, 0.16);
    opacity: 1;
  }

  svg {
    width: 18px;
    height: 18px;
    stroke-width: 1.8;
  }

  @media (max-width: 850px) {
    grid-row: 1 / -1;
    align-self: center;
    padding: 0;
    width: 44px;
    height: 44px;
    margin: -6px 0;
    opacity: 1;
  }
`;

export const ProgressTrack = styled.div`
  display: none;

  @media (max-width: 850px) and (prefers-reduced-motion: no-preference) {
    position: absolute;
    display: block;
    inset: auto 0 0;
    height: 4px;
    background: rgb(255 255 255 / 24%);
    pointer-events: none;
  }
`;

export const Progress = styled.span`
  display: block;
  height: 100%;
  background: rgb(255 255 255 / 72%);
  transform-origin: left;
  animation: ${countdown} linear forwards;
`;

export const ToastContent = styled.div`
  display: contents;
`;

export const ToastTitle = styled.p`
  grid-column: 2;
  grid-row: 1;
  align-self: center;
  min-width: 0;
  margin: 0;
  font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.35;

  @media (max-width: 850px) {
    font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
    overflow-wrap: anywhere;
  }
`;

export const ToastDescription = styled.p`
  grid-column: 1 / -1;
  grid-row: 2;
  margin: 12px -14px -1px;
  border-top: 1px solid rgba(255, 255, 255, 0.22);
  padding: 12px 14px 0;
  font-size: calc(13px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 500;
  line-height: 1.5;
  opacity: 0.94;

  @media (max-width: 850px) {
    grid-column: 2;
    grid-row: 2;
    margin: 2px 0 0;
    border-top: 0;
    padding: 0;
    color: inherit;
    font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
    font-weight: 500;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
`;
