"use client";

import {
  Building2,
  ChevronDown,
  LoaderCircle,
  LogOut,
  Search,
  Settings,
  UserRound,
} from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { logoutAction, switchAccessAction, switchChurchAction } from "@/modules/auth/actions/auth.actions";
import { formatPersonName, getInitials } from "@/utils/person-name";
import { LinkPendingIndicator } from "@/components/navigation/navigation-feedback";
import { ROLE_LABELS, type AuthContext } from "@/modules/auth/types/auth.types";
import * as S from "./app-header.styles";

const QuickSearch = dynamic(() => import("@/modules/members/components/member-quick-search"));

function MobileMemberSearch({ accessId }: { accessId: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return <>
    <S.MemberSearchButton ref={trigger} type="button" aria-haspopup="dialog" aria-label="Pesquisar membros"
      aria-expanded={open} onClick={() => setOpen(true)}>
      <Search size={23} strokeWidth={1.9} aria-hidden="true" />
    </S.MemberSearchButton>
    {open && <QuickSearch accessId={accessId} onClose={close} />}
  </>;
}

type HeaderMenuProps = {
  profile: Pick<AuthContext["profile"], "fullName" | "displayName" | "avatarUrl" | "email">;
  role: AuthContext["access"]["role"];
  churchId: string;
  currentAccessId: string;
  accessOptions: { id: string; name: string }[];
  churches: { id: string; name: string }[];
  showMemberSearch: boolean;
  showSettings: boolean;
};

function ChurchSwitchButton({ name, active }: { name: string; active: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      data-active={active}
      data-loading={pending}
      disabled={pending}
      aria-current={active ? "true" : undefined}
    >
      {pending ? <LoaderCircle aria-hidden="true" /> : null}
      <span>{pending ? `Abrindo ${name}...` : name}</span>
    </button>
  );
}

function LogoutButton() {
  const { pending } = useFormStatus();

  return (
    <S.LogoutButton
      type="submit"
      data-loading={pending}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? <LoaderCircle aria-hidden="true" /> : <LogOut size={16} />}
      {pending ? "Encerrando sessão..." : "Encerrar sessão"}
    </S.LogoutButton>
  );
}

export function HeaderMenu({ profile, role, churchId, currentAccessId, accessOptions, churches, showMemberSearch, showSettings }: HeaderMenuProps) {
  const initials = getInitials(profile.fullName);

  const firstName = formatPersonName((profile.fullName.trim() || profile.displayName).split(/\s+/)[0]);
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function openMenu() {
      return actions.current?.querySelector<HTMLDetailsElement>("details[open]");
    }
    function dismissOutside(event: Event) {
      const menu = openMenu();
      if (menu && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }
    function onKeyDown(event: KeyboardEvent) {
      const menu = openMenu();
      if (event.key === "Escape" && menu) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <S.HeaderRoot>
      <S.HeaderInner>
        <S.HeaderLeft>
          <S.Greeting>
            Paz do Senhor, <strong>{profile.displayName}</strong> 👋
          </S.Greeting>
        </S.HeaderLeft>

        <S.HeaderActions ref={actions}>
          <S.UserMenu data-profile-menu ref={(details) => () => details?.removeAttribute("open")}>
            <summary aria-label="Menu do perfil">
              <S.UserArea>
                <S.UserMeta>
                  <S.UserName>{profile.displayName}</S.UserName>
                  <S.UserRole>{ROLE_LABELS[role]}</S.UserRole>
                </S.UserMeta>

                <S.UserAvatar>{initials}</S.UserAvatar>
                <ChevronDown size={18} strokeWidth={1.8} color="#637381" />
              </S.UserArea>
              <S.MobileIdentity>
                <S.MobileAvatar>{profile.avatarUrl
                  ? <Image src={profile.avatarUrl} width={44} height={44} alt="" unoptimized />
                  : initials}</S.MobileAvatar>
                <span><strong>{firstName}</strong><small>{ROLE_LABELS[role].split(" ")[0]}</small></span>
              </S.MobileIdentity>
            </summary>

            <S.UserDropdown>
              <S.DropdownIdentity>
                <S.UserAvatar>{initials}</S.UserAvatar>
                <div><strong>{profile.fullName}</strong><span>{profile.email}</span></div>
              </S.DropdownIdentity>
              {role !== "ACCOUNTANT" && <S.DropdownItem href="/perfil"><UserRound size={16} /> Meu perfil <LinkPendingIndicator /></S.DropdownItem>}
              {showSettings && (
                <S.DropdownItem data-desktop-only href="/configuracoes">
                  <Settings size={16} aria-hidden="true" /> Configurações <LinkPendingIndicator />
                </S.DropdownItem>
              )}
              {accessOptions.length > 1 && (
                <S.ChurchList>
                  <span><Building2 size={14} /> Trocar vínculo</span>
                  {accessOptions.map(option => (
                    <form key={option.id} action={switchAccessAction}>
                      <input type="hidden" name="accessId" value={option.id} />
                      <ChurchSwitchButton name={option.name} active={option.id === currentAccessId} />
                    </form>
                  ))}
                </S.ChurchList>
              )}
              {churches.length > 1 ? (
                <S.ChurchList>
                  <span><Building2 size={14} /> Trocar igreja</span>
                  {churches.map((church) => (
                    <form key={church.id} action={switchChurchAction}>
                      <input type="hidden" name="churchId" value={church.id} />
                      <ChurchSwitchButton
                        name={church.name}
                        active={church.id === churchId}
                      />
                    </form>
                  ))}
                </S.ChurchList>
              ) : null}
              <form action={logoutAction}>
                <LogoutButton />
              </form>
            </S.UserDropdown>
          </S.UserMenu>
          {showMemberSearch && <MobileMemberSearch key={currentAccessId} accessId={currentAccessId} />}
        </S.HeaderActions>
      </S.HeaderInner>
    </S.HeaderRoot>
  );
}
