"use client";

import styled, { keyframes } from "styled-components";

const headerActionSpin = keyframes`
  to { transform: rotate(360deg); }
`;

export const HeaderRoot = styled.header`
  position: sticky;
  top: 0;
  z-index: 30;
  background: #ffffff;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border.soft};

  @media (max-width: 1023px) {
    background: var(--mobile-header-gradient);
    border-bottom: 0;
    summary:focus-visible { outline: 2px solid white; outline-offset: 2px; }
  }
`;

export const HeaderInner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 28px;

  @media (max-width: 1023px) {
    padding: calc(12px + env(safe-area-inset-top, 0px)) clamp(16px, 3vw, 24px) 12px;
    min-height: calc(76px + env(safe-area-inset-top, 0px));
    padding-left: max(clamp(16px, 3vw, 24px), env(safe-area-inset-left));
    padding-right: max(clamp(16px, 3vw, 24px), env(safe-area-inset-right));
  }
`;

export const HeaderLeft = styled.div`
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  @media (max-width: 1023px) { display: none; }
`;

export const Greeting = styled.p`
  margin: 0;
  color: #667085;
  font-size: calc(14px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 400;
  line-height: 1;

  strong {
    color: #667085;
    font-weight: 700;
  }

  @media (max-width: 640px) {
    display: none;
  }
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 1023px) {
    width: 100%;
    [data-profile-menu] { min-width: 0; }
    [data-profile-menu] > div { left: 0; right: auto; max-width: calc(100vw - 32px); }
  }
`;

export const MemberSearchButton = styled.button`
  display: none;

  @media (max-width: 1023px) {
    display: grid;
    place-items: center;
    flex: 0 0 44px;
    height: 44px;
    margin-left: auto;
    border-radius: var(--radius-control);
    background: rgb(255 255 255 / 12%);
    color: white;
    cursor: pointer;
    &:active { background: rgb(255 255 255 / 22%); }
    &:focus-visible { outline: 2px solid white; outline-offset: 2px; }
  }
`;

export const UserArea = styled.div`
  margin-left: 4px;
  padding-left: 12px;
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 1023px) {
    display: none;
  }
`;

export const UserMeta = styled.div`
  text-align: right;
  line-height: 1.1;

  @media (max-width: 767px) {
    display: none;
  }
`;

export const UserName = styled.p`
  margin: 0;
  color: #212b36;
  font-size: calc(13px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 500;
`;

export const UserRole = styled.p`
  margin: 3px 0 0;
  color: #637381;
  font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 400;
`;

export const UserAvatar = styled.div`
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: ${({ theme }) => theme.radius.full};
  color: ${({ theme }) => theme.colors.sidebar.background};
  background: #ffce34;
  box-shadow: 0 0 0 4px #f2f4f7;
  font-size: calc(13px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;
`;

export const MobileIdentity = styled.span`
  display: none;

  @media (max-width: 1023px) {
    display: flex;
    align-items: center;
    gap: 12px;
    > span { min-width: 0; }
    small, strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    small { color: #e0e9fb; font-size: 11px; line-height: 16px; }
    strong { color: white; font-size: 14px; line-height: 22px; font-weight: 650; }
  }
`;

export const MobileAvatar = styled.span`
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  color: var(--eclesia-primary-hover);
  background: #edf1fb;
  box-shadow: 0 0 0 2px rgb(255 255 255 / 28%);
  font-size: 15px;
  font-weight: 650;
  img { width: 100%; height: 100%; object-fit: cover; }
`;

export const UserMenu = styled.details`
  position: relative;

  > summary { cursor: pointer; list-style: none; }
  > summary::-webkit-details-marker { display: none; }
  &[open] > summary .lucide-chevron-down { transform: rotate(180deg); }

`;

export const UserDropdown = styled.div`
  position: absolute;
  top: calc(100% + 13px);
  right: 0;
  z-index: 80;
  width: 290px;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border.soft};
  border-radius: 6px;
  background: #fff;
  padding: 9px;
  box-shadow: 0 20px 55px rgba(16, 24, 40, 0.16);
`;

export const DropdownIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: 11px;
  border-bottom: 1px solid #edf0f4;
  padding: 9px 9px 14px;

  > div:last-child { min-width: 0; }
  strong { display: block; overflow: hidden; color: #344054; font-size: calc(12px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
  span { display: block; overflow: hidden; margin-top: 3px; color: #98a2b3; font-size: calc(10px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
`;

export const DropdownItem = styled.a`
  @media (max-width: 1023px) { &[data-desktop-only] { display: none; } }
  display: flex;
  min-height: 42px;
  align-items: center;
  gap: 10px;
  border-radius: 6px;
  color: #475467;
  padding: 0 10px;
  font-size: calc(11px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 600;

  &:hover { background: #f6f8fc; color: ${({ theme }) => theme.colors.brand.primary}; }
`;

export const ChurchList = styled.div`
  border-top: 1px solid #edf0f4;
  border-bottom: 1px solid #edf0f4;
  padding: 9px 0;

  > span { display: flex; align-items: center; gap: 7px; padding: 5px 10px 8px; color: #98a2b3; font-size: calc(9px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 700; text-transform: uppercase; }
  button { display: flex; width: 100%; align-items: center; gap: 7px; border: 0; border-radius: 6px; background: transparent; color: #475467; padding: 8px 10px; text-align: left; font-size: calc(10px + var(--eclesia-font-size-adjustment, 0px)); font-weight: 600; }
  button:hover, button[data-active="true"] { background: #eef2ff; color: ${({ theme }) => theme.colors.brand.primary}; }
  button:disabled { cursor: wait; opacity: .72; }
  button[data-loading="true"] svg { width: 13px; height: 13px; animation: ${headerActionSpin} 720ms linear infinite; }
`;

export const LogoutButton = styled.button`
  display: flex;
  width: 100%;
  min-height: 42px;
  align-items: center;
  gap: 10px;
  margin-top: 5px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #b5423c;
  padding: 0 10px;
  font-size: calc(11px + var(--eclesia-font-size-adjustment, 0px));
  font-weight: 700;

  &:hover { background: #fff0ef; }
  &:disabled { cursor: wait; opacity: .72; }
  &[data-loading="true"] svg { animation: ${headerActionSpin} 720ms linear infinite; }
`;
