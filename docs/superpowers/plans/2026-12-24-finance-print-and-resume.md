# Impressão e retomada de Lançamentos — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar em uma fase os controles de impressão no desktop e no mobile, a atualização silenciosa dos detalhes, a conferência seletiva, o intervalo de 30 segundos e a volta de aplicativos externos.

**Architecture:** O controlador térmico mantém a responsabilidade pelo envio e os componentes compartilham os estados visuais. O shell financeiro agrupa eventos e recebe a confirmação da lista de Lançamentos. O detalhe usa essa resposta para escolher entre reaproveitar dados, conferir uma referência compacta ou obter a leitura completa autorizada.

**Tech Stack:** Node 24.21.0, npm, Next.js 16 App Router com Cache Components, React 19, TypeScript estrito, Styled Components, Supabase, Zod, Vitest e Playwright.

**Spec:** [Especificação de impressão e retorno a Lançamentos](../specs/2026-12-24-finance-print-and-resume-design.md).

## Global Constraints

- Plano para revisão. Aguardar autorização de implementação. As seis tarefas formam uma fase, com uma validação conjunta e uma única candidata a publicação.
- Usar a versão de `.node-version` e o lockfile vigente. Antes de escrever código, ler `AGENTS.md` e, em `node_modules/next/dist/docs/01-app/`, `03-api-reference/04-functions/use-router.md` e `01-getting-started/09-revalidating.md`. Preservar Suspense, invalidações existentes e a separação servidor/cliente.
- Impressão térmica de 58 mm, área útil de 48 mm. Cartões até 760 px, apresentação desktop a partir de 761 px. Alvo mínimo de 44 × 44 px. Preservar iOS, observador e versões históricas.
- Janela passiva de 30.000 ms só em `/financeiro/lancamentos`. Manter agrupamento de 120 ms. Vida do PDF de 30.000 ms independente dessa janela. Sem consultas periódicas ou cache persistente.
- Sem migrar banco, adicionar dependências, alterar cadastros auxiliares ou ampliar acesso. Preservar sessão, igreja, unidade, RLS, exclusão lógica, idempotência e auditoria. Usar somente dados fictícios e integrações simuladas na automação.
- A cada tarefa, revisar `git diff --check` e o diff dos caminhos indicados. Nos commits futuros, usar `git add -- <arquivos da tarefa>` e `git commit -m "<mensagem indicada>" -- <mesmos arquivos>`, preservando trabalho alheio.

## Review Focus

1. **R1** · Clique repetido durante resposta lenta e cancelamento do seletor devem produzir um único pedido e nenhuma segunda saída. Tarefa 1.
2. **R2** · Cartão único, texto ampliado e históricos em tela estreita devem permanecer legíveis, sem liberar ação proibida. Tarefa 2.
3. **R3** · Anexo substituído ou recibo de atendimento alterado sem nova revisão da linha precisa invalidar a referência. Tarefa 3.
4. **R4** · Aviso de gravação com a aba oculta, edição aberta ou leitura em curso deve sobreviver à sequência de eventos passivos. Tarefa 4.
5. **R5** · Uma resposta atrasada, uma permissão revogada ou um detalhe vindo da URL jamais devem repor a seleção anterior nem repetir impressão ou envio. Tarefa 5.

---

## Organização e preparação da execução futura

Os caminhos de `components/`, `hooks/`, `utils/`, `types/`, `actions/`, `services/` e `validations/` partem de `src/modules/finance/`. Os demais partem da raiz. Cada tarefa identifica os arquivos que controla. Os testes focados abaixo usam nomes de arquivo únicos.

| Requisito da especificação | Tarefas | Aceite |
| --- | --- | --- |
| I1 e I3 · Progresso do botão e seletor do Android | 1 e 6 | A1, A3, A8 |
| I2 · Cartões e permissões no mobile | 2 e 6 | A2, A8 |
| O1 · Continuidade da tela de detalhes | 5 e 6 | A4, A6, A7 |
| O2 · Conferência do lançamento aberto | 3, 5 e 6 | A5, A6, A7 |
| O3 · Intervalo e exceções | 4, 5 e 6 | A4, A5, A7 |
| O4 · Volta de aplicativos externos | 1, 4, 5 e 6 | A3, A4, A7, A8 |

Antes da tarefa 1, registrar a revisão de partida e obter a amostra A4–A8 descrita na tarefa 6. Repetir nas mesmas condições com a candidata. Usar a [validação térmica anterior](../../finance/validacao-impressao-termica-58mm.md) como histórico, sem copiar seus resultados para a nova entrega.

Preparar dois ambientes **descartáveis e desvinculados** com Docker, Supabase local no esquema vigente, Chromium e sessões fictícias. Em cada um, usar `node scripts/finance-local.mjs setup` apenas em base de teste vazia. Verificar `E2E_STORAGE_STATE`, `E2E_FINANCE_FIXTURE` e `E2E_BASE_URL` fornecidos pelo auxiliar. Recriar o build e reiniciar o servidor após mudanças com `node scripts/finance-local.mjs build` e `node scripts/finance-local.mjs start` em processos próprios.

| Ambiente | Uso previsto |
| --- | --- |
| `eclesia` local em 3217, API 54321 | Seleção de impressão pelo comando `node scripts/finance-local.mjs e2e` com arquivos explícitos. |
| `eclesiaf3` em 3268, API 56321 | [Laboratório de recuperação](../../finance/2026-12-13-fase-3-local.md) e [retomada](../../finance/2026-12-13-fase-4-local.md). Usar `phase4-e2e` para retomada e `e2e` sem filtros para a seleção fixa com recuperação. |

### Task 1 — Indicador no botão e envio único no Android

**Arquivos.** Alterar `components/finance-receipt-print-controls.tsx`, `utils/finance-thermal-print.ts`, `components/finance-shell.styles.ts` e `components/finance-entry-steps.styles.ts`. Conferir os consumidores `components/finance-entry-confirmation.tsx` e `components/finance-receipt.tsx`, a limpeza de `hooks/use-finance-receipt-print.ts` e o botão de `src/components/ui/button.tsx`. Manter a interface compartilhada fora do financeiro.

**Contrato.** `createReceiptPrinter(unit: string)` passa a expor `request(receiptId: string): Promise<void>` sem seleção manual de canal. Manter `continueShare(): Promise<void>`, `reset(): void` e os estados `idle`, `preparing`, `dispatching`, `ready` e `failed`. O POST continua em `/api/finance/receipts/print`.

- [ ] **Escrever testes A1/A3 e R1.** Atualizar `utils/finance-thermal-print.test.ts` e `components/finance-mobile-entry.test.ts`. Em `e2e/finance-thermal-print.spec.ts` reter a resposta e testar `expect(action).toHaveAttribute("aria-busy", "true")`, `expect(attempts).toHaveLength(1)` após dois acionamentos e ausência das linhas de progresso. Verificar foco, largura, um ícone, só um quadro HTML no desktop e zero no Android.
- [ ] **Substituir as expectativas da alternativa removida** em `e2e/finance-mobile-flow.spec.ts` e na suíte térmica. Nos casos compatível, cancelado, sem suporte e PDF longo, verificar `expect(page.getByRole("button", { name: "Imprimir pelo navegador" })).toHaveCount(0)` e ausência da orientação. Simular expiração ou descarte antes de um novo pedido PDF com 403. Preservar os testes de 401, 409, 422 e bloqueio entre unidades.
- [ ] **Confirmar a falha inicial.** Rodar `npm test -- finance-thermal-print.test.ts finance-mobile-entry.test.ts` e `node scripts/finance-local.mjs e2e e2e/finance-thermal-print.spec.ts e2e/finance-mobile-flow.spec.ts --workers=1 --retries=0`. Esperar falhas relativas à apresentação e à alternativa de navegador antiga.
- [ ] **Ajustar o controle.** Exibir o indicador no lugar de `Printer` só durante `preparing` e `dispatching` do recibo ativo. Usar uma única fonte de animação. Preservar foco, nome acessível e `aria-busy`. Bloquear reentrada síncrona inclusive pelo teclado. Restringir `.thermal-print-status` a alertas reais e retirar estilos exclusivos do botão removido.
- [ ] **Retirar o canal manual do Android.** Aplicar I3, incluindo os textos exatos de erro, `AbortError`, perda de ativação, indisponibilidade antes ou depois do POST e descarte seguro. Preservar o segundo toque sem novo POST. Em falha transitória após salvar, repetir apenas o pedido térmico.
- [ ] **Reexecutar os dois comandos.** Exigir aprovação, inclusive com desktop estreito, Android largo e entrega sem nova aba. Verificar o contador de solicitações separadamente do lançamento.
- [ ] **Registrar o commit local** `Ajusta o progresso da impressão e simplifica o envio de PDF no Android`.

### Task 2 — Cartões de ação nos detalhes mobile

**Arquivos.** Alterar `components/finance-transaction-details.tsx` e `components/finance-digital-receipt.styles.ts`. Acrescentar cobertura em `e2e/finance-digital-receipt.spec.ts`. Usar `e2e/finance-print-device.ts` para simular os dispositivos.

**Contrato.** Manter `ReceiptActions` por `r.id` e o controle da tarefa 1. Derivar a segunda ação de `canIssueReceipts`, situação `CONFIRMED` e `SHAREABLE_RECEIPT_STATUSES`. O diálogo digital conserva o contrato atual.

- [ ] **Escrever A2/R2.** Medir em 320, 360, 390, 430, 760 e 761 px. Para os dois cartões, verificar `expect(Math.abs(printBox.y - digitalBox.y)).toBeLessThanOrEqual(1)`, larguras e alturas equivalentes, ícone acima do texto, ordem de teclado e ausência de transbordamento. Cobrir texto ampliado, observador, cartão único, cancelado, substituído e várias versões. Manter as verificações de estilo de desktop.
- [ ] **Confirmar a falha** com `node scripts/finance-local.mjs e2e e2e/finance-digital-receipt.spec.ts --workers=1 --retries=0`. O layout atual não garante cartões lado a lado com ícones acima.
- [ ] **Organizar as ações.** Aplicar grade local de duas colunas iguais até 760 px. Usar a largura total para ação única e alertas, sem contar alertas como ações. Manter elementos semânticos, ícones decorativos, rótulos, tema e foco. Evitar ícone duplo durante o carregamento digital e concorrência entre link e impressão.
- [ ] **Reexecutar a suíte digital.** Exigir aprovação dos dois layouts, do link autorizado, da simulação do WhatsApp, da consulta sem emissão e da ausência de pedido térmico ao abrir o digital.
- [ ] **Registrar o commit local** `Organiza impressão e comprovante digital em cartões no detalhe mobile`.

### Task 3 — Verificação seletiva e autorizada do lançamento aberto

**Arquivos.** Alterar `types/finance-query.types.ts`, `validations/finance-query.schemas.ts`, `actions/finance-query.actions.ts` e `services/finance-query.service.ts`. Criar `services/finance-transaction-review.service.ts` para a projeção e comparação no servidor. Reutilizar `services/finance-rows.ts` para a leitura completa e a verificação de integridade existentes.

**Contrato.** Acrescentar `reviewKey?: string` a `FinanceTransactionDetail` apenas para leitura. Definir `FinanceTransactionReview` como união de `{ kind: "unchanged" }` e `{ kind: "updated", detail: FinanceTransactionDetail }`. Criar `reviewFinanceTransactionAction(unit: string, id: string, reviewKey: string): Promise<FinanceActionResult<FinanceTransactionReview>>`. Manter `getFinanceTransactionAction(unit, id)` para abertura e leitura completa direta.

- [ ] **Escrever A5/A6/R3.** Estender `services/finance-query.service.test.ts` e criar `services/finance-transaction-review.service.test.ts` e `actions/finance-query.actions.test.ts`. Para uma referência igual, verificar `expect(result).toEqual({ kind: "unchanged" })` e `expect(loadFull).not.toHaveBeenCalled()`. Para cada divergência, exigir `expect(loadFull).toHaveBeenCalledTimes(1)`. Cobrir nome do autor, histórico legado, anexo trocado com mesmo total, exclusão lógica, comprovante agrupado, mudança de situação, paginação truncada e ordem dos resultados.
- [ ] **Testar isolamento.** Exercitar UUID e referência inválidos, outra igreja, outra unidade e permissão perdida. Exigir recusa segura, sem resolver perfis de transação inacessível. Confirmar que a referência nunca vai para comandos de escrita nem substitui as verificações de impressão e link.
- [ ] **Confirmar a falha inicial** com `npm test -- finance-query.service.test.ts finance-transaction-review.service.test.ts finance-query.actions.test.ts`. Esperar ausência da nova ação ou da referência.
- [ ] **Produzir a referência na leitura inicial.** Usar um resumo opaco SHA-256 em hexadecimal da projeção canônica já autorizada, calculado no servidor. Incluir escopo efetivo, campos do lançamento usados pelo detalhe, atendimento e revisão, recibos com ID, número, versão e situação, anexos ativos com ID e nome, IDs das revisões imutáveis com versão e autor, e nomes dos autores efetivamente exibidos. Selecionar também o ID da revisão na leitura completa. Ordenar coleções por chave estável e preservar nulos. Não incluir contadores de impressão, links temporários ou dados de autenticação.
- [ ] **Criar a conferência compacta** `readFinanceReviewKey(context: FinanceContext, id: string): Promise<string | null>`. Usar cliente autenticado e uma projeção de `financial_transactions` com relações explícitas `finance_document_tx_fk`, `financial_transaction_revisions_church_id_transaction_id_fkey` e `finance_receipt_transaction` ou `finance_tx_attendance` com `finance_receipt_attendance`. Escolher os recibos pelo vínculo real do servidor. Aplicar igreja, unidade, registro, exclusão lógica e situação ativa de documentos em cada relação. Omitir os JSONs históricos, conteúdo de anexos e imagens. Compartilhar a resolução restrita de autores de `getFinanceTransaction`, sem ampliar o uso do cliente privilegiado.
- [ ] **Conferir completude no Supabase local.** Comparar contagens exatas por coleção com os registros distintos recebidos, inclusive vazios, limites de resposta e atendimento com vários itens. Confirmar a imutabilidade das revisões no esquema vigente. Se a projeção for inconclusiva, retornar `null` para leitura completa. Ausência do lançamento autorizado gera `FORBIDDEN`. Erro de rede ou de serviço segue o tratamento de falha, sem tentativa em laço.
- [ ] **Integrar a ação.** Validar unidade, ID e 64 caracteres hexadecimais com Zod. Repetir `requireFinanceContext` com `PERMISSIONS.financeView`. Somente uma igualdade comprovada retorna `unchanged`. Divergência ou `null` chama `getFinanceTransaction` uma vez na mesma ação. Preservar `unstable_rethrow` e `financeFailure`. Evitar dependência circular mantendo o serviço compacto independente do carregador completo.
- [ ] **Reexecutar a seleção Vitest.** Exigir aprovação e nenhuma consulta extra na abertura. Validar as relações com os dados locais reais da tarefa 5. Uma rota que sempre recorre à leitura completa reprova A5.
- [ ] **Registrar o commit local** `Confere mudanças do detalhe sem reler todo o histórico financeiro`.

### Task 4 — Foco, visibilidade e confirmação da lista

**Arquivos.** Alterar `hooks/use-finance-resume.ts`, `components/finance-shell.tsx`, `src/app/(finance)/financeiro/lancamentos/page.tsx` e `components/finance-transactions-workspace.tsx`. Criar `utils/finance-resume-policy.ts` e `utils/finance-resume-policy.test.ts`. Ajustar `e2e/finance-resume.spec.ts`. Conferir os consumidores `components/finance-payables.tsx` e `src/modules/members/components/member-finance-tab.tsx`.

**Contrato.** Definir `ResumeReason = "passive" | "forced"`, `shouldResume(reason: ResumeReason, lastSuccessMs: number | null, nowMs: number): boolean` e `FinanceListRead = { scopeKey: string, readId: string }` em `utils/finance-resume-policy.ts`. Passar `listRead: FinanceListRead` da página ao workspace e, na tarefa 5, à tabela. Expor `confirmListRead(read: FinanceListRead): void` e `invalidateListRead(): void` no contexto de navegação financeira. Acrescentar às opções de `useFinanceResume` o filtro opcional `allowResume?: (reason: ResumeReason, eventMs: number) => boolean`. Sem filtro, conservar o comportamento atual.

- [ ] **Escrever A4/A7/R4** com relógio controlado. Exigir `expect(shouldResume("passive", 0, 29999)).toBe(false)`, `expect(shouldResume("passive", 0, 30000)).toBe(true)` e `expect(shouldResume("forced", 0, 3000)).toBe(true)`. Cobrir relógio regressivo, ausência de leitura, falha e passagem de tempo sem evento.
- [ ] **Atualizar a suíte de retomada.** Testar dez retornos em 25 s, fronteira de 30 s, aviso genérico durante edição e transição, reconexão, restauração e Voltar do diálogo. Nos casos atuais de escrita por outra sessão sem sinal e de fechamento de formulário, avançar o relógio até a elegibilidade antes do foco. Manter separadamente o caso de sinal aos 3 s. Excluir prefetch da contagem.
- [ ] **Confirmar a falha inicial** com `npm test -- finance-resume-policy.test.ts` e `node scripts/finance-local.mjs phase4-e2e` no laboratório 3268. Esperar leituras indevidas nas voltas curtas.
- [ ] **Identificar a leitura válida.** Gerar `readId` opaco único depois de obter com sucesso o resultado dinâmico da página. Derivar `scopeKey` opaca no servidor a partir de perfil, igreja, acesso efetivo, capacidades, unidade, mês, consulta normalizada, paginação e rota. Não usá-las como `key` React para forçar remontagem. Confirmar no cliente uma única vez por resposta aplicada e escopo ativo, anotando a hora local. Nunca renovar por render repetido, histórico restaurado, início de `router.refresh()` ou fim isolado de `isPending`.
- [ ] **Classificar os eventos antes de agrupá-los.** Só `focus` e volta à visibilidade são passivos. Conservar os demais motivos de O3, o sinal genérico, a exceção de `wasFinanceDialogReturn`, a fila de 120 ms e os bloqueios já existentes. Dar prioridade ao motivo forçado. Usar a hora do evento passivo mais recente para a fronteira de 30 s, sem renovar a validade a cada foco.
- [ ] **Restringir a política à rota exata.** Descartar validade ao mudar o contexto, invalidar ao iniciar nova leitura e renovar só após confirmação válida. Agrupar retornos durante a transição e preservar uma pendência forçada recebida depois do disparo. Na falha, liberar nova tentativa sem espera. Manter a verificação de sessão independente e o comportamento original dos demais módulos.
- [ ] **Reexecutar Vitest e `phase4-e2e`.** Conferir zero leituras passivas antes do limite, uma ao atingi-lo e uma na liberação de sinal forçado. Aguardar a tarefa 5 para o aceite completo do detalhe.
- [ ] **Registrar o commit local** `Limita retomadas passivas de Lançamentos sem perder avisos de alteração`.

### Task 5 — Detalhes estáveis e volta dos aplicativos externos

**Arquivos.** Alterar `components/finance-transactions-workspace.tsx`, `components/finance-transactions-table.tsx`, `components/finance-transaction-details.tsx` e `hooks/use-finance-receipt-print.ts`. Preservar a abertura inicial de `components/finance-transaction-detail-body.tsx`. Criar `utils/finance-detail-review.ts` e `utils/finance-detail-review.test.ts`. Integrar `e2e/finance-resume.spec.ts`, `e2e/finance-digital-receipt.spec.ts` e `e2e/finance-thermal-print.spec.ts`.

**Contrato.** `chooseDetailReview(current: FinanceTransactionDetail | null, row: FinanceTransactionRow | undefined, delivered: FinanceTransactionDetail | null): "skip" | "apply" | "check" | "load"` consome a resposta atual da lista. Usar `listRead` da tarefa 4 e a ação da tarefa 3. A identidade da seleção inclui contexto, lançamento e geração da abertura.

- [ ] **Escrever A4–A7/R5.** Para seleção fechada, resposta da rota do mesmo ID, linha estável e linha ausente, exigir respectivamente `"skip"`, `"apply"`, `"check"` e `"load"`. Testar também mudança de situação, ausência de referência, ID diferente no retorno da rota e fechamento seguido de reabertura do mesmo ID.
- [ ] **Reter respostas no navegador.** Ao retornar com histórico aberto e tela rolada, verificar `expect(page.getByRole("status", { name: "Carregando detalhes" })).toHaveCount(0)`, continuidade do elemento, foco, rolagem, filtros e página. Conferir cancelamento no RawBT simulado, volta do WhatsApp com telefone digitado, volta do anexo e diálogo desktop. Exigir contadores de POST, links e janelas inalterados após a volta.
- [ ] **Confirmar a falha inicial** com `npm test -- finance-detail-review.test.ts` e `node scripts/finance-local.mjs phase4-e2e`. Verificar o carregamento que reaparece ao reutilizar `openDetail`.
- [ ] **Separar abertura e revisão.** Manter `openDetail` para seleção explícita. Substituir o uso imediato de `useFinanceReview` na tabela pela reação a uma nova `listRead.readId` aplicada ao escopo correto. Preservar o evento para os demais consumidores. Não tratar montagem inicial, render repetido, abertura ou troca de estado local como nova resposta da lista.
- [ ] **Executar uma decisão por retorno.** Aplicar primeiro o detalhe atualizado vindo de `?detalhe=` quando ainda selecionado. Conferir chave apenas para a mesma linha, revisão e situação. Se a lista já divergir ou a linha sumir, usar a leitura completa direta. Executar `unchanged` sem substituir o objeto e `updated` com troca única. Nunca consultar todas as linhas. Em caso de revisão durante a abertura, guardar a última resposta da lista para decidir após a abertura.
- [ ] **Controlar concorrência.** Conferir geração e escopo antes de aplicar qualquer sucesso, erro ou finalização. Manter só uma conferência ativa e, se necessária, a última pendente. Descartar respostas de outra seleção ou contexto. Preservar o diálogo com a mesma identidade. Não deixar uma URL de detalhe anterior reabri-lo após fechamento.
- [ ] **Proteger ações e falhas.** Mostrar o aviso de falha temporária da seção 3 da especificação e a ação **Tentar novamente** em área própria sem substituir o corpo do detalhe. Usar `invalidateListRead()` na falha. A nova tentativa busca a versão autorizada sem esperar o intervalo. Suspender ações sobre informação incerta ou alteração conhecida. Em negativa, limpar detalhe, prévia, link, arquivo e janela pendente, mantendo os redirecionamentos de sessão. Respeitar o mesmo controle ao receber respostas de impressão, link e anexo.
- [ ] **Preservar a volta.** Usar escopo estável do controlador com unidade, lançamento, situação, revisão do atendimento e versões dos recibos. Mudança real ou perda de permissão descarta o arquivo e invalida ações incompatíveis. Foco ou novo `readId` por si só não acionam o controlador. Preservar a edição protegida e a limpeza do PDF antes da entrega. Não restaurar automaticamente uma intenção de gravação ou impressão.
- [ ] **Reexecutar Vitest, `phase4-e2e` e as suítes térmica e digital da tarefa 6.** Conferir a projeção da tarefa 3 no banco local com e sem atendimento. Exigir uma única ação de revisão para o ID aberto e nenhuma quando o servidor já entregou esse detalhe. Simular edição retroativa, exclusão de anexo, acesso perdido, resposta tardia e falha recuperável.
- [ ] **Registrar o commit local** `Preserva os detalhes e atualiza apenas o lançamento aberto ao retomar`.

### Task 6 — Aceite conjunto e decisão de publicação

**Evidência futura.** Criar `docs/finance/validacao-impressao-e-retomada.md` apenas ao executar o plano. Registrar A1–A8 com ambiente, versão, resultado observado e pendências. Preservar as evidências históricas.

- [ ] **Comparar a mesma sequência antes e depois.** Abrir uma lista e um detalhe. Repetir com e sem `?detalhe=`, com atendimento e com lista sem seleção. Registrar dez retornos em 25 s, o limite de 30 s, aviso aos 3 s, retorno longo sem mudança e retorno com alteração. Usar o mesmo conjunto fictício e relógio controlado. Separar o custo da abertura inicial.
- [ ] **Medir as consultas efetivas.** Contar GETs de rota sem prefetch, ações de revisão e leituras completas. No laboratório, usar contadores agregados do cliente Supabase de teste ou proxy local para requisições e bytes entre servidor e banco, sem corpos, parâmetros, links ou identificadores nos registros. Medir o tempo até estabilizar. Conferir as metas A4/A5 e uma redução de leituras no caso estável comparado à abertura completa. Registrar separadamente o custo quando há divergência. Não projetar economia de fatura.
- [ ] **Executar os controles do projeto.** Rodar `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test`, `git diff --check`, o build local com `node scripts/finance-local.mjs build` e `npm run analyze:routes -- financeiro financeiro/lancamentos financeiro/contas-a-pagar membros`. Conferir o diff completo da entrega, sem dados, migrações ou alterações alheias.
- [ ] **Executar a seleção autenticada em 3217** com o servidor local iniciado. O auxiliar chama `npm run test:e2e`.

```sh
node scripts/finance-local.mjs e2e \
  e2e/finance-thermal-print.spec.ts e2e/finance-thermal-receipt.spec.ts \
  e2e/finance-digital-receipt.spec.ts e2e/finance-attendance.spec.ts \
  e2e/finance-desktop-entry.spec.ts e2e/finance-entry-usability.spec.ts \
  e2e/finance-mobile-flow.spec.ts e2e/finance-mobile-entry.spec.ts \
  e2e/finance-mobile-documents.spec.ts e2e/finance-mobile-transactions.spec.ts \
  e2e/finance-mobile-pwa.spec.ts e2e/finance-payables.spec.ts \
  --workers=1 --retries=0
```

- [ ] **Verificar retomada e recuperação em 3268.** Seguir a preparação de dados do laboratório de recuperação, incluindo `populate` e a massa de membros, antes do build. Executar `node scripts/finance-local.mjs phase4-e2e` e `node scripts/finance-local.mjs e2e` separadamente. Confirmar a execução de `e2e/finance-recovery.spec.ts`. Com a sessão fictícia `tmp/member-reports/full.json` e `E2E_MEMBER_REPORT_FIXTURE=tmp/member-reports/fixture.json`, executar `npm run test:e2e -- e2e/member-visual.spec.ts -g "extrato na retomada" --workers=1 --retries=0`. Exigir ausência de regressões nas rotas fora do escopo.
- [ ] **Revisar a candidata única.** Exigir saída zero nas verificações e justificar cada teste ignorado ou falho com o pré-requisito exato. Confirmar que a otimização evita a consulta redundante sem esconder alterações. Reprovar qualquer impressão duplicada, perda de rascunho, informação indevida ou ausência de atualização comprovada. Encerrar apenas os processos locais criados para os testes.
- [ ] **Validar com equipamento real.** Em origem HTTPS de teste autorizada, conferir entrada, saída e reimpressão no desktop com impressora de 58 mm. No Chrome Android e na PWA instalada, testar seleção do RawBT, impressão, cancelamento, retorno curto e longo, WhatsApp e PDF. Anotar versões, legibilidade, cortes, acentos, total, cópias e falhas. Distinguir simulação, solicitação e papel impresso. Se depender de staging ou aparelho indisponível, deixar A8 pendente até o teste físico.
- [ ] **Registrar o commit local** `Documenta a validação conjunta de impressão e retomada`. Publicar em staging apenas quando autorizado. Exigir aceite físico antes de liberar para produção. Em caso de regressão, reverter só os commits funcionais desta entrega, sem desfazer lançamentos, auditorias ou outros trabalhos já presentes no ambiente.
