# Impressão térmica no iPhone com Thermer — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que um operador imprima comprovantes de lançamentos em 58 mm pelo Thermer no iPhone, com o mesmo fluxo do Android, em uma única entrega.

**Architecture:** Separar o iPhone dos demais aparelhos Apple na classificação de impressão e usar o controlador de PDF já compartilhado pelas telas do Financeiro. Preservar as fronteiras atuais entre cliente, rota autenticada, gerador térmico e auditoria. O iOS apresenta os destinos e o Thermer se comunica com a impressora.

**Tech Stack:** Node.js da `.node-version`, npm, Next.js 16 App Router, React 19, TypeScript estrito, Web Share API, Vitest e Playwright com Chromium e WebKit.

**Spec:** [Impressão térmica de comprovantes no iPhone com o Thermer](../specs/2026-12-26-finance-iphone-thermal-printing-design.md)

## Global Constraints

- Plano para revisão. Executar somente após autorização. As tarefas compõem **uma fase, uma candidata e um aceite conjunto**.
- Safari e PWA no iPhone. Manter Android com RawBT, desktop com HTML e iPad/iPod com a experiência anterior. Nenhuma alteração no comprovante digital.
- Usar o mesmo `POST /api/finance/receipts/print` com `{ congregationId, receiptId, format: "pdf" }`. Um `comprovante.pdf` de tipo `application/pdf` por tentativa. Compartilhar somente `{ files: [file] }`.
- Página única de 58 mm, margens laterais de 5 mm, área útil de 48 mm e altura calculada pelo conteúdo. Referência de 384 pontos a 203 DPI. Rodapé **EKLESIAS**.
- Uma gravação financeira. Uma preparação autorizada por tentativa. **Escolher aplicativo** reutiliza a mesma cópia por até 30 segundos a partir da preparação completa do arquivo. Sem segundo POST ou registro na continuação.
- Manter os textos da seção 6 da especificação, o spinner no botão e os cartões de até 760 px. Sem pop-up, seletor de largura, botão de navegador, instrução fixa ou impressão ao abrir URL no iPhone.
- Manter autorização por igreja e unidade, RLS, auditoria e `private, no-store`. Sem cache de PDF, dados reais nos testes, dependências novas, migrações, alterações de contrato, configuração de PWA ou publicação automática.
- Revisar o diff de cada tarefa antes do commit local. Incluir somente os arquivos da tarefa e preservar o trabalho alheio.

## Review Focus

- **R1 · Identificação.** iPhone em paisagem continua no PDF. iPod com “CPU iPhone OS”, iPadOS com `MacIntel` e Mac com compartilhamento seguem seus respectivos caminhos.
- **R2 · Compatibilidade.** WebKit sem auxiliares de cancelamento ou sinal de ativação ainda consegue entregar o PDF. A demora pode exigir um toque extra e nunca deve duplicar a solicitação.
- **R3 · Integridade.** Uma gravação lenta, toque duplo ou resposta ambígua não gera segunda operação nem entrega uma versão incorreta.
- **R4 · Retomada.** Recusa tardia, tela oculta, nova pessoa, mudança de versão ou acesso revogado não podem reativar arquivo anterior ou reenviar ao retornar.
- **R5 · Equipamento.** Um seletor simulado não comprova que o Thermer recebe o PDF e imprime sem corte ou redução excessiva no modelo da equipe.

---

## Mapa de arquivos

Caminhos da aplicação relativos a `src/modules/finance/`. Os demais partem da raiz do projeto.

| Arquivos | Responsabilidade na entrega |
| --- | --- |
| `utils/finance-thermal-print.ts` e `utils/finance-thermal-print.test.ts` | Alterar classificação, seleção do formato, compatibilidade do cancelamento e descarte. Testar o contrato de arquivo e os estados. |
| `components/finance-entry-form.tsx` e `components/finance-entry-confirmation.tsx` | Reservar janela e renderizar o link antigo somente para o grupo legado. Reaproveitar a confirmação financeira. |
| `components/finance-transaction-details.tsx` e `components/finance-receipt.tsx` | Limitar o link de impressão, a seleção de largura e o disparo legado aos dispositivos previstos. Preservar a consulta autorizada. |
| `hooks/use-finance-receipt-print.ts` e `components/finance-receipt-print-controls.tsx` | Verificar o contrato de descarte, indicador e mensagens existentes. Reutilizar sem duplicar regras de plataforma. |
| `e2e/finance-print-device.ts` | Separar iPhone e iPad na simulação e permitir um cenário com identificação original do WebKit. |
| `e2e/finance-thermal-receipt.spec.ts`, `e2e/finance-attendance.spec.ts` e `e2e/finance-mobile-documents.spec.ts` | Transferir o cenário de impressão anterior para iPad sem enfraquecer verificações de 58/80 mm e agrupamento. |
| `e2e/finance-thermal-print.spec.ts`, `e2e/finance-mobile-flow.spec.ts` e `e2e/finance-digital-receipt.spec.ts` | Parametrizar consulta, gravação, reimpressão e cartões para iPhone mantendo os casos atuais. |
| `e2e/finance-iphone-print.spec.ts` (criar), `e2e/finance-resume.spec.ts` e `e2e/finance-recovery.spec.ts` | Cobrir WebKit, descarte, retorno ao detalhe e contagem de solicitações com dados locais. |
| `docs/finance/validacao-impressao-iphone-thermer.md` (criar na execução) | Registrar separadamente resultados automatizados e físicos por ambiente e critério A1–A6. |

**Contratos para conferir, sem mudança prevista.** `src/app/api/finance/receipts/print/route.ts`, `services/finance-receipt-print.service.ts`, `services/finance-thermal-receipt.ts` e `services/finance-thermal-receipt-pdf.service.ts` mantêm a geração e o registro da solicitação. A consulta em `src/app/(finance)/financeiro/comprovantes/[receiptId]/page.tsx` mantém o parâmetro antigo para os aparelhos que ainda o utilizam.

## Preparação da entrega

- [ ] Conferir `git status --short --branch` e `git rev-parse --short HEAD`. Comparar com a referência `ecff96e` e preservar mudanças alheias. Ler a especificação e `AGENTS.md`.
- [ ] Antes de escrever código, revisar em `node_modules/next/dist/docs/01-app/` os guias `01-getting-started/05-server-and-client-components.md`, `01-getting-started/07-mutating-data.md` e `03-api-reference/02-components/link.md`. Manter detecção de plataforma no cliente e valor inicial `null` na renderização do servidor.
- [ ] **R5.** Se houver equipamento disponível, antecipar os testes de conexão e PDF da tarefa 4 e reaproveitar os resultados no relatório. Se o teste falhar, localizar o impedimento no aparelho antes de propor mudanças. Se indisponível, registrar A6 pendente e prosseguir com o trabalho verificável.
- [ ] Usar Node indicado, `npm ci` e navegadores Playwright Chromium e WebKit. Preparar Supabase e Docker isolados, sem vínculo remoto, com sessões fictícias. Executar `node scripts/finance-local.mjs setup` somente em projeto descartável vazio. Preservar volumes existentes. O auxiliar fornece `E2E_STORAGE_STATE`, `E2E_FINANCE_FIXTURE` e `E2E_BASE_URL`.
- [ ] Em 3217, usar o laboratório local `eclesia` com `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3217`. Em 3268, preparar `eclesiaf3` conforme os guias de [recuperação](../../finance/2026-12-13-fase-3-local.md) e [retomada](../../finance/2026-12-13-fase-4-local.md), incluindo `populate` e a massa fictícia de membros.
- [ ] Para cada execução de navegador, usar o servidor do laboratório correspondente. Fazer `node scripts/finance-local.mjs build` e `node scripts/finance-local.mjs start` em processos separados, recompilando e reiniciando após mudanças na aplicação. O auxiliar executa os scripts npm do projeto.

### Tarefa 1 · Manter a preparação cancelável no navegador do iPhone

**Arquivos.** `utils/finance-thermal-print.ts` e `utils/finance-thermal-print.test.ts`.

**Interfaces.** Preservar `requestThermalPrint(unit: string, receiptId: string, format: "html" | "pdf", signal: AbortSignal): Promise<string | File>`. O cancelamento externo continua pertencendo a `createReceiptPrinter(unit: string)`.

- [ ] **R2.** Criar `it.each(["any", "timeout", "both"])` simulando a ausência dos métodos estáticos, restaurando os originais após o teste. No caminho válido, verificar `expect(file).toBeInstanceOf(File)` e `expect(post).toHaveBeenCalledTimes(1)`.
- [ ] Adicionar `"aborta durante a leitura do corpo e libera o temporizador"`. Reter a leitura até o sinal recebido pelo transporte abortar. Cobrir sinal já cancelado, `reset()` durante o corpo e avanço de `30_000` ms. Exigir `expect(share).not.toHaveBeenCalled()`, `expect(vi.getTimerCount()).toBe(0)` e distinguir desistência local de falha `"retry"` por demora.
- [ ] Rodar `npm test -- finance-thermal-print.test.ts`. Esperar falha na chamada estática indisponível. Confirmar que a simulação não quebrou a construção da resposta de teste.
- [ ] Em `requestThermalPrint`, conservar o caminho nativo quando ambos os auxiliares existirem. Na ausência de um deles, vincular o sinal externo a um `AbortController` local com limite de `30_000` ms. Respeitar aborto anterior, cobrir a leitura do corpo e remover listener e timer em `finally`. Manter validação de MIME, assinatura, autorização e mapeamento de erros.
- [ ] Repetir `npm test -- finance-thermal-print.test.ts`. Exigir aprovação de todos os cenários, inclusive a via nativa.
- [ ] Registrar o commit local `Preserva o cancelamento da impressão em navegadores sem AbortSignal.any`.

### Tarefa 2 · Usar o PDF do Android em todos os pontos de impressão do iPhone

**Arquivos.** Utilitário, teste unitário, quatro componentes de entrada e consulta e arquivos E2E do mapa, exceto `finance-resume.spec.ts`, `finance-recovery.spec.ts` e `finance-iphone-print.spec.ts`.

**Interfaces.** `receiptPlatform(nav: Navigator): ReceiptPlatform` passa a devolver `"android" | "iphone" | "ios-legacy" | "desktop"`. `useReceiptPlatform()` continua podendo devolver `null`. O controlador conserva `request(receiptId: string): Promise<void>`, `continueShare(): Promise<void>`, `reset(): void` e `snapshot()`. O auxiliar `watchPrint(page: Page, platform?: "desktop" | "android" | "iphone" | "ipad" | "native", mode?: "active" | "expired" | "cancel" | "unavailable" | "failPrint"): Promise<void>` mantém os padrões `"desktop"` e `"active"`.

- [ ] **R1.** No teste de plataforma, fixar `expect(device({ userAgent: "iPhone" })).toBe("iphone")`. Cobrir iPad, iPod com `CPU iPhone OS` e `MacIntel` com cinco toques como `"ios-legacy"`. Mac sem toque fica `"desktop"`. Manter Android por identificação e por dicas de plataforma. Restaurar o navegador simulado em cada teste.
- [ ] **R2.** Parametrizar os testes de arquivo para Android e iPhone. Verificar `expect(JSON.parse(options.body)).toEqual({ congregationId: "unit", receiptId: "receipt", format: "pdf" })` e `expect(share).toHaveBeenCalledExactlyOnceWith({ files: [file] })`. Cobrir ausência de `userActivation`, `isActive === false`, primeiro e segundo `NotAllowedError`, `AbortError` e expiração por relógio. Exigir `expect(post).toHaveBeenCalledTimes(1)` na continuação e `expect(print).not.toHaveBeenCalled()`.
- [ ] Em `watchPrint`, diferenciar iPhone e iPad. Em `"native"`, manter a identificação real do navegador emulado e simular somente as APIs necessárias ao teste de entrega. Transferir os três casos antes rotulados `"ios"` para `"ipad"`, mantendo suas asserções.
- [ ] **R3.** Em `finance-mobile-flow.spec.ts`, executar entrada e saída nas duas plataformas. Com a gravação retida, exigir `expect(ids).toEqual([])`. Após confirmação e reimpressão deliberada, exigir `expect(writes).toBe(1)`, `expect(ids).toEqual([ids[0], ids[0]])` e `expect(context.pages()).toHaveLength(1)`. Incluir **Salvar** seguido de **Imprimir** e falha de preparação seguida de **Tentar novamente**. Conferir preservação do ID e da confirmação.
- [ ] Em `finance-thermal-print.spec.ts`, repetir no iPhone os cenários da consulta avulsa com `imprimir=1` e preferência 80. Esperar `expect(attempts).toEqual([])` na abertura e, após o toque válido, `expect(html).toHaveAttribute("data-shared", "files|1|comprovante.pdf|application/pdf|%PDF-")`. Cobrir `401/403`, `409`, ambos os `422`, arquivo inválido, ausência de API antes do POST e `canShare` negativo depois dele. Conferir as mensagens exatas da especificação e zero envios nesses erros.
- [ ] Em `finance-digital-receipt.spec.ts`, manter a matriz `[320, 360, 390, 430, 760, 761]` e incluir iPhone. Conferir ícones, larguras, `expect(a.height).toBeGreaterThanOrEqual(44)` no mobile, ação única no histórico, foco, nome acessível e separação do diálogo digital.
- [ ] Executar `npm test -- finance-thermal-print.test.ts` e, em 3217, `node scripts/finance-local.mjs e2e e2e/finance-thermal-print.spec.ts e2e/finance-mobile-flow.spec.ts e2e/finance-digital-receipt.spec.ts --workers=1 --retries=0`. Confirmar falha do iPhone no caminho antigo de link ou janela.
- [ ] Alterar `receiptPlatform` para priorizar iPad, iPod e identificação de iPadOS antes da assinatura de iPhone. Preservar as regras de Android e desktop. No `request`, compartilhar a mesma decisão de capacidade e formato para `"iphone"` e `"android"`. Manter o HTML do desktop.
- [ ] Trocar as quatro condições de plataforma antiga por `"ios-legacy"` nos componentes mapeados. Reaproveitar `FinanceReceiptPrintControls` e `useFinanceReceiptPrint`. Conservar `receiptToPrint` após confirmação, formulário conectado e visível, `operationKey` em resposta ambígua e as restrições do `VIEWER`. Nenhuma preparação durante renderização.
- [ ] Reexecutar a seleção da tarefa e `npm run typecheck`. Exigir êxito e conferir que `rg '"ios"' src/modules/finance/utils/finance-thermal-print* src/modules/finance/components/finance-{entry-form,entry-confirmation,transaction-details,receipt}.tsx e2e/finance-*.ts` não encontra referências antigas do fluxo.
- [ ] Registrar o commit local `Envia o comprovante térmico do iPhone pelo compartilhamento nativo`.

### Tarefa 3 · Proteger o retorno do seletor e a recuperação do lançamento

**Arquivos.** `utils/finance-thermal-print.ts`, `utils/finance-thermal-print.test.ts`, `e2e/finance-iphone-print.spec.ts` (novo), `e2e/finance-resume.spec.ts` e `e2e/finance-recovery.spec.ts`.

**Interfaces.** Usar o controlador e `watchPrint` da tarefa 2. Preservar `useFinanceReceiptPrint(unit: string, scope: string)`. Manter `waitForTap(receiptId: string, file: File, until: number): void` privado. Reutilizar `effects(key: string, printCount = 0, expectedReceipt?: string)` para conferir o banco local.

- [ ] **R4.** Escrever `"não rearma o PDF se o iOS recusar com a página oculta"`. Reter a promessa de `share`, simular `document.hidden` e rejeitar com `NotAllowedError`. Exigir `expect(control.snapshot().phase).toBe("idle")`. Após `continueShare()`, exigir `expect(share).toHaveBeenCalledTimes(1)`. Repetir com `reset()` e outro recibo aberto, verificando que o mais recente permanece intacto.
- [ ] Criar `"iPhone no WebKit usa o mesmo arquivo em paisagem e retrato"` com `test.use({ ...devices["iPhone 13"], browserName: "webkit" })`, seguindo `e2e/finance-mobile-webkit.spec.ts`. Usar `watchPrint(page, "native", "expired")`, sessão local e comprovante agrupado fictício. Girar entre 390 × 844 e 844 × 390 com o PDF pronto. Tocar em **Escolher aplicativo** e verificar `expect(attempts).toHaveLength(1)`, `data-shares="1"`, assinatura do PDF e ausência de `data-prints` e `data-top-printed`.
- [ ] No mesmo arquivo, testar `"preparação lenta mantém um único controle ocupado"`. Reter o POST, acionar duas vezes e conferir `expect(action).toHaveAttribute("aria-busy", "true")`, spinner interno e uma requisição. Ocultar a tela antes da resposta e exigir zero entregas após retorno. Cobrir `pagehide`, fechamento da confirmação e início de novo atendimento na espera.
- [ ] **R3.** Parametrizar o caso de recuperação de `finance-recovery.spec.ts` para `"android"` e `"iphone"`. Após perda da resposta, exigir a mesma chave de operação. Após o segundo toque, `expect(await effects(key, 1, printIds[0])).toEqual([{ records: 1, receipt: true }])`. Somente a reimpressão deliberada aumenta `print_count` para 2 e conserva `records: 1`.
- [ ] **R4.** Em `finance-resume.spec.ts`, parametrizar a volta do seletor, perda de acesso e cancelamento remoto. Em volta curta, exigir `expect(reads).toEqual({ lists: 0, actions: 0 })` e `expect(prints).toBe(1)`. Após `30_001` ms, confirmar uma atualização elegível e nenhuma impressão extra. Verificar perda do arquivo pendente ao mudar de versão, unidade ou acesso, inclusive quando outra aba sinaliza mudança.
- [ ] Executar `npm test -- finance-thermal-print.test.ts`. Confirmar a falha específica de recusa tardia, com fase `"ready"` indevida.
- [ ] Em `waitForTap`, descartar a tentativa corrente quando a página estiver oculta ou o prazo tiver vencido. Manter a verificação do sinal abortado antes de alterar o estado e a limpeza existente do hook. Não cancelar pelo simples evento de perda de foco enquanto o seletor já estiver aberto.
- [ ] Repetir o teste unitário e rodar `node scripts/finance-local.mjs e2e e2e/finance-iphone-print.spec.ts --workers=1 --retries=0` em 3217. Exigir êxito no WebKit e zero casos ignorados.
- [ ] Em 3268, rodar `node scripts/finance-local.mjs phase4-e2e` e depois `node scripts/finance-local.mjs e2e` sem filtros. Verificar que os casos de retomada e recuperação executaram para ambos os aparelhos.
- [ ] Registrar o commit local `Descarta PDFs pendentes ao perder o contexto de impressão no iPhone`.

### Tarefa 4 · Verificar a entrega única e documentar a impressão real

**Arquivos.** Criar `docs/finance/validacao-impressao-iphone-thermer.md` apenas na execução. Consultar os testes de rota, serviço, PDF, interface e navegadores.

**Interfaces.** Entrada de validação composta pela candidata identificada pelo commit e por comprovantes fictícios. Saída com uma linha por critério A1–A6, ambiente, versões, cenário, resultado esperado e observado, situação e impedimento. Separar contagem de gravações, pedidos, entregas simuladas, confirmações no aplicativo, cancelamentos e cópias físicas.

- [ ] Executar `npm test -- finance-thermal-print finance-receipt-print finance-thermal-receipt finance-mobile-entry finance-mobile-documents src/app/api/finance/receipts/print/route.test.ts`. Conferir A1–A4, incluindo rejeição de sessão ausente, perfil de consulta, outra unidade, origem inválida e falha de auditoria. Exigir que respostas negadas não contenham o documento.
- [ ] Executar `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test` e `git diff --check`. Revisar o diff completo desde a base da entrega. Exigir saída zero e ausência de segredos, dados, migrações, alterações alheias ou dependências novas.
- [ ] Fazer novo build local e iniciar a candidata em 3217. Executar a seleção abaixo com `npm run test:e2e` por meio do auxiliar. Confirmar A1–A5 nos cenários simuláveis, incluindo impressão desktop, iPad com duas larguras, Android, iPhone, consulta, comprovante digital e PWA.

```sh
node scripts/finance-local.mjs e2e \
  e2e/finance-iphone-print.spec.ts e2e/finance-thermal-print.spec.ts \
  e2e/finance-thermal-receipt.spec.ts e2e/finance-digital-receipt.spec.ts \
  e2e/finance-attendance.spec.ts e2e/finance-desktop-entry.spec.ts \
  e2e/finance-mobile-flow.spec.ts e2e/finance-mobile-documents.spec.ts \
  e2e/finance-mobile-webkit.spec.ts e2e/finance-mobile-pwa.spec.ts \
  --workers=1 --retries=0
```

- [ ] Consolidar resultados do laboratório 3268 da tarefa 3 na mesma revisão. Repetir após qualquer mudança funcional. Registrar falhas e testes ignorados com o pré-requisito exato. Encerrar somente os processos criados para a verificação.
- [ ] **R5 · Conexão.** Com a GoldenSky GS-MTP5S em papel de 58 mm, desligar temporariamente a conexão de outros aparelhos e identificar a impressora no Thermer. `BlueTooth Printer_9EE1` é uma referência observada, sem vínculo fixo no sistema. Registrar modelo de iPhone, versões do iOS e Thermer, permissões, conexão, teste interno e restrições de licença ou marca d'água.
- [ ] **R5 · Arquivo.** No app Arquivos, compartilhar um PDF fictício de 58 mm com o Thermer. Conferir se ele aparece, se abre o documento, qual escala aplica e se a saída é legível. Se a imagem de teste de 384 pontos estiver disponível, usá-la apenas para distinguir erro de leitura do PDF de erro de comunicação. O aceite exige o PDF.
- [ ] **A6 · Safari e PWA.** Em origem HTTPS de teste autorizada, executar em cada ambiente uma entrada, uma saída, reimpressão de agrupado e versão histórica. Conferir escolha do Thermer, confirmação, uma cópia por comando, largura útil, logo, acentos, nomes longos, itens, total, hora, situação e rodapé **EKLESIAS**. Comparar o mesmo conteúdo com o Android.
- [ ] Cancelar no seletor e no Thermer separadamente. Confirmar zero cópias nessas desistências. Voltar antes e depois de 30 segundos, bloquear e desbloquear o iPhone, repetir o atendimento e conferir ausência de envio espontâneo, cópia extra, saldo alterado pela reimpressão ou perda de contexto ao retomar a sessão ativa.
- [ ] Conferir A5 no Android com RawBT e no desktop configurado, usando o mesmo conjunto fictício. Em caso de falha, localizar se ocorreu na preparação, no seletor, na abertura pelo Thermer, na conexão ou na escala. Sem aparelho ou origem autorizada, deixar explícito o aceite físico pendente.
- [ ] Consolidar o relatório sem dados pessoais, links privados ou conteúdo dos documentos. Conferir cada linha contra o quadro de aceite abaixo.
- [ ] Registrar o commit local `Documenta a validação da impressão térmica do iPhone com Thermer`.

## Conferência final da fase única

| Critério da especificação | Tarefas | Evidência a registrar |
| --- | --- | --- |
| A1 · Gravação e reimpressão | 2 e 3 | Uma operação financeira, mesmo comprovante e pedidos contados separadamente. |
| A2 · Interface e consulta | 2 e 3 | Cartões, histórico e permissões. Nenhuma abertura automática no iPhone. |
| A3 · PDF e segundo toque | 1, 2 e 3 | Arquivo correto, limite de tempo e uma solicitação na continuação. |
| A4 · Descarte e retomada | 1, 3 e 4 | Ausência de envio tardio e atualização somente nas condições previstas. |
| A5 · Regressão | 2 e 4 | Desktop, Android e iPad com os comportamentos anteriores. |
| A6 · Equipamento | 4 | Resultado no papel a partir do Safari e da PWA, com as versões testadas. |

A aprovação da combinação exige os seis critérios. Publicar apenas com autorização para o ambiente de destino. Em regressão, reverter somente os commits funcionais desta entrega e preservar lançamentos e auditoria.
