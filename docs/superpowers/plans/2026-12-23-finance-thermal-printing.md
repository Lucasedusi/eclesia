# Impressão térmica em 58 mm no desktop e Android — Plano de implementação

> **Para execução futura por agentes** — Usar `superpowers:executing-plans` ou `superpowers:subagent-driven-development` conforme o método autorizado. Acompanhar as tarefas pelas caixas de seleção. Documento para revisão em 23/12/2026. Nenhuma tarefa de implementação foi iniciada.

**Objetivo** — Entregar, em uma única fase, impressão e reimpressão de lançamentos pela janela do navegador no desktop e pelo seletor de aplicativos com RawBT no Android, sempre em 58 mm.

**Arquitetura** — Um POST privado prepara HTML ou PDF a partir da mesma versão financeira e registra o pedido antes de responder. O cliente imprime o HTML em um quadro isolado ou entrega o PDF ao seletor do Android. O estado da impressão é independente da gravação do lançamento.

**Tecnologias** — Node da `.node-version` (24.21.0 nesta revisão), npm, Next.js 16, React 19, TypeScript estrito, Supabase, Zod, Styled Components, pdf-lib, fontkit, sharp, Vitest e Playwright.

**Especificação** — [Impressão térmica de lançamentos em 58 mm](../specs/2026-12-23-finance-thermal-printing-design.md). Ler os dois documentos juntos. As tarefas estão em ordem de dependência e compartilham uma única decisão de entrega.

## Restrições globais

- Antes de programar, conferir `AGENTS.md`, `git status --short` e os guias em `node_modules/next/dist/docs/01-app/`, em especial `01-getting-started/{05-server-and-client-components,07-mutating-data,15-route-handlers}.md` e `02-guides/data-security.md`. Isolar alterações alheias e limitar cada commit aos arquivos da tarefa.
- Usar o lockfile e as bibliotecas instaladas. Manter os componentes de servidor, `Suspense` e o acesso a APIs do navegador exclusivamente no cliente. Nenhuma mudança prevista de banco, permissão, worker, cache compartilhado ou dependência.
- Restringir a alteração aos comprovantes térmicos de lançamentos. Manter os demais impressos, o PDF digital, os links de consulta, o compartilhamento com destinatários e o fluxo legado em iOS.
- Não abrir uma janela de impressão antes da confirmação. O comando financeiro continua responsável por gravar e recuperar a operação. A impressão usa apenas a unidade validada e o comprovante confirmado.
- Trabalhar com dados fictícios, Supabase local e integrações em modo de teste. Não copiar as capturas pessoais para o repositório. Não publicar, enviar documentos a terceiros nem executar SQL remoto.
- No início da execução, fazer a medição de referência descrita na tarefa 5, antes de alterar o comportamento. Deixar o ambiente físico pendente se o equipamento não estiver disponível e identificar uma versão anterior reproduzível para a comparação.

## Cinco pontos para revisão

| Risco | Comportamento verificável | Tarefa |
| --- | --- | --- |
| Texto sem espaços, logo inválido ou recibo agrupado | Quebra legível, todos os itens e um total, sem corte. | 1 |
| Operador de consulta, troca de unidade ou documento excluído | Nenhum documento ou registro de impressão indevido. | 2 |
| Perda da ativação no Android ou cancelamento do seletor | Segundo toque aproveita o mesmo arquivo válido. Cancelar não aciona o navegador. | 3 |
| Resposta atrasada durante novo atendimento, remonte ou retomada da PWA | Nenhuma impressão fora de contexto ou repetida. | 3 e 4 |
| Resposta de gravação perdida e posterior tentativa de imprimir | Uma operação, uma movimentação para a entrada simples e a mesma versão do recibo. | 4 e 5 |

---

## Mapa dos arquivos

Nos caminhos abaixo, `finance/` refere-se a `src/modules/finance/`. O código novo usa o alias `@/` para imports de `src/`.

| Ação futura | Arquivos | Responsabilidade |
| --- | --- | --- |
| Criar | `finance/services/finance-thermal-receipt.ts`, `finance/services/finance-thermal-receipt-html.ts`, `finance/services/finance-thermal-receipt-pdf.service.ts` | Selecionar os campos e gerar os dois formatos. |
| Criar | `finance/services/finance-receipt-print.service.ts`, `src/app/api/finance/receipts/print/route.ts` | Preparar, auditar e entregar o documento pela rota autenticada. |
| Reutilizar | `finance/services/finance-access.service.ts`, `finance/services/finance-receipt.service.ts` | Resolver contexto, buscar o recibo e registrar o pedido. |
| Criar | `finance/utils/finance-thermal-print.ts`, `finance/hooks/use-finance-receipt-print.ts` | Transporte, impressão do quadro, seletor Android, controle da tentativa e descarte. |
| Criar | `finance/components/finance-receipt-print-controls.tsx` | Botões e mensagens compartilhados pela confirmação, pelos detalhes e pela consulta. |
| Ajustar | `finance/components/finance-entry-form.tsx`, `finance/components/finance-entry-confirmation.tsx`, `finance/components/finance-transaction-details.tsx`, `finance/components/finance-receipt.tsx` | Encaminhar as ações existentes ao controlador e preservar iOS. |
| Ajustar se necessário | `finance/components/finance-entry-steps.styles.ts`, `finance/components/finance-shell.styles.ts` | Acomodar mensagens e ação secundária sem alterar o restante do Financeiro. |
| Preservar | `src/app/(finance)/financeiro/comprovantes/[receiptId]/page.tsx`, `finance/utils/finance-print-window.ts`, `finance/actions/finance-receipt.actions.ts` | Consulta autorizada e caminho legado de impressão do iOS. Evitar chamar a ação legada junto com o novo POST. |
| Documentar | `docs/finance/validacao-impressao-termica-58mm.md` | Guardar na execução as evidências técnicas e físicas da entrega, sem dados pessoais. |

## Tarefa 1 — Preparar o mesmo comprovante nos dois formatos

**Cobre A2, A3 e A4.** Criar os três arquivos de apresentação do mapa e os testes `finance/services/finance-thermal-receipt.test.ts` e `finance/services/finance-thermal-receipt-pdf.service.test.ts`.

**Contratos propostos**

| Função | Entrada | Saída |
| --- | --- | --- |
| `toThermalReceipt` | `receipt: ReceiptDTO` de `finance/types/finance-command.types.ts` | `ThermalReceipt`, projeção explícita do conteúdo da seção 4 da especificação. |
| `renderFinanceThermalHtml` | `receipt: ThermalReceipt` | `string` contendo um documento autônomo. |
| `createFinanceThermalPdf` | `receipt: ThermalReceipt` | `Promise<Uint8Array>` com uma página de altura variável. |

- [ ] **Escrever os testes de conteúdo.** Usar um recibo fictício do dia 15/10/2026 registrado em `2026-10-20T19:00:00Z`. Verificar `expect(text).toContain("15/10/2026 às 16:00")`, duas contribuições de 20.000 e 5.000 centavos e total de R$ 250,00. Cobrir saída, pessoa ausente, CANCELLED, SUPERSEDED, texto com marcação HTML e ausência de campos privados nas duas saídas.
- [ ] **Escrever os testes de medidas.** Usar `PDFDocument.load` e a extração de texto do `unpdf` já instalado. Verificar `expect(page.getWidth()).toBeCloseTo(58 * 72 / 25.4, 2)`, `expect(pdf.getPageCount()).toBe(1)` e `expect(longHeight).toBeGreaterThan(shortHeight)`. Exercitar 50 itens, nome extenso, acentos, valor máximo, logo ausente e inválido. Conferir primeiro e último item, total e rodapé.
- [ ] **Confirmar a falha inicial** com `npm test -- src/modules/finance/services/finance-thermal-receipt`. Esperar falha pelos novos módulos ausentes.
- [ ] **Montar a projeção no servidor.** Marcar os módulos com `server-only`. Usar os campos da versão retornada por `getFinanceReceipt`, sem espalhar o objeto completo. Reutilizar as validações de data, itens, centavos inteiros e soma do `digitalReceiptSnapshotSchema` em `finance/validations/finance-digital-receipt.schemas.ts`. Conferir a compatibilidade com recibos históricos antes de exigir campos exclusivos do digital. Conservar direção e situação separadamente. Validar a hora persistida e formatar com `America/Sao_Paulo`. Usar `formatMoney`, textos e ordem atuais de `finance-receipt.tsx`.
- [ ] **Gerar o HTML.** Seguir `src/modules/members/services/member-thermal-statement-html.ts` para escape e isolamento. Escapar todo texto, aceitar somente o logo local validado e restringir recursos por CSP também dentro de `srcDoc`. Usar bobina máxima de 58 mm, conteúdo de 48 mm com máximo de 100%, margens de página verticais de 3 mm e laterais zero. Manter corpo dos dados em 12 px e total em 18 px. Evitar quebra no meio do valor.
- [ ] **Gerar o PDF.** Aproveitar o padrão de medição de `finance/services/finance-digital-receipt-pdf.service.ts` e `wrapReportText` de `finance/utils/finance-report-layout.ts`. Converter mm em pontos por `mm × 72 / 25,4`. Medir linhas em 48 mm, reservar 5 mm de cada lado e 3 mm nas extremidades, mover valores para outra linha quando necessário. Usar Rubik 400/600 local, logo opcional de até 14 mm tratado com sharp e metadados genéricos. Rejeitar altura superior ao limite técnico proposto de 14.400 pontos com erro controlado para a alternativa HTML. Testar o limite sem truncar itens.
- [ ] **Repetir os testes** e acrescentar `npm test -- finance-digital-receipt-pdf.service.test.ts finance-receipt.service.test.ts`. Esperar aprovação dos novos formatos e preservação do PDF digital de 420 pontos.
- [ ] **Conferir cedo a compatibilidade física.** Com o PDF fictício do gerador e uma página de teste local em contexto seguro, chamar o seletor com o arquivo após um toque. Tentar no Chrome e na PWA quando disponível. Registrar se o RawBT aparece, recebe o PDF e exibe a confirmação esperada. Se falhar, separar incompatibilidade do arquivo de ausência do app no seletor testando o mesmo PDF em **Abrir com** no aparelho. Continuar o trabalho independente e manter o aceite Android pendente. Não expor o arquivo em URL pública nem mudar de integração sem decisão.
- [ ] **Revisar e registrar** apenas os geradores e testes em um commit local de documentos térmicos. Excluir artefatos e páginas de teste descartáveis da seleção.

## Tarefa 2 — Autorizar, gerar e auditar uma solicitação

**Cobre A2, A5 e A7.** Criar o serviço de impressão e o Route Handler do mapa, `finance/services/finance-receipt-print.service.test.ts` e `src/app/api/finance/receipts/print/route.test.ts`. Usar os contratos da tarefa 1.

**Contrato HTTP proposto** — `POST /api/finance/receipts/print` recebe JSON estrito de até 4.096 bytes. Campos permitidos são `congregationId` e `receiptId` em UUID e `format` igual a `html` ou `pdf`. A igreja, o papel, o status, os valores e o conteúdo são definidos pelo servidor.

| Condição | Resposta |
| --- | --- |
| Documento autorizado e auditado | 200 com `text/html; charset=utf-8` ou `application/pdf`. Nome fixo `comprovante.pdf` para PDF. |
| JSON, esquema, tamanho ou tipo inválido | 400, 413 ou 415 conforme a causa. |
| Sem sessão, perfil de consulta, origem inválida ou recibo fora do escopo | 401 para sessão ausente, 403 para as demais recusas, sem revelar o recurso. |
| Versão antiga sem dados íntegros ou limite de altura | 422 com indicação segura de revisão ou de impressão pelo navegador conforme a causa. |
| Falha de geração ou registro | 500 com mensagem genérica e nenhum documento. |

- [ ] **Escrever casos negativos.** Incluir corpo maior que o limite mesmo sem `Content-Length`, `churchId` injetado, origem externa, UUID inválido, `VIEWER`, falta de `finance.view`, unidade inacessível, igreja diferente, exclusão lógica e versão sem dados. Verificar `expect(recordPrintRequest).not.toHaveBeenCalled()` nos pedidos negados. Exercitar também recusa ao chamar o serviço diretamente.
- [ ] **Escrever casos positivos e falhas tardias.** Exigir os dois tipos de documento, `expect(recordPrintRequest).toHaveBeenCalledTimes(1)`, geração antes da auditoria e erro sem bytes se a auditoria falhar. Testar que erro no gerador não registra pedido, que o cliente não recebe dados de sessão e que sucesso e erro são privados.
- [ ] **Observar a falha inicial** com `npm test -- finance-receipt-print.service.test.ts src/app/api/finance/receipts/print/route.test.ts`. Esperar módulos ausentes.
- [ ] **Implementar o serviço** `prepareFinanceReceiptPrint(context: FinanceContext, receiptId: string, format: "html" | "pdf", signal: AbortSignal): Promise<{ format: "html", html: string } | { format: "pdf", bytes: Uint8Array }>`. Rejeitar falta de acesso e `VIEWER`. Usar `getFinanceReceipt` com escopo de igreja, unidade, ID e `deleted_at is null`. Preparar o formato solicitado, conferir cancelamento da requisição e chamar `recordPrintRequest` uma vez antes de entregar o resultado. A RPC existente controla a auditoria. Não chamar `execute_finance_command` nem emitir link digital.
- [ ] **Implementar** `POST(request: Request): Promise<Response>` seguindo `src/app/api/finance/reports/pdf/route.ts`. Aplicar o controle de origem e `Sec-Fetch-Site`, `readBoundedBody` e Zod estrito. Resolver a sessão via `resolveAccessContext` e passar o contexto do próprio pedido a `financeContextForAccess` com `FINANCE_PERMISSIONS.view`. Tratar negações como respostas HTTP seguras, sem redirecionar para HTML de login. Usar o cliente autenticado com RLS.
- [ ] **Restringir a resposta.** Aplicar `Cache-Control: private, no-store`, `nosniff` e `no-referrer`. No HTML limitar recursos a estilos internos e imagens incorporadas, sem scripts, formulários ou origem externa. Para PDF usar `documentStream`. Erros em JSON possuem código estável e mensagem segura, sem encaminhar mensagens de provedores.
- [ ] **Repetir o comando de teste** e executar `npm test -- finance-receipt.service.test.ts finance-digital-receipt.service.test.ts`. Exigir aprovação e revisar que cada caminho chama somente um mecanismo de auditoria.
- [ ] **Registrar em commit local** a rota, o serviço e seus testes por caminho.

## Tarefa 3 — Encaminhar a impressão no dispositivo correto

**Cobre A1, A2, A3, A5 e A6.** Criar o utilitário e o hook do mapa, mais `finance/utils/finance-thermal-print.test.ts`. Cobrir o ciclo de vida do hook também no navegador na tarefa 4.

| Interface proposta | Responsabilidade |
| --- | --- |
| `receiptPlatform(nav: Navigator): "android" \| "ios" \| "desktop"` | Escolher o caminho de impressão no cliente, independentemente do tamanho da janela. |
| `requestThermalPrint(unit: string, receiptId: string, format: "html" \| "pdf", signal: AbortSignal): Promise<string \| File>` | Enviar o POST da tarefa 2, validar a resposta e devolver o HTML ou o arquivo. |
| `printReceiptFrame(html: string, signal: AbortSignal): Promise<void>` | Preparar, imprimir e descartar o quadro de impressão. |
| `useFinanceReceiptPrint(unit: string)` | Expor `state`, `request(receiptId: string, channel?: "browser"): Promise<void>`, `continueShare(): Promise<void>` e `reset(): void`. Cada tentativa identifica o recibo a que pertence. |

- [ ] **Escrever os testes de plataforma e transporte.** Cobrir Android de tela larga, desktop com compartilhamento e janela estreita, iPhone e iPad em modo desktop. Simular resposta de login, erro JSON, corpo vazio e tipo inesperado. Exigir `expect(file.name).toBe("comprovante.pdf")` e `expect(file.type).toBe("application/pdf")`. Garantir que compartilhar não envia URL, título com dados pessoais ou texto adicional.
- [ ] **Escrever os testes de decisão do Android** com relógio e APIs simuladas. Para um PDF válido com ativação vencida, exigir zero envios até o toque e depois `expect(share).toHaveBeenCalledWith({ files: [file] })` e `expect(fetch).toHaveBeenCalledTimes(1)`. Para expiração aos 30.000 ms, exigir descarte. Cobrir recusa de `canShare`, `AbortError`, `NotAllowedError` e erro de transmissão. Garantir `expect(print).not.toHaveBeenCalled()` até o pedido explícito pelo navegador.
- [ ] **Confirmar falha antes da implementação** com `npm test -- finance-thermal-print.test.ts`. Esperar a ausência do utilitário.
- [ ] **Resolver plataforma e transporte.** Usar a indicação de plataforma do navegador quando disponível e o identificador Android como alternativa. Seguir a detecção de iOS de `finance/components/finance-pwa-install.tsx`. Não decidir por `guided`, largura ou presença de `navigator.share`. Enviar credenciais da mesma origem com `no-store`, rejeitar redirecionamentos e validar MIME, corpo e formato solicitado antes de usar o resultado.
- [ ] **Implementar o caminho HTML.** Usar como referência `src/modules/members/components/member-thermal-statement-modal.tsx`. Criar um iframe temporário fora da área visível, sem foco por tabulação, com `srcDoc`, `referrerPolicy="no-referrer"` e `sandbox="allow-same-origin allow-modals"`. Aguardar o carregamento certo, as fontes e a decodificação das imagens. Chamar uma única vez `contentWindow.print()`. Remover quadro e ouvintes após `afterprint`, falha ou descarte. Prever limpeza limitada se o evento faltar, sem interromper um diálogo aberto. Restaurar o foco se o controle original continuar montado.
- [ ] **Implementar o seletor Android.** Em contexto seguro com suporte a arquivos, testar `navigator.canShare({ files: [file] })` no PDF real. Se recusar o arquivo, descartá-lo e oferecer a alternativa convencional. Se o toque estiver ativo ou o navegador não informar esse estado, chamar `navigator.share` logo após a preparação. Se a ativação já venceu ou a primeira chamada falhar com `NotAllowedError`, ir para `ready`. Em `ready`, chamar a API diretamente no segundo toque antes de qualquer espera. Limitar a uma continuação. Após nova recusa, mostrar a opção convencional.
- [ ] **Tratar o ciclo de vida.** Usar `idle → preparing → ready ou dispatching → idle` e `failed` para erro recuperável. Guardar arquivo e prazo somente em memória. Conferir o relógio no toque mesmo se o temporizador estiver suspenso. Bloquear simultaneidade com uma trava síncrona. Invalidar operações antigas por sequência e `AbortController`. Em `reset`, desmontagem, mudança de escopo ou perda de visibilidade antes do envio, liberar a cópia pendente. Uma vez entregue ao sistema, não disparar nada em `focus`, `pageshow` ou `visibilitychange`.
- [ ] **Separar cancelamento e indisponibilidade.** Tratar `AbortError` do seletor como saída neutra. Manter **Imprimir pelo navegador** acessível inclusive se a lista abrir sem RawBT. Se faltarem as APIs, apresentar essa opção sem gerar PDF desnecessário. O operador inicia um novo POST HTML ao escolhê-la. Em falha de autorização, descartar o arquivo e orientar novo acesso em vez de tentar outro canal.
- [ ] **Repetir o teste do utilitário** até passar e verificar `npm run typecheck`. Registrar o utilitário, o hook e os testes em commit local por caminho.

## Tarefa 4 — Unificar os botões e preservar a gravação

**Cobre A1 a A7.** Usar os componentes e estilos do mapa. Acrescentar `e2e/finance-thermal-print.spec.ts`. Ajustar os testes abaixo no mesmo ciclo de mudança.

| Arquivos de teste | O que deve passar a ser observado |
| --- | --- |
| `finance/components/finance-mobile-entry.test.ts` e `finance/components/finance-mobile-documents.test.ts` | Ações conforme autorização, consulta, ausência do seletor nas plataformas atendidas, conteúdo e ordem do recibo. |
| `e2e/finance-entry-usability.spec.ts`, `e2e/finance-desktop-entry.spec.ts` | Desktop sem janela reservada, atalho, foco, falha recuperável, largura fixa e próximo atendimento. |
| `e2e/finance-mobile-flow.spec.ts`, `e2e/finance-mobile-documents.spec.ts`, `e2e/finance-mobile-entry.spec.ts` | Novo fluxo no Android, manutenção da consulta e do compartilhamento digital, recuperação, toque e retirada do botão ao editar o próximo lançamento. |
| `e2e/finance-thermal-receipt.spec.ts`, `e2e/finance-attendance.spec.ts` | HTML real entregue ao quadro, medidas em 48/58 mm e driver largo, hora, itens históricos e total. Manter a cobertura legada de 80 mm no perfil iOS. |
| `e2e/finance-recovery.spec.ts`, `e2e/finance-digital-receipt.spec.ts` | Distinguir o POST de impressão da ação financeira. Garantir recuperação sem duplicação, aparência dos botões e ausência de link digital durante a impressão. |

- [ ] **Escrever as regressões da tabela e do novo E2E.** Simular plataforma e capacidades independentemente da largura. Observar criação de páginas, URL de origem, pedidos ao endpoint, número de chamadas de impressão no quadro e arquivos passados ao seletor. Usar somente arquivos fictícios. Para desktop, verificar `expect(context.pages()).toHaveLength(1)` no contexto isolado e `expect(printCalls).toBe(1)`. No Android, exigir um PDF e zero chamadas a `print()` no fluxo principal.
- [ ] **Confirmar as falhas do fluxo antigo** com `npm test -- finance-mobile-entry.test.ts finance-mobile-documents.test.ts` e, contra o servidor de teste local da tarefa 5, `node scripts/finance-local.mjs e2e e2e/finance-thermal-print.spec.ts --workers=1 --retries=0`. Esperar divergências de aba, largura ou ação, sem falhas de autenticação.
- [ ] **Integrar o formulário.** Instanciar o controlador em `FinanceEntryForm`, acima do formulário que recebe nova chave. Preservar `useFinanceSubmission`, `useTrackedFinanceAction`, `pending`, `operationKey` e a recuperação existente. Reservar janela somente no fluxo legado iOS. Após confirmação válida, concluir o estado financeiro e encaminhar o ID retornado a `request` uma vez para a ação `PRINT`. Separar os erros de impressão do bloco que trata falha da gravação. Não disparar em efeito de montagem da confirmação.
- [ ] **Conectar a confirmação.** Passar o controlador a `FinanceEntryConfirmation`. Manter `ConfirmedEntry` com o ID e o estado de impressão existente para o caminho legado. Para desktop e Android, a ação de reimpressão usa o ID salvo. Limpar o controlador ao dispensar a confirmação ou iniciar outro atendimento. Manter `ShareReceipt` independente, com geração do link somente por ação própria.
- [ ] **Conectar detalhes e consulta.** Em `FinanceTransactionDetails`, usar um controlador por painel e o `r.id` da versão clicada, preservando os avisos históricos. Em `FinanceReceipt`, limitar leitura e escrita da preferência, seletor, `autoPrint` e `recordFinancePrintAction` ao iOS após identificar a plataforma. Para desktop e Android, consulta com ou sem `imprimir=1` permanece passiva até o clique. Respeitar `canIssueReceipts` e `canPrint`. Não mudar o link de consulta da importação.
- [ ] **Montar os controles comuns** com `receiptId`, controlador, contexto de confirmação ou consulta e rótulo da ação. Usar botões `type="button"`, progresso acessível, textos da seção 6, alvo de toque de pelo menos 44 px e ação secundária Android em linha própria quando necessário. Preservar o foco do próximo atendimento e evitar que atualizar um detalhe ou voltar do RawBT abra outro seletor.
- [ ] **Verificar cenários que atravessam componentes.** Com preferência anterior de 80 mm, testar 320, 390 e 1.366 px, Android em tela larga e desktop estreito. Reter uma resposta, trocar de atendimento e liberar a resposta anterior. Exigir zero disparos obsoletos. Simular duplo toque, recuperação da mesma operação, expiração, mudança de unidade, saída da tela e cancelamento. Cobrir consulta sem permissão de imprimir e botão de impressão em recibo substituído. Após receber o PDF, simular revogação conhecida pelo cliente e confirmar descarte. Se a mudança remota ainda não foi comunicada, a continuação local dentro dos 30 segundos usa a cópia entregue. O próximo POST precisa negar acesso.
- [ ] **Reexecutar testes focados e E2E** com o novo build. Ajustar os localizadores antigos de link para botão, mantendo as verificações de conteúdo e autorização. O diagnóstico histórico `scripts/finance-phase5-docs.mjs` pressupõe o seletor de 80 mm. Não usá-lo como critério da nova entrega. Medir o novo quadro nos testes térmicos da tabela.
- [ ] **Registrar em commit local** os componentes e testes alterados. Revisar se a consulta, a impressão e o envio por link continuam separados.

## Tarefa 5 — Validar e decidir a entrega conjunta

**Cobre A1 a A8.** Preparar os ambientes abaixo antes dos testes que dependem deles. Registrar os resultados em `docs/finance/validacao-impressao-termica-58mm.md` somente durante a execução.

- [ ] **Estabelecer a referência antes da mudança.** Com dados fictícios e a impressora de teste configurada, medir o atendimento atual no mesmo aparelho e na mesma conexão que serão usados no teste final. Anotar modelo da impressora, versões do Android, Chrome e RawBT, formato de acesso, número de tentativas e falhas. Os resultados anteriores ficam separados dos novos.
- [ ] **Executar as verificações do repositório.** Rodar `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test` e `git diff --check`. Esperar saída zero e nenhuma advertência. Revisar também o diff dos commits da entrega, sem dados, credenciais, alterações de migração ou arquivos gerados.
- [ ] **Preparar o ambiente local autenticado.** Usar Colima/Docker, Supabase local com o esquema vigente e Chromium do Playwright. No projeto de teste local `eclesia`, usar `node scripts/finance-local.mjs setup` apenas se precisar criar uma fixture fictícia em ambiente descartável. O auxiliar fornece `E2E_STORAGE_STATE`, `E2E_FINANCE_FIXTURE` e `E2E_BASE_URL`. Não sobrescrever sessões alheias.
- [ ] **Compilar e iniciar.** Rodar `node scripts/finance-local.mjs build` e `node scripts/finance-local.mjs start`, que executam `npm run build` e `npm run start` com configuração local. Exigir build concluído e servidor acessível em loopback. Em outro terminal, executar a seleção abaixo, que chama `npm run test:e2e`.

```sh
node scripts/finance-local.mjs e2e \
  e2e/finance-thermal-print.spec.ts e2e/finance-thermal-receipt.spec.ts \
  e2e/finance-desktop-entry.spec.ts e2e/finance-entry-usability.spec.ts \
  e2e/finance-mobile-flow.spec.ts e2e/finance-mobile-documents.spec.ts \
  e2e/finance-mobile-entry.spec.ts e2e/finance-identification.spec.ts \
  e2e/finance-attendance.spec.ts e2e/finance-digital-receipt.spec.ts \
  e2e/finance-mobile-pwa.spec.ts e2e/finance-mobile-transactions.spec.ts \
  --workers=1 --retries=0
```

- [ ] **Verificar recuperação financeira no laboratório próprio.** `finance-recovery.spec.ts` exige `eclesiaf3`, aplicação em 3268 e API em 56321. Seguir o [procedimento local de recuperação](../../finance/2026-12-13-fase-3-local.md) em cópia isolada sem vínculo remoto. Usar `node scripts/finance-local.mjs e2e` sem filtros nesse laboratório. Confirmar que os casos de recuperação rodaram. Comparar operação, lançamentos, saldo, versão, ID e contador com a expectativa de A5. Se o laboratório faltar, indicar a pendência em vez de contar testes ignorados como aprovação.
- [ ] **Validar fisicamente.** Usar uma origem segura de teste acessível ao celular, com sessão e dados fictícios. No desktop, conferir diálogo único e papel em entrada, saída e reimpressão. No Chrome Android e na PWA instalada, testar o aplicativo disponível, a confirmação do RawBT, o retorno após cancelar, o segundo toque, a nova tentativa e o caminho convencional. Conferir no papel textos longos, acentos, hora, logo, itens e total. Nenhum PDF real de terceiros deve ser usado.
- [ ] **Comparar a estabilidade.** Repetir a amostra de A8 nas mesmas condições, incluindo retomada após inatividade. Registrar por fluxo os dez pedidos, quantos chegaram ao RawBT quando aplicável, quantos saíram corretos, falhas de conexão, cópias extras e repetições manuais. Separar cancelamentos voluntários. Conferir que os testes de impressão não criaram movimentos.
- [ ] **Consolidar evidências.** Para cada ID A1–A8, indicar ambiente, resultado observado, evidência sem dados pessoais e situação aprovado, reprovado ou pendente. Registrar cada comando ignorado ou falho com o pré-requisito exato. Encerrar processos de teste criados para a verificação e manter artefatos privados fora do Git.
- [ ] **Decidir a entrega única.** Exigir validação dos dois ambientes e confirmação física do RawBT. Em caso de falha, preservar a opção convencional, documentar a causa e corrigir na mesma fase. Se precisar retirar a escolha do aplicativo ou adicionar integração nativa, apresentar a mudança de escopo antes de executá-la. Em caso de regressão, reverter somente as mudanças de impressão da entrega, preservando os lançamentos e a auditoria já registrada. Registrar a validação em commit local de documentação. Publicação depende de autorização própria.
