import { administrativeRoutes } from "./administrative-routes";

const pages = new Set([
  ...Object.keys(administrativeRoutes),
  "/acesso-indisponivel", "/acesso-negado", "/aguardando-liberacao", "/cadastro",
  "/design-system", "/estrutura-eclesiastica", "/eventos/novo", "/login",
  "/membros/aniversariantes", "/membros/cargos", "/membros/importar", "/membros/novo",
  "/onboarding", "/perfil", "/recuperar-senha", "/recuperar-senha/confirmar",
  "/redefinir-senha", "/supabase-test",
  "/financeiro", "/financeiro/caixas", "/financeiro/configuracoes", "/financeiro/contabilidade",
  "/financeiro/contas-a-pagar", "/financeiro/demonstrativos", "/financeiro/fluxo-de-caixa",
  "/financeiro/lancamentos", "/financeiro/lancamentos/importacoes", "/financeiro/relatorios",
  "/financeiro/relatorios/entregas",
]);

// Only literal labels can cross the telemetry boundary. Never copy a matched segment.
const dynamicPages: [RegExp, string][] = [
  [/^\/convite\/[^/]+$/, "/convite/[token]"],
  [/^\/comprovante\/[^/]+$/, "/comprovante/[token]"],
  [/^\/verificar\/membro\/[^/]+$/, "/verificar/membro/[token]"],
  [/^\/verificar\/caravana\/[^/]+$/, "/verificar/caravana/[token]"],
  [/^\/membros\/[^/]+\/editar$/, "/membros/[memberId]/editar"],
  [/^\/eventos\/[^/]+$/, "/eventos/[eventId]"],
  [/^\/eventos\/[^/]+\/editar$/, "/eventos/[eventId]/editar"],
  [/^\/eventos\/[^/]+\/check-in$/, "/eventos/[eventId]/check-in"],
  [/^\/inscricoes\/[^/]+\/[^/]+$/, "/inscricoes/[publicCode]/[slug]"],
  [/^\/inscricoes\/[^/]+\/[^/]+\/acompanhar$/, "/inscricoes/[publicCode]/[slug]/acompanhar"],
  [/^\/inscricoes\/[^/]+\/[^/]+\/caravana$/, "/inscricoes/[publicCode]/[slug]/caravana"],
  [/^\/financeiro\/comprovantes\/[^/]+$/, "/financeiro/comprovantes/[receiptId]"],
  [/^\/financeiro\/demonstrativos\/[^/]+$/, "/financeiro/demonstrativos/[versionId]"],
  [/^\/financeiro\/lancamentos\/importacoes\/[^/]+$/, "/financeiro/lancamentos/importacoes/[id]"],
];

export function telemetryRoute(route: string): string | null {
  const [pathname] = route.split(/[?#]/, 1);
  if (pages.has(pathname)) return pathname;
  return dynamicPages.find(([pattern]) => pattern.test(pathname))?.[1] ?? null;
}
