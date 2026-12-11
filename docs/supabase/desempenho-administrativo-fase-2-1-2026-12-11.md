# Desempenho administrativo na fase 2.1

Verificação de 11 de dezembro de 2026. A versão de referência é `912d49b` de `staging`. A carga foi executada em um ambiente local descartável, com o Next.js compilado em modo de produção e um Supabase separado. O cenário usa 40 contas administrativas com sessões distintas, 3.500 membros fictícios ativos, duas regionais, dez congregações e 25 cargos. Todos os administradores têm acesso ao campo inteiro. Os cenários funcionais de permissão usam uma base menor com outros perfis.

## O que mudou no Dashboard

- Indicadores e aniversariantes continuam independentes e carregam em paralelo. Uma falha em um painel preserva o outro. A troca de período continua consultando apenas os aniversariantes.
- O banco resolve as permissões do vínculo selecionado em conjunto. A nova função `get_dashboard_birthday_page` valida o acesso e consulta o total e até 20 aniversariantes no mesmo pedido. Também atende semanas que atravessam o ano. O caminho de leitura inicial após a validação da identidade passou de quatro chamadas para três, contando contexto de acesso, indicadores e aniversariantes.
- As leituras do Dashboard e do contexto reutilizam o cliente Supabase na mesma renderização. Cada requisição verifica o token e a janela da sessão. Durante o primeiro acesso simultâneo, as verificações podem compartilhar a transferência em andamento das [chaves públicas do Supabase](https://supabase.com/docs/guides/auth/signing-keys). A aplicação não guarda o resultado da autenticação entre pedidos. O endpoint público das métricas dispensa renovação de sessão.
- Em `staging`, a telemetria distingue entrada direta (`entry.ready`) e navegação pelo menu ou pelas abas da estrutura (`navigation.ready`). O registro `[navigation-performance]` leva somente o tipo da medição, o identificador fixo da tela e os milissegundos. Não inclui campos de pesquisa, URLs, igreja, usuário ou membro. Na versão dessa rodada, o envio omitia as credenciais e a referência da página. O comportamento das credenciais foi atualizado na [verificação seguinte](desempenho-administrativo-fase-2-2-2026-12-11.md).

## Tempo percebido no navegador

Cinco passagens em Chromium local, com uma das contas da igreja de 3.500 membros. A medição começa na navegação pelo menu e termina após a montagem do conteúdo principal e uma oportunidade de pintura. O Dashboard exige os dois painéis. Membros e Usuários exigem a primeira lista. Os totais secundários e imagens podem terminar depois. A entrada direta usa o início do documento. A troca de aba do navegador, o redirecionamento para outra tela ou uma duração acima de dois minutos descartam a amostra.

| Tela | Mediana | Mínimo e máximo |
| --- | ---: | ---: |
| Entrada direta no Dashboard | 130 ms | 123–135 ms |
| Membros | 85 ms | 80–92 ms |
| Regionais | 330 ms | 329–337 ms |
| Congregações | 30 ms | 30–31 ms |
| Cargos | 322 ms | 317–324 ms |
| Usuários | 322 ms | 322–324 ms |
| Eventos | 331 ms | 331–331 ms |
| Documentos | 323 ms | 322–324 ms |
| Auditoria | 323 ms | 321–323 ms |
| Configurações | 332 ms | 330–338 ms |
| Volta ao Dashboard | 322 ms | 322–323 ms |

O teste móvel também confirmou o envio ao abrir Membros e voltar ao Dashboard. A amostra acima corresponde ao desktop. As telas que ficaram próximas de 320 ms merecem uma comparação futura de carregamento dos dados e apresentação no navegador. Os tempos de função da Vercel não medem a mesma coisa.

## Teste simultâneo

Cada rodada reiniciou o processo Next.js. Primeiro houve uma abertura individual, dez aberturas sequenciais e uma leitura de preparação das demais rotas. Depois vieram três grupos de 40 solicitações HTTP simultâneas com sessões já autenticadas. No grupo misto foram dez solicitações por tela, distribuídas entre Dashboard, Membros, Cargos e Usuários. O relógio inclui a leitura completa do HTML com dados e não inclui pintura nem o envio da senha. Cada resposta foi verificada quanto a status, redirecionamentos e marcadores de conteúdo.

| Cenário e estatística | Antes A | Antes B | Depois A | Depois B |
| --- | ---: | ---: | ---: | ---: |
| Primeira abertura individual | 265 ms | 258 ms | 255 ms | 217 ms |
| Dashboard aquecido, mediana de 10 aberturas | 57 ms | 47 ms | 40 ms | 40 ms |
| Dashboard, 40 simultâneos, p95 | 1.221 ms | 1.005 ms | 921 ms | 797 ms |
| Membros, 40 simultâneos, p95 | 1.149 ms | 1.089 ms | 1.160 ms | 862 ms |
| Misto, 40 simultâneos, p95 | 843 ms | 807 ms | 765 ms | 704 ms |

O p95 é o tempo em que 95% das respostas terminaram. As 480 respostas das quatro rodadas de pico passaram pelas verificações. A primeira rodada de referência teve o registro detalhado do servidor desativado. Nas seguintes ele estava ativo. As condições de cache e a concorrência da máquina variam entre rodadas. O Dashboard e o grupo misto melhoraram nas duas comparações. Os resultados de Membros variaram em ambas as direções.

Em uma rodada adicional, 40 contas abriram o Dashboard logo após reiniciar o servidor, sem aquecimento. As 40 respostas passaram, com mediana de 1.118 ms, p95 de 1.299 ms e máximo de 1.318 ms. Os registros mostraram duas transferências das chaves públicas, compatíveis com os dois pontos de verificação, proxy e renderização, e 40 verificações de identidade no servidor da aplicação. A primeira verificação individual levou 33,1 ms na referência B e 29,6 a 33,3 ms depois. Ainda há custo de inicialização para a primeira sessão.

## Interpretação e próximos testes

A VM local do banco tem dois processadores virtuais e 2 GiB. O resultado mede o caminho da aplicação nesse ambiente. Não reproduz a rede, a inicialização das funções da Vercel nem a capacidade do Supabase Micro. Também não simula 40 logins simultâneos, escrita concorrente, uso sustentado ou operações financeiras.

A recomendação é manter os planos atuais enquanto se mede o uso real. Antes desta fase, a primeira execução do Dashboard observada na Vercel em `staging` levou 923 ms e as repetições 163 e 167 ms. Para comparar, separar no próximo uso real as primeiras execuções de `auth.getClaims`, `auth.jwks`, `access-context.rpc`, `dashboard.summary` e `members.birthdays.dashboard` das repetições. Cruzar os tempos com as novas amostras do navegador no mesmo intervalo e revisar utilização do banco se houver lentidão recorrente.

## Reprodução em ambiente descartável

1. Em um diretório temporário privado, criar um Supabase local com as migrações correspondentes à versão testada, portas exclusivas e `project_id` iniciado por `fase21` seguido de letras minúsculas ou números. Usar somente o Docker local. No arquivo temporário, permitir pelo menos 40 logins no intervalo do teste. Nesta execução o limite isolado foi de 120.
2. Rodar `node scripts/administrative-load-local.mjs setup <diretório>` uma vez. Os cookies são gravados em `load-sessions.json` com modo 0600 no diretório temporário.
3. Compilar e iniciar a aplicação com as chaves da instância local, integrações em modo de teste e endereço `http://127.0.0.1:3222`. Executar `node scripts/administrative-load-local.mjs run <diretório>`. Reiniciar o servidor e usar `cold` no lugar de `run` para o pico sem aquecimento.
4. Para medir a navegação, usar `VERCEL_TARGET_ENV=staging` no build e no teste e uma sessão Playwright local de administrador em `E2E_STORAGE_STATE`. Executar `npm run test:e2e -- e2e/administrative-navigation.spec.ts`. A conta precisa pertencer a uma igreja com as configurações iniciais preenchidas.
5. Encerrar a instância isolada e descartar os volumes, o diretório de teste e as sessões ao final.


## Verificações

Passaram 1.393 testes em 203 arquivos do Vitest, TypeScript, build e 84 cenários Playwright, incluindo o primeiro cadastro em base vazia e o encerramento de sessão em execuções separadas. Os testes do menu móvel e do carregamento da edição passaram após alinhar as expectativas ao comportamento existente. A análise dos pacotes de oito rotas mostrou acréscimos de 0,1 a 0,3 KiB compactados por rota.

As seis verificações SQL locais cobriram aniversariantes, resumos, leitura administrativa, calendário, vínculos e escopo de membros. Os verificadores de segurança e desempenho do Supabase não encontraram alertas no nível de aviso ou superior. Os tipos foram regenerados da instância descartável. O lint SQL apontou questões em 11 funções preexistentes, entre elas a referência ambígua a `storage_path` em `claim_stale_administrative_document_cleanups`. Nenhuma função do Dashboard foi apontada.

O ESLint passou com zero avisos ao excluir apenas o arquivo temporário preexistente `tmp/membros-etapa26.ym1J3x/review.mjs`. A execução sem exclusão encontrou o import não utilizado de `writeFile` nesse arquivo. A migração é compatível com o cliente anterior e altera apenas funções do Dashboard no banco compartilhado. A aplicação é publicada em `staging`, preservando `main`.
