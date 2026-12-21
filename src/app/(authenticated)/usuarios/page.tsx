import type { Metadata } from "next";
import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import { Suspense } from "react";
import { Clock3 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { UserDirectory } from "@/modules/users/components/user-management";
import { UserLoadingStatus } from "@/modules/users/components/user-loading-status";
import { AccessStats, UserWorkspace } from "@/modules/users/components/user-access-stats";
import { InvitationForm, InvitationList } from "@/modules/users/components/user-invitations";
import * as S from "@/modules/users/components/user-management.styles";
import { getAccessTotals, getInitialAccessPage } from "@/modules/users/services/user-directory.service";
import { getPendingInvitations, getUserCongregations } from "@/modules/users/services/user-management.service";

export const metadata: Metadata = { title: "Usuários" };

async function Directory({ context }: { context: AuthContext }) {
  const initial = await getInitialAccessPage(context.church.id).catch(() => null);
  return <>
    {initial && <AdministrativeReady screen="users" />}
    <UserDirectory initial={initial} canUpdate={context.permissions.includes(PERMISSIONS.usersUpdateAccess)}
      canManage={context.permissions.includes(PERMISSIONS.usersManagePermissions)} canFinance={context.permissions.includes(PERMISSIONS.financeSettings)} />
  </>;
}

async function Totals({ churchId }: { churchId: string }) {
  return <AccessStats initial={await getInitialAccessPage(churchId).then(initial => getAccessTotals(churchId, initial)).catch(() => null)} />;
}

async function InviteCounter({ churchId }: { churchId: string }) {
  const data = await getPendingInvitations(churchId, 1).catch(() => null);
  return <>{data?.total ?? "—"}</>;
}

async function Pending({ churchId, canInvite }: { churchId: string; canInvite: boolean }) {
  const data = await getPendingInvitations(churchId, 1).catch(() => null);
  return data ? <InvitationList initial={data} canInvite={canInvite} /> : <S.Alert>Não foi possível carregar os convites pendentes.</S.Alert>;
}

async function Invite({ churchId }: { churchId: string }) {
  const congregations = await getUserCongregations(churchId).catch(() => null);
  return congregations ? <InvitationForm congregations={congregations} /> : <S.Alert>Não foi possível carregar as congregações para o convite.</S.Alert>;
}

export default async function UsersPage() {
  const context = await requireAccessContext(PERMISSIONS.usersView);
  const churchId = context.church.id;
  const canInvite = context.permissions.includes(PERMISSIONS.usersInvite);
  return <>
    <PageHeader title="Usuários e permissões" subtitle="Controle quem pode acessar a igreja e quais dados cada pessoa pode visualizar ou alterar." badge="Segurança" />
    <UserWorkspace key={[context.access.id, ...context.permissions].join(":")}>
      <S.Layout>
        <S.Stats>
          <Suspense fallback={<AccessStats initial={null} />}><Totals churchId={churchId} /></Suspense>
          <S.Stat><span><Clock3 size={20} /></span><div><strong><Suspense fallback="…"><InviteCounter churchId={churchId} /></Suspense></strong><small>convites pendentes</small></div></S.Stat>
        </S.Stats>
        <S.Grid>
          <S.Card><S.CardHeader><div><h2>Usuários e acessos</h2><p>Gerencie papel, escopo, situação e permissões individuais.</p></div></S.CardHeader><S.CardBody>
            <Suspense fallback={<UserLoadingStatus>Carregando usuários…</UserLoadingStatus>}><Directory context={context} /></Suspense>
          </S.CardBody></S.Card>
          <div style={{ display: "grid", gap: 20 }}>
            {canInvite && <S.Card><S.CardHeader><div><h2>Convidar usuário</h2><p>O link seguro expira automaticamente em sete dias.</p></div></S.CardHeader><S.CardBody>
              <Suspense fallback={<S.Empty role="status">Carregando formulário…</S.Empty>}><Invite churchId={churchId} /></Suspense>
            </S.CardBody></S.Card>}
            <S.Card><S.CardHeader><div><h2>Convites pendentes</h2><p>Reenvie ou cancele convites ainda não aceitos.</p></div></S.CardHeader><S.CardBody>
              <Suspense fallback={<S.Empty role="status">Carregando convites…</S.Empty>}><Pending churchId={churchId} canInvite={canInvite} /></Suspense>
            </S.CardBody></S.Card>
          </div>
        </S.Grid>
      </S.Layout>
    </UserWorkspace>
  </>;
}
