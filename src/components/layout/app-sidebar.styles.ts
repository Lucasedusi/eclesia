"use client";

import Link from "next/link";
import styled from "styled-components";
import { EklesiasSymbol } from "@/components/ui/eklesias-symbol";

export const SidebarRoot = styled.aside`
  width: var(--admin-sidebar-width);
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: ${({ theme }) => theme.colors.text.inverse};
  background: ${({ theme }) => theme.colors.sidebar.background};
  border-right: 1px solid ${({ theme }) => theme.colors.sidebar.divider};
  transition: width ${({ theme }) => theme.transitions.default};
`;

export const SidebarHeader = styled.div`
  --sidebar-toggle-size: 36px;
  position: relative;
  min-height: 104px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 24px;

  [data-admin-sidebar-collapsed] & {
    justify-content: center;
    padding: 0;
  }
`;

export const Brand = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
`;

export const BrandName = styled.h1`
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: #ffffff;
  font-size: calc(20px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
  [data-admin-sidebar-collapsed] & {
    position: absolute;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
  }
`;

export const BrandSymbol = styled(EklesiasSymbol)`
  [data-admin-sidebar-collapsed] & { width: 44px; height: 44px; }
`;

export const CollapseButton = styled.button`
  position: absolute;
  right: 0;
  z-index: 20;
  width: var(--sidebar-toggle-size);
  height: var(--sidebar-toggle-size);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.62);
  background: transparent;
  box-shadow: none;
  cursor: pointer;
  transition:
    color ${({ theme }) => theme.transitions.fast},
    opacity ${({ theme }) => theme.transitions.fast};

  &:hover {
    color: #ffffff;
  }

  &:active {
    opacity: 0.72;
  }

  &:focus-visible {
    outline: 2px solid rgba(142, 160, 242, 0.8);
    outline-offset: 2px;
  }

  [data-admin-sidebar-collapsed] & {
    width: 24px;
    height: 52px;

    &:focus-visible {
      outline-offset: -2px;
    }
  }
`;

export const SidebarScrollArea = styled.div`
  flex: 1;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

export const NavList = styled.nav<{ $secondary?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 0 24px;
  [data-admin-sidebar-collapsed] & { padding: ${({ $secondary }) => $secondary ? "0" : "16px 0 0"}; }
`;

export const NavDivider = styled.div`
  width: 100%;
  height: 1px;
  margin: 40px 0;
  background: ${({ theme }) => theme.colors.sidebar.divider};
`;

export const NavItem = styled(Link)<{ $active: boolean }>`
  position: relative;
  min-width: 0;
  height: 44px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 16px;
  padding: 0 16px;
  [data-admin-sidebar-collapsed] & {
    height: 52px;
    width: 52px;
    margin: 0 auto;
    padding: 0;
    justify-content: center;
  }
  [data-admin-sidebar-collapsed] & .app-link-pending { display: none; }
  border-radius: 6px;
  color: ${({ $active, theme }) =>
    $active ? theme.colors.sidebar.itemHover : theme.colors.sidebar.item};
  background: ${({ $active, theme }) =>
    $active ? theme.colors.sidebar.hoverBackground : "transparent"};
  font-size: calc(15px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 400;
  line-height: 1;
  text-decoration: none;
  transition:
    color ${({ theme }) => theme.transitions.fast},
    background ${({ theme }) => theme.transitions.fast},
    transform ${({ theme }) => theme.transitions.fast};

  svg {
    color: currentColor;
    transition: color ${({ theme }) => theme.transitions.fast};
  }

  &:hover {
    color: ${({ theme }) => theme.colors.sidebar.itemHover};
    background: ${({ theme }) => theme.colors.sidebar.hoverBackground};
  }

  &:active {
    transform: translateY(1px);
  }
`;

export const IconSlot = styled.span`
  position: relative;
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
`;

export const NavLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  [data-admin-sidebar-collapsed] & { display: none; }
`;

export const Tooltip = styled.span`
  position: absolute;
  left: calc(100% + 14px);
  z-index: 50;
  padding: 8px 12px;
  border-radius: 6px;
  color: #ffffff;
  background: ${({ theme }) => theme.colors.sidebar.background};
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.28);
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: inherit;
  line-height: 1;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transform: translateX(-4px);
  transition:
    opacity ${({ theme }) => theme.transitions.fast},
    transform ${({ theme }) => theme.transitions.fast};

  ${NavItem}:hover & {
    opacity: 1;
    transform: translateX(0);
  }
`;

export const SidebarFooter = styled.footer`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.sidebar.divider};
  padding: 24px;
  color: ${({ theme }) => theme.colors.sidebar.item};
  font-size: calc(11px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;

  [data-admin-sidebar-collapsed] & {
    padding-inline: 8px;
    justify-content: center;
  }
  [data-admin-sidebar-collapsed] & > span {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

export const FooterLogout = styled.button`
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 0;
  border-radius: 6px;
  color: ${({ theme }) => theme.colors.sidebar.item};
  background: transparent;
  cursor: pointer;
  &:hover, &:focus-visible { color: white; background: ${({ theme }) => theme.colors.sidebar.hoverBackground}; }
  &:disabled { opacity: .65; cursor: wait; }
`;
