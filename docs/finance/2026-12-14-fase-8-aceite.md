# Financeiro · Fase 8 · Aceite local e plano de retorno

14/12/2026 · Eclésia · Execução por Codex com dados fictícios · [Amostras e verificações](./2026-12-14-fase-8-amostras.json)

## Decisão

**Candidata para homologação isolada. Publicação no ambiente compartilhado e em produção fica pendente.** A tesouraria pode validar os fluxos em um projeto de teste separado. Uma publicação em staging hoje apontaria para o mesmo banco da produção. A candidata precisa de três migrações que ainda não estão nesse banco. O aceite desta etapa é local e limitado aos cenários registrados.

A Fase 6 continua pausada. O ensaio prolongado da [Fase 7](./2026-12-14-fase-7-local.md) não foi iniciado. A triagem anterior registrou uma recuperação de conexões fora do critério no patamar de dez usuários. O dado impede extrapolar a capacidade sustentada. Manter a configuração atual para a próxima validação isolada. Uma decisão de aumentar o plano exige demonstrar qual recurso limita a carga e quanto o aumento resolveria.

## 1. Referências e alcance

| Referência | Código | Migrações | Como interpretar |
|---|---|---:|---|
| A | `b5bd04a` | 150 | Reconstrução histórica da [Fase 1](./2026-12-12-fase-1-local.md). |
| B histórica | `104be1f` | 152 | Referência das [otimizações originais](./2026-12-12-desempenho-fase-5.md). |
| B operacional | `2fc9c84` | 152 | GitHub staging e publicação pronta na Vercel, região gru1. |
| Produção | `6300e07` | banco compartilhado com 152 | GitHub main e publicação pronta na Vercel, região gru1. Não foi usada como alvo de testes. |
| C inicial | `a2343e5` | 155 | Ponta da Fase 7, seis commits locais à frente de B operacional. |
| C final | `codex/financeiro-fase-8` sobre `a2343e5` | 155 | Código e evidências deste commit. Duas correções de interface e cobertura Playwright. |

Na consulta aos provedores, staging estava 70 commits à frente de main e nenhum atrás. O histórico do Supabase coincidiu por versão e nome com as 152 migrações de staging. O cotejo do histórico não detecta edições manuais do esquema nem prova a integridade dos dados remotos. A árvore principal com trabalho da Fase 6 foi preservada. Sem push, integração, deploy, escrita no banco remoto, alteração de Auth ou mudança de plano.

**Ambiente.** Node 24.21.0, npm 12.2, Next 16.3.5 com build de produção, Supabase CLI 2.117.0, PostgreSQL 17, Colima e navegadores locais. Chromium 151.0.7922.34 e casos móveis com WebKit. O dispositivo móvel foi emulado. Rede de loopback e fuso de São Paulo no navegador das medições, sem simulação de latência entre provedores.

**Massa.** Duas igrejas de teste para isolamento. A principal começou a rodada limpa com 3.500 membros, 38 unidades **incluindo a sede**, 40 caixas e contas, 1.142 comandos e 1.182 linhas de razão. Isso deixa uma unidade de diferença caso a sede seja adicional às 38 congregações. Os perfis incluíram administrador, tesouraria, secretaria, observador, operador, perfil misto e contador. Os ensaios de concorrência e documentos usaram também recortes próprios. Serviços externos e pagamentos reais ficaram fora do ensaio.

## 2. Problemas reproduzidos e resolvidos

### 🟡 Médio · P1 · Perda de edição ao estreitar a janela

- **Evidência e impacto.** Uma edição do demonstrativo se perdia ao passar de 1.280 para 390 px e voltar. O bloqueio desmontava o editor e liberava a proteção de navegação. A tesouraria precisava redigitar a regra. Os valores confirmados no banco permaneciam intactos.
- **Decisão do responsável.** Reter o rascunho somente em memória enquanto a tela estiver aberta no computador. Manter o bloqueio no celular e tablet.
- **Alteração e risco.** [Acesso de computador](../../src/modules/finance/components/finance-desktop-access.tsx), [editor](../../src/modules/finance/components/finance-rule-editor.tsx) e [navegação](../../src/modules/finance/components/finance-shell.tsx). Só a edição pendente no computador mantém a árvore montada ao estreitar. O conteúdo fica oculto e inerte. A ação de salvar pelo aviso fica desabilitada até ampliar. O controle de aparelho continua separado. Risco de manter um formulário invisível ativo, coberto por bloqueio, descarte e retorno à edição.
- **Prova.** A regressão falhou antes da correção. [Teste do editor](../../e2e/finance-final-refinement.spec.ts) com texto preenchido, largura de 760 px, retorno a 1.280, salvamento inválido, navegação, descarte e iPhone em paisagem. O texto volta ao ampliar, não aparece nos dois armazenamentos Web e desaparece ao recarregar. Fechar ou recarregar a página descarta o rascunho por decisão de escopo.

### 🟡 Médio · P1 · Conta perdida após recusa da planilha

- **Evidência e impacto.** Com mais de uma conta, o formulário voltava à opção vazia após rejeitar um arquivo. A repetição exigia selecionar a conta novamente e aumentava o risco de escolha incorreta.
- **Alteração e risco.** [Importação bancária](../../src/modules/finance/import/bank-import-list.tsx). O envio captura o formulário antes de bloquear os controles. A limpeza ocorre após a confirmação de sucesso do servidor. O bloqueio de reenvio permanece. Risco de conservar seleção indevida ao trocar contexto, a rever em qualquer alteração futura de navegação ou filtros.
- **Prova.** O [teste de importação](../../e2e/finance-bank-import-navigation.spec.ts) reproduziu a seleção vazia antes da correção. A versão corrigida confere a conta, a mensagem de erro, a nova tentativa e a abertura da importação. Nenhuma mudança nos critérios de conciliação ou nos valores.

### 🟢 Baixo · P2 · Testes dependentes da massa e da renderização

A seleção inicial teve 32/34 casos centrais aprovados e 128/153 adicionais. Havia seletores globais que encontravam conteúdo transitório oculto, pressupostos de apenas duas unidades, datas com movimento adicional na paginação, alvos de toque cobertos e expectativas de telas que agora exigem computador. Dois problemas de produto foram tratados acima. As demais alterações limitam os seletores à região visível e à unidade ou pessoa fictícia correta, usam uma data isolada para o limite de linhas e verificam os contratos de bloqueio, espera e geometria vigentes. O risco seria ocultar uma regressão ao atualizar o teste. Foram preservadas verificações explícitas de permissões, valores, quantidade, largura, resposta, impressão e histórico. Nenhum caso em falha foi marcado para ignorar.

## 3. Evidências de validação

| Verificação | Resultado observado |
|---|---|
| Código | `npm run lint -- --max-warnings=0` e `npm run typecheck` passaram. `npm test -- --maxWorkers=3 --reporter=dot` aprovou 1.466 testes em 212 arquivos. A seleção focada de 124 em 15 arquivos é subconjunto do total. |
| Scripts | Oito testes do executor local e métricas. Matriz de documentos da Fase 5 pelo Vitest separado com limites até 10.001 linhas. |
| Produção local | `npm run build` concluiu 70/70 páginas estáticas. `npm run analyze:routes` em 14 rotas financeiras e em membros. Lançamentos teve a maior soma dos arquivos da rota, 255,6 KB gzip, seguida do detalhe de importação com 251,9 KB. A soma inclui arquivos compartilhados e não quantifica o tráfego incremental do menu. |
| Playwright autenticado | 45 arquivos `finance-*.spec.ts` e seis cenários de integração na ficha do membro. Um trabalhador, zero tentativas automáticas. **212 casos distintos validados após reteste**. O restante da aplicação ficou fora do escopo. |
| Banco | 34/34 arquivos SQL financeiros e do extrato, com falha imediata em erro, em banco descartável. `finance_fixture.sql` só como massa. Abrange comandos, acesso, contador, extrato, importações, pagamentos, relatórios, demonstrativos e contabilidade. |
| Concorrência funcional | 27/27 cenários do [executor da Fase 3](../../scripts/finance-phase3-local.mjs). Saldo e razão iguais em todos. Exercitados lançamentos simultâneos, transferência oposta, conflito, reenvio, estorno, falha de recibo, importação, prestação de contas e correção durante exportações de 501 e 1.001 movimentos. |
| Segurança e acesso | Oito casos adicionais com sessões fictícias, incluindo sessão inativa, revogação com tela aberta, perfis, duas igrejas na mesma sessão, extrato e histórico, URL assinada até expirar, recibos e limites da API. São verificações funcionais. A análise de latência da Fase 6 segue pausada. |
| Documentos | B operacional e C inicial sobre a mesma base local. 12 PDFs, 21 páginas, incluindo modelos térmicos de 58 e 80 mm. Zero diferença de palavras e pixels depois de descontar campos variáveis de emissão e identificação. Conferência independente de datas e centavos no XLSX. Prova física dispensada, sem envio a impressora. |
| Transporte | 15 casos com PDF e XLSX, em torno de 4 MiB e 4.500.000 bytes e no limite de 5 MiB. Arquivos acima do limite recusados. Repetição de 5 MiB sem duplicação nas provas e sem partes temporárias ao final. A matriz foi repetida após a correção do formulário. |

**Contagem do navegador.** Na nova base, 34 casos centrais, 13 de retomada/atualização, 5 de recibos digitais e 6 da ficha do membro passaram. Dos 154 restantes, 153 passaram e um falhou. A impressão histórica procurava o total em toda a página e encontrou duas representações do mesmo valor. O [teste corrigido](../../e2e/finance-attendance.spec.ts) exige o artigo acessível do comprovante, os dois itens e o total exato na linha de total. O arquivo inteiro passou três vezes, seis execuções de dois casos. O caso repetido que já passava não foi somado de novo. Não houve caso ignorado nessa seleção. Não foi feita uma nova rodada única dos 212 após esta última alteração exclusiva de teste.

**Conciliação.** O [controle financeiro](../../supabase/verification/finance_preflight.sql) foi confrontado com o cálculo independente de referência. Seis defeitos artificiais foram detectados e revertidos. Em uma tentativa anterior, a comparação do tamanho fixo da massa encontrou 42 caixas após cenários que criam duas contas. Na base limpa a contagem de 40 foi conferida antes dessa criação. O controle dos doze critérios foi reaplicado após as gravações, com as 42 contas da igreja de referência e uma da segunda igreja, sem divergência. A contagem inicial e a integridade do estado final têm funções diferentes.

**Banco e privilégios.** A [verificação da Fase 2](../../supabase/verification/finance_phase2.sql) abrangeu 24 funções e 33 relacionamentos. Há 18 chaves validadas e 15 com `NOT VALID`. Não houve quebra detectada na massa fictícia. As 15 precisam de conferência histórica antes de qualquer validação definitiva no banco real. O CLI local gerou os tipos em arquivo separado. Houve aviso `MaxListenersExceededWarning` e diferença de uma quebra de linha final, sem diferença de contrato. O arquivo versionado foi preservado.

Os Advisors locais de segurança e desempenho registraram **595 avisos informativos** no projeto inteiro, com 141 chaves estrangeiras sem índice dedicado, 444 índices sem uso observado e 10 tabelas com RLS sem política. Sem ocorrências de nível WARN ou ERROR nessa execução. Conferir finalidade e acessos de cada tabela privada antes de permitir leitura. Não remover índices com base em uma janela curta nem acrescentá-los sem plano e custo de escrita. Nenhuma alteração automática.

## 4. Comparação por versão

Na [reconstrução A e B operacional](./2026-12-12-fase-1-local.md), as medianas locais passaram de 617 para 325 ms na abertura direta de Lançamentos e de 511,5 para 262,5 ms até confirmar e continuar. Na [B histórica](./2026-12-12-desempenho-fase-5.md), a geração isolada do analítico de 501 linhas passou de 1.243,5 para 391,5 ms em relação a `f9254e8`. As medições históricas não foram repetidas nesta etapa. Não se pode ligar essas séries por uma porcentagem única.

**Ensaio pareado desta etapa.** B operacional também foi compilada localmente e conectada ao esquema de C com 155 migrações. Isso testa parte da compatibilidade de retorno. Em cada série, B → C → C → B, um navegador Chromium por bloco, 1.440 × 900, pt-BR, sede, novembro de 2026, sessão administrativa, seis repetições por bloco. Abertura direta até o título visível, incluindo linha conhecida em Lançamentos. Menu até conteúdo e período corretos. PDF analítico até o corpo completo com assinatura PDF. Acesso externo bloqueado. Sem pausa forçada, simulação de rede ou limpeza controlada do cache do servidor.

Cada par usa o mesmo banco. A série inicial precedeu os ajustes de interface. A série final usou outra instalação local após os fluxos de aceite. Comparar **dentro de cada par**. Foram doze observações por versão e operação em cada série, insuficientes para estimar caudas ou atribuir causa à oscilação. Valores em ms.

| Mediana | B na série inicial | C inicial | B na série final | C final |
|---|---:|---:|---:|---:|
| Lançamentos | 320 | 320 | 323,5 | 322 |
| Visão geral | 324 | 317,5 | 313 | 321,5 |
| Caixas e contas | 314,5 | 206,5 | 106,5 | 317 |
| Fluxo diário | 311 | 101 | 103 | 100 |
| Importações | 316,5 | 314 | 313,5 | 308,5 |
| Relatórios | 319,5 | 318 | 318 | 100 |
| Menu → Visão geral | 367 | 370,5 | 370 | 357 |
| Menu → Lançamentos | 339,5 | 337 | 339,5 | 338 |
| PDF analítico | 103 | 100,5 | 103 | 97 |

**🟡 Médio · P2 · Oscilação nas leituras.** Em Caixas e contas, C final teve mediana 210,5 ms maior que B, com intervalos de 98–366 e 91–321 ms, respectivamente. A primeira série apontou na direção oposta. Em Relatórios ocorreu queda de 218 ms na série final, quase ausente na inicial. Há amostras agrupadas perto de 100 e 320 ms nas duas versões. A variação pode alterar perceptivelmente a abertura de páginas. Nenhuma das diferenças confirma uma regressão ou ganho estável.

Antes de otimizar, reproduzir em pares alternados com a mesma massa congelada, anotar hidratação e instante do conteúdo útil, tempos de rede, autenticação e RPC, e separar navegação fria de aquecida. O risco de mudar a política de cache com base nessas medianas é exibir dado antigo. Preservar a confirmação do servidor e o modelo de [atualização da Fase 4](./2026-12-13-fase-4-local.md). Não se atribuiu a variação a fornecedor ou inicialização.

## 5. Riscos originais e decisão por grupo

As classificações abaixo mantêm a prioridade de investigação do diagnóstico inicial. A coluna de decisão delimita a evidência atual.

| Achado | Resultado e risco restante | Próxima verificação |
|---|---|---|
| 🟠 F01 P0 · Ambiente compartilhado | O mesmo banco atende homologação e produção. Uma escrita de teste pode afetar dados reais. | Projeto isolado e credenciais próprias antes de promover ou testar gravações. |
| 🟠 F02 P0 · Conciliação | Doze controles zerados e seis defeitos artificiais detectados. | Repetir a conferência por caixa e período antes e depois de cada promoção. Parar na primeira diferença de centavos. |
| 🟠 F03 P1 · Repetição após falha | Cobertura de perda de resposta, recuperação e idempotência no [laboratório de concorrência](./2026-12-13-fase-3-local.md). | Conferir a chave e o efeito já gravado antes de permitir novo envio. |
| 🟠 F04 P1 · Versão do extrato | Exportação durante correção passou. A aplicação depende da nova RPC. | Só ativar C com a função e autorização conferidas no destino. |
| 🟠 F05 P1 · Integridade histórica | Chaves com validação retroativa pendente. A massa não representa o acervo real. | Seguir a [revisão de vínculos](./2026-12-13-fase-2-local.md) em cópia protegida. Planejar validação sem travar operação. |
| 🟠 F06 P1 · Autorização | Revogação e troca de igreja exercitadas. Identificação entre unidades mantém permissão específica e retorno mínimo. | Repetir com os perfis do destino. Proteção contra senhas vazadas é recomendação para Auth em revisão própria. Manter limite de conexões até medir uso. |
| 🟠 F07 P1 · Filas | Corridas funcionais passaram. Capacidade por tempo prolongado continua aberta. | Rever espera de travas e recuperação do pool com critérios da Fase 7. |
| 🟡 F08 P1 · Telas abertas | Mantida atualização na retomada e entre abas, sem consulta periódica. Outra máquina em foco contínuo pode mostrar estado anterior. | Revalidar no servidor antes de confirmar e testar conflito com formulário aberto. |
| 🟡 F09 e F10 P1 · Transporte e documentos | Limites locais, contas, arquivos, impressão e recusa foram exercitados. | Repetir no transporte da hospedagem isolada. Confirmar limpeza de partes e fidelidade das saídas. |
| 🟡 F11 P2 · Ranking | Consultas de relatório mantêm custo relevante na triagem. | Plano interno, buffers, CPU e limite antes do processamento com massa maior. |
| 🟡 F12 P2 · Retomada | Causa da latência não determinada. | Retomar a Fase 6 somente quando solicitado. |
| 🟡 F13 P2 · Consultas | Cobertura de paginação, empates, API e limites de documento. | Repetir com volumes extremos e conferir totais independentemente do recorte. |
| 🟡 F14 P1 · Erros e repetição | Recuperação, bloqueio e correção de conta verificados. | Preservar asserções de confirmação do servidor e repetição sem efeito duplo. |
| 🔵 F15 P2 · Custo das telas | Análise das rotas e leituras pareadas. Há variação sem causa estabelecida. | Investigar Caixas, primeira emissão e custo por atendimento em medições separadas. |
| 🟢 F16 P3 · Evidências | Amostras sem conteúdo dos documentos, identificadores pessoais ou credenciais. | Guardar séries por versão e anexar o resultado de cada recertificação. |

## 6. Sequência de homologação e retorno

**Compatibilidade de banco.** Nenhuma migração criada ou editada nesta fase. Em um destino isolado aprovado, conferir a sequência, o esquema efetivo, permissões, transações longas e conflitos antes de aplicar cada arquivo. Respeitar a ordem das três dependências.

1. [Extrato por versão consistente](../../supabase/migrations/20261213171857_member_finance_export_snapshot.sql). Adiciona `get_member_finance_export` com `SECURITY INVOKER`, limite de espera de trava de 2 s, escopo da igreja, RLS e verificações de leitura, exportação e restauração de arquivados.
2. [Meses do informativo](../../supabase/migrations/20261213201930_finance_informative_months.sql). Substitui o corpo de `get_finance_informative_report` preservando assinatura e execução com direitos do chamador. Revalidar acesso autenticado, totais e meses nas duas versões.
3. [Partes de importação](../../supabase/migrations/20261213201931_finance_import_parts.sql). Cria bucket privado com limite de 1 MiB mais 16 bytes e políticas restritivas para anon e authenticated. Checar conflito prévio de nome, acesso exclusivo do serviço autorizado e limpeza. A troca de função e as políticas de Storage exigem observar travas e interromper em caso de contenção.

**Condições para avançar.** Registrar o commit realmente implantado, vínculo do banco, versões e ambientes de execução. Conferir separação de Auth, Storage, e-mail, pagamentos e tarefas. Revisar backups, plano de indisponibilidade e responsáveis técnico e financeiro. Executar os testes no destino isolado. Exigir zero diferença de saldo, duplicidade, acesso fora do escopo ou perda de histórico. Qualquer alteração remota, push ou publicação precisa de autorização específica. Não executar carga na instalação compartilhada.

**Retorno da aplicação.** Em caso de erro de permissão, duplicidade, conciliação divergente ou falha de documento, interromper os fluxos atingidos, preservar trilhas e impedir reenvio cego. Identificar a última implantação compatível daquele ambiente, conferir suas variáveis e estado do banco. Usar o mecanismo de [retorno da Vercel](https://vercel.com/docs/instant-rollback) somente para a implantação aprovada. O retorno do aplicativo preserva os efeitos gravados no banco. Não desfazer migrações compartilhadas. Testar autenticação, leitura por escopo, extrato, recibo, importação e conciliação antes de retomar. Se houver incompatibilidade, manter contenção e preparar correção progressiva revisada. A leitura com B sobre 155 migrações cobre telas e PDF. Escritas da versão anterior e compatibilidade da main de produção com esse esquema continuam sem prova.

**Recuperação de dados ensaiada.** Em um primeiro laboratório, `pg_dump` em formato personalizado alimentou diretamente [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) em outro banco vazio no mesmo PostgreSQL, com transação única e parada no primeiro erro. Sem transportar sessões, tokens de renovação, fluxos temporários, segredos do Vault, publicações ou assinaturas. A primeira tentativa omitiu sessões mas conservou referências de `auth.mfa_amr_claims`. A chave estrangeira barrou a restauração e a transação voltou integralmente. Incluída a exclusão dos dados efêmeros dependentes, a segunda tentativa concluiu. Essa filtragem é específica do laboratório fictício.

| Verificação | Origem | Cópia restaurada |
|---|---:|---:|
| Migrações | 155 | 155 |
| Operações | 1.392 | 1.392 |
| Linhas do razão | 1.472 | 1.472 |
| Revisões | 2.402 | 2.402 |
| Comprovantes | 136 | 136 |
| Registros de auditoria | 3.715 | 3.715 |
| Divergências nos doze controles | 0 | 0 |
| Partes temporárias de importação | 0 | 0 |

A assinatura conjunta ordenada coincidiu para operações, razão, caixas, lançamentos, revisões, comprovantes, itens, transferências e auditoria. As duas bases passaram pela verificação da Fase 2. Esse laboratório acumulou gravações de testes anteriores, o que explica contagens diferentes da rodada limpa.

**Recuperação em incidente real.** Isolar o ambiente comprometido, registrar instante do último efeito íntegro e preservar uma cópia do estado atual. O backup de banco inclui metadados de Storage e exige uma cópia própria dos arquivos, conforme [backups do Supabase](https://supabase.com/docs/guides/platform/backups). Planejar [restauração em projeto separado](https://supabase.com/docs/guides/platform/clone-project), com acesso restrito e integrações desligadas. Conferir integridade e acesso aos arquivos privados, perfis, chaves, RLS, grants, períodos, trilhas e conciliação. Mapear operações posteriores ao ponto restaurado por intenção e efeito confirmado. Conciliar e aprovar cada diferença com o responsável financeiro antes de corrigir ou redirecionar tráfego. Nenhum apagamento ou reenvio em lote. Medir tempo de recuperação e perda máxima tolerável antes de assumir compromisso operacional. Não houve ensaio em outro host, restauração de objetos binários, simulação de perda do provedor nem confirmação de RTO e RPO.

## 7. Reprodução e checklist de saída

1. Usar arquivos isolados a partir dos commits acima, dependências do lockfile e nenhum `.env`, vínculo remoto ou sessão real. Conferir hashes dos 22 arquivos da candidata nas amostras. A base local foi iniciada sem Realtime, Imgproxy, Studio, Postgres Meta, Edge Runtime, Logflare, Vector ou Supavisor. O desempenho do pool hospedado ficou fora do ensaio.
2. Seguir a preparação da [Fase 1](./2026-12-12-fase-1-local.md) e os executores das fases [2](./2026-12-13-fase-2-local.md), [3](./2026-12-13-fase-3-local.md), [4](./2026-12-13-fase-4-local.md) e [5](./2026-12-13-fase-5-local.md). Nos arquivos descartáveis, vincular os controles de destino ao projeto local exclusivo. Neste ensaio foram usados `eclesiaf8` e depois `eclesiaf8b`, API 56621, PostgreSQL 56622 e aplicações 3276 e 3277 em 127.0.0.1. Portas e nomes de contêiner foram adaptados somente nas cópias dos executores, sem remover os bloqueios de ambiente. Os caminhos normais dos executores versionados continuam exigindo os projetos documentados nas fases de origem.
3. Preparar massa, sessões por perfil e ficha de membro. Executar `setup`, `populate` e `check` do executor financeiro na cópia preparada, compilar e iniciar em loopback. Para os testes SQL, incluir a massa auxiliar quando referenciada. Conferir o estado de cada ensaio e manter os casos transacionais em banco descartável.
4. Executar `npm run test:e2e` com as seleções das amostras, um trabalhador e zero tentativas automáticas. Isolar o estado de cada perfil, conferir a contagem inicial antes dos casos que criam contas e repetir o controle financeiro após todos os fluxos. Comparar documentos antes de modificar sua referência. Em `npm run analyze:routes` passar cada caminho indicado em `code.routes` sem a barra inicial, protegendo os segmentos dinâmicos no shell.
5. Guardar somente agregados, tempos e referências de código. Os scripts temporários de orquestração, sessões, alterações de portas, impressões, banco e logs brutos ficaram fora do Git. Os servidores e as duas pilhas locais de teste foram parados, com volumes locais preservados.

- [x] Cobertura focada, qualidade, build, rotas, navegador e integração com membros.
- [x] SQL, concorrência funcional, conciliação, Advisors, tipos, permissões e documentos digitais.
- [x] Comparação das quatro referências, registro das falhas, recuperação de banco local e plano de retorno.
- [x] Decisão de aceite local com limites explícitos.
- [ ] Retomar Fase 6 e ensaio prolongado da Fase 7 quando solicitados.
- [ ] Reproduzir a oscilação em Caixas e confirmar o comportamento no destino isolado.
- [ ] Comprovar recuperação de arquivos, acervo histórico, capacidade sustentada e retorno da versão efetivamente usada em produção antes do aceite pleno.
- [ ] Obter decisão de publicação em processo separado.
