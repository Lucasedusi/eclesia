# Plano de implementação · ESC/POS no iPhone com BR RawPrinter

> **Para execução futura por agentes** — usar `superpowers:executing-plans` ou `superpowers:subagent-driven-development` para executar as tarefas em ordem e acompanhar as caixas de seleção. Este plano aguarda autorização de implementação.

**Objetivo** — imprimir comprovantes financeiros contínuos de 58 mm pelo BR RawPrinter no iPhone, mantendo a experiência atual no desktop e no Android.

**Arquitetura** — um gerador binário no servidor consome `ThermalReceipt`. A rota de impressão e a auditoria existentes atendem o novo formato. O controlador do iPhone compartilha um único arquivo e oferece o PDF atual mediante gesto explícito nos casos previstos.

**Tecnologias** — Node 24.21.0, npm, Next.js 16 App Router, TypeScript estrito, React 19, Zod, Sharp, Web Share API, Vitest e Playwright.

**Especificação** — [Impressão ESC/POS no iPhone](../specs/2026-12-26-finance-iphone-escpos-br-rawprinter-design.md) · Base `d9d9ef5` · 26/12/2026.

## Restrições globais

- Uma fase, uma entrega. As tarefas abaixo são unidades de trabalho e verificação. Nenhuma publicação está autorizada pelo plano.
- Mudar o formato padrão somente em `receiptPlatform(...) === "iphone"`. Manter Android/PDF/RawBT, desktop/HTML, `ios-legacy` e comprovante digital.
- Usar o mesmo ID confirmado, instantâneo, escopo, verificação de situação e auditoria. Sem mutação financeira adicional, migração, alteração de RLS ou serviço externo.
- Saída binária privada, CP860, 31 colunas ou 15 em largura dupla, imagem opcional de 96 × 96 pontos. Sem dependência nova, executável do sistema ou geração de PDF preventivo.
- Preparo de até 30 s e validade de até 30 s para o segundo toque. Sem repetição silenciosa, mudança automática de formato, persistência do arquivo ou logs do conteúdo.
- Somente dados fictícios e ambientes de teste autorizados. Separar resultados de simulação e do aparelho real.

## Pontos críticos para revisão

| Ref. | Condição e resultado esperado | Tarefa |
| --- | --- | --- |
| R1 | Acento decomposto, espaço monetário, nome longo e total grande preservam leitura, acento e valor integral. | 1 |
| R2 | Texto contém controles da impressora ou logo contém bytes iguais a comandos. Só o gerador controla a impressão e o bloco de imagem tem tamanho exato. | 1 |
| R3 | Mudança de situação ou falha de auditoria durante a geração impede a entrega de qualquer cópia, inclusive por PDF alternativo indevido. | 2 e 3 |
| R4 | `canShare` aceita, mas o seletor recusa, não lista o destino ou é cancelado. Nunca ocorre segunda entrega automática. | 3 e 4 |
| R5 | Resposta tardia, rotação, suspensão ou troca de unidade não ressuscita uma cópia vencida nem associa o PDF a outro comprovante. | 3 e 4 |

---

## Como verificar cada critério da especificação

| Critério | Tarefas | Evidência que deve constar no relatório |
| --- | --- | --- |
| A1 | 2, 3 e 4 | ID da versão conferido em teste, contagem de gravações e pedidos antes e depois do segundo toque. |
| A2 | 1, 2 e 5 | Conferência dos bytes, limites e conteúdo na suíte, seguida da conferência do papel. |
| A3 | 2, 3 e 4 | Casos de negativa, arquivo incorreto, perda de acesso, expiração, cancelamento e PDF solicitado pelo operador. |
| A4 | 4 e 5 | Resultado separado por plataforma, recibo digital e retomada, distinguindo testes automatizados dos físicos. |
| A5 | 5 | Registro de dois envios reais independentes, um pelo Safari e outro pela PWA, incluindo recepção no BR RawPrinter e impressão. |

## Preparação e mapa de arquivos

- [ ] Conferir `git status --short --branch` e `git rev-parse --short HEAD`. Comparar a base com a revisão vigente e preservar trabalho alheio. Ler `AGENTS.md` e a especificação. Preparar o Node de `.node-version` e as dependências do lockfile com `npm ci` em ambiente isolado.
- [ ] Antes de escrever código, consultar em `node_modules/next/dist/docs/01-app/01-getting-started/` os guias `05-server-and-client-components.md`, `07-mutating-data.md` e `15-route-handlers.md`. Preservar limites de servidor e cliente.
- [ ] Preparar Chromium, WebKit, Docker e Supabase local descartável. Seguir os guias de [recuperação](../../finance/2026-12-13-fase-3-local.md) e [retomada](../../finance/2026-12-13-fase-4-local.md). Usar `eclesia` na porta 3217 e `eclesiaf3` na 3268, sem vínculo remoto. Usar `node scripts/finance-local.mjs setup` somente em base local descartável vazia. No segundo laboratório, incluir `populate` e a massa de membros indicada. O auxiliar fornece `E2E_STORAGE_STATE`, `E2E_FINANCE_FIXTURE` e `E2E_BASE_URL`.

Caminhos de `services/`, `utils/`, `hooks/` e `components/` relativos a `src/modules/finance/`. Os demais partem da raiz.

| Arquivo ou conjunto | Responsabilidade |
| --- | --- |
| `services/finance-thermal-receipt-escpos.service.ts` e `services/finance-thermal-receipt-escpos.service.test.ts`, novos | Codificar, diagramar, empacotar a marca e emitir comandos permitidos. |
| `services/finance-receipt-print.service.ts` e `src/app/api/finance/receipts/print/route.ts`, com os respectivos `.test.ts` | Aceitar o formato, autorizar, gerar, auditar e entregar. |
| `services/finance-thermal-receipt-pdf.service.ts` e `services/finance-thermal-receipt-pdf.service.test.ts` | Conferir cobertura das fontes somente no PDF alternativo do iPhone. |
| `utils/finance-thermal-print.ts` e `utils/finance-thermal-print.test.ts` | Transporte, validação de bytes, plataforma, gesto, descarte e alternativa. |
| `components/finance-receipt-print-controls.tsx` | Ação contextual e mensagens, mantendo os cartões. |
| `e2e/finance-print-device.ts` e suítes da tarefa 4 | Simular o sistema operacional, verificar solicitações e preservar regressões. |
| `docs/finance/validacao-impressao-iphone-br-rawprinter.md`, novo na execução | Registrar revisão, ambiente, evidência por critério, limitações e decisão de aceite. |

Verificar sem alterar por padrão `services/finance-thermal-receipt.ts`, `services/finance-receipt.service.ts`, `hooks/use-finance-receipt-print.ts`, `components/finance-entry-form.tsx`, `components/finance-entry-confirmation.tsx`, `components/finance-transaction-details.tsx` e `components/finance-receipt.tsx`. Preservar o HTML, a geração padrão do PDF e o histórico de validação do Thermer.

### Tarefa 1 · Gerar o documento térmico no servidor

**Entrada e saída** — criar `createFinanceThermalEscpos(data: ThermalReceipt): Promise<Uint8Array>` no novo serviço, com `import "server-only"`. Receber a saída atual de `toThermalReceipt`. O teste deve usar uma amostra fictícia autocontida, sem depender do ZIP, de Downloads ou da impressora.

- [ ] Escrever primeiro os testes no novo `.test.ts`. Em “preserva o comprovante de R$ 123,45”, validar Dízimo de R$ 100,00, Oferta de R$ 23,45, horários, acentos, congregação, Pix e rodapé. Conferir `expect([...bytes.slice(0, 2)]).toEqual([0x1b, 0x40])`, comando `1B 74 03`, “Dízimo” em `44 A1 7A 69 6D 6F` e os seis bytes de encerramento da especificação. Usar expectativas independentes do codificador testado.
- [ ] **R1** — cobrir entrada coletiva, saída, agrupamento, `CANCELADO`, `SUBSTITUÍDO`, acentos NFC e decompostos, espaços U+00A0 e U+202F, separador `·`, categoria com 1.000 caracteres, palavra sem espaços e total acima de 15 colunas. Conferir cada linha pela largura ativa e a presença de todos os itens, sem cortar valores. Exigir `rejects.toThrow("THERMAL_ESCPOS_UNSUPPORTED_TEXT")` em um nome com caractere sem representação.
- [ ] **R2** — testar sequências de controle em todos os grupos de dados, logotipo válido, transparente, ausente e corrompido. Ler os comandos em ordem, consumindo o bloco raster como dados. Validar no máximo uma ocorrência estrutural de `1D 76 30 00 0C 00 60 00`, seguida por exatos 1.152 bytes. Verificar que dados externos nunca geram corte ou comandos adicionais. Incluir um caso com bytes de controle dentro da imagem.
- [ ] Rodar `npm test -- finance-thermal-receipt-escpos.service.test.ts` e confirmar falha pela ausência do gerador.
- [ ] Implementar o serviço com tabela local de caracteres imprimíveis conforme [CP860](https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/PC/CP860.TXT), permitindo ASCII imprimível. Normalizar quebras em linhas, tabulações e espaços monetários em espaços, aspas curvas em aspas simples ou duplas equivalentes e travessões em hífen. Neutralizar controles C0, DEL e C1 no texto Unicode antes de codificar. Rejeitar caracteres restantes sem mapeamento. Jamais filtrar o fluxo binário já montado.
- [ ] Diagramar os campos na ordem da especificação. Montar blocos em memória e concatenar ao final. Usar `ESC a` para alinhamento, `ESC E` para destaque, `GS !` com `0x11` para total ampliado e `0x00` para normal. Manter quebras e separadores sob controle do gerador. Finalizar com estilo normal, alinhamento à esquerda, `ESC t 0` e três `LF`.
- [ ] Converter apenas `data.logo` com Sharp, limite de 16 milhões de pixels como no PDF, uma imagem, ajuste proporcional, fundo branco e tons de cinza. Usar limiar inicial de 160 sobre 255, preto abaixo do limiar e bit mais significativo primeiro. Omitir imagem inválida ou totalmente branca sem ocultar erros de texto. Conferir contraste no papel antes do aceite.
- [ ] Repetir `npm test -- finance-thermal-receipt`. Exigir aprovação do novo gerador e dos testes de HTML e PDF. Revisar o diff e registrar apenas o serviço novo e sua suíte em commit local.

### Tarefa 2 · Autorizar e entregar o terceiro formato

**Contrato** — ampliar `PreparedReceipt` com `{ format: "escpos", bytes: Uint8Array }` e usar `prepareFinanceReceiptPrint(context, receiptId, format, signal, checkGlyphs?: true)`. Reutilizar `documentStream(bytes, signal)` na rota.

- [ ] Em `services/finance-receipt-print.service.test.ts` estender os casos de geração e negativa. Usar `expect(mock.audit).toHaveBeenCalledExactlyOnceWith(context, "receipt", "ISSUED")` no sucesso. **R3** — simular conflito, negativa e falha de auditoria depois da geração. Exigir rejeição sem bytes. Em dados inválidos, texto incompatível ou aborto antes da auditoria, exigir `expect(mock.audit).not.toHaveBeenCalled()`.
- [ ] Em `src/app/api/finance/receipts/print/route.test.ts` verificar que o corpo é idêntico ao binário preparado, incluindo zeros e bytes altos. Conferir `Content-Disposition` com `attachment` e `comprovante.escpos`, tipo, tamanho e cabeçalhos da especificação. Rejeitar corpo acima de 4.096 bytes, `churchId` extra, comandos enviados pelo cliente, formato desconhecido, origem externa, sessão expirada, perfil de consulta e unidade sem acesso. Nenhuma resposta de erro contém o documento.
- [ ] Em `finance-thermal-receipt-pdf.service.test.ts`, cobrir nome acentuado válido e caractere ausente da fonte, como U+1F680. Com a verificação ativa, esperar `rejects.toThrow("THERMAL_PDF_UNSUPPORTED_TEXT")` no segundo caso e nenhuma auditoria no teste do serviço orquestrador. Confirmar que o PDF padrão segue o contrato anterior.
- [ ] Rodar `npm test -- finance-receipt-print.service.test.ts finance-thermal-receipt-pdf.service.test.ts src/app/api/finance/receipts/print/route.test.ts` e confirmar a falha específica do terceiro formato.
- [ ] No serviço, selecionar explicitamente um gerador por pedido. Reutilizar o instantâneo, cancelamento, revalidação de situação e auditoria única. Na rota ampliar o enum estrito, mapear `THERMAL_ESCPOS_UNSUPPORTED_TEXT` para `422` com código próprio e construir a resposta ESC/POS da seção 5. Calcular `X-Receipt-Bytes` com `bytes.byteLength` antes de qualquer compressão HTTP. Nenhum novo caminho de autorização.
- [ ] Aceitar `checkGlyphs: true` opcionalmente só no pedido PDF, rejeitando valor diferente e uso nos outros formatos. Encaminhar a opção para `createFinanceThermalPdf(data: ThermalReceipt, checkGlyphs?: true): Promise<Uint8Array>`. Se ativa, verificar cada ponto de código das linhas de `wrapReportText` contra um conjunto por fonte via `font.getCharacterSet()` antes de desenhar. Tratar ausência como `422 THERMAL_PDF_UNSUPPORTED_TEXT`, sem nova fonte ou alteração do pedido Android.
- [ ] Repetir a seleção incluindo `finance-receipt.service.test.ts`. Verificar respostas de HTML e PDF intactas e passar todos os casos. Registrar em commit local apenas a rota, os serviços e seus testes.

### Tarefa 3 · Compartilhar uma cópia por vez no iPhone

**Interfaces** — em `utils/finance-thermal-print.ts`, ampliar `requestThermalPrint(unit: string, receiptId: string, format: "html" | "pdf" | "escpos", signal: AbortSignal, checkGlyphs?: true): Promise<string | File>` e o transporte interno. Em `createReceiptPrinter(unit)` manter `request(receiptId)`, `continueShare()` e `reset()`. Adicionar `requestPdf(receiptId: string): Promise<void>` e `PrintState.offerPdf?: boolean`. O estado de oferta guarda apenas o ID e a indicação da alternativa, sem bytes.

- [ ] Em `utils/finance-thermal-print.test.ts` separar as expectativas de iPhone e Android. Cobrir `comprovante.escpos`, `application/octet-stream`, igualdade dos bytes do arquivo recebido, sinal e apenas `{ files: [file] }`. Testar extensão fixa, corpo vazio, ausência ou inconsistência de tamanho, término ausente, respostas de login, PDF indevido e tipo incorreto. Nenhuma entrega ou troca automática em respostas inválidas.
- [ ] **R3/R4** — simular `401`, `403`, `409`, `422` de revisão, `500`, prazo excedido e os dois códigos novos de texto. Aplicar a tabela da seção 6 da especificação. Para `canShare` falso ou `AbortError` do seletor ESC/POS, exigir `expect(post).toHaveBeenCalledTimes(1)` e `expect(control.snapshot().offerPdf).toBe(true)`. O cancelamento fica sem alerta. Somente `requestPdf` explícito gera o segundo POST validado. Recusar ID divergente, gesto repetido, oferta ausente e PDF após negativa de acesso.
- [ ] **R4/R5** — verificar falta de API ou contexto seguro antes do POST, ativação ausente, ativação expirada, primeira e segunda recusas, `TypeError`, `DataError` e cancelamento de PDF. Testar descarte com relógio em 30.000 ms, suspensão, página oculta, resposta tardia e troca de comprovante. Na continuação exigir o mesmo objeto `File` e um único POST. Exercitar também navegadores sem `AbortSignal.any` ou `AbortSignal.timeout`.
- [ ] Rodar `npm test -- finance-thermal-print.test.ts`. Confirmar que o comportamento anterior ainda solicita PDF no iPhone.
- [ ] Preservar a classificação de plataforma e escolher `escpos` apenas para iPhone. Ler por `arrayBuffer()` e validar a seção 5 antes de criar o `File`. Nunca converter bytes em texto. Reaproveitar o prazo, o controlador de cancelamento, a proteção contra concorrência e o descarte por contexto.
- [ ] Implementar a oferta no controlador. Usar falhas específicas para texto incompatível, formato recusado e fonte insuficiente. Separar `AbortError` recebido do seletor de cancelamento no preparo. Uma recusa tardia após `reset()` não altera o estado. A oferta deve sumir antes de iniciar `requestPdf`, que usa o mesmo ID com formato PDF e `checkGlyphs: true`. A ação principal volta a priorizar ESC/POS em nova solicitação.
- [ ] Em `components/finance-receipt-print-controls.tsx` usar o espaço `.thermal-print-status` para **Usar PDF** apenas no comprovante ativo, fora dos dois cartões. Respeitar `disabled`, bloqueios, indicador de atividade, rótulo contextual e foco. Mensagens da especificação com `role="alert"` apenas para erro. Manter os textos de Android. Verificar descarte no hook e a separação de responsabilidades nas três superfícies.
- [ ] Repetir `npm test -- finance-thermal-print.test.ts` e `npm run typecheck`. Exigir aprovação, sem temporizadores pendentes ou regressões de plataforma. Registrar só as mudanças desta tarefa em commit local.

### Tarefa 4 · Comprovar os fluxos de ponta a ponta

**Interfaces** — adaptar `watchPrint` em `e2e/finance-print-device.ts`. Conservar os modos existentes. Adicionar simulações separadas de recusa apenas do ESC/POS e de falha após `canShare` positivo. Na simulação, registrar em `data-shared` somente chaves, quantidade, nome, tipo e marcador fixo. Para o binário, ler os dois primeiros bytes como hexadecimal `1b40`. Preservar `%PDF-` para PDF. Nunca anexar o corpo ao relatório.

- [ ] **A1/A3** — em `e2e/finance-mobile-flow.spec.ts` e `e2e/finance-digital-receipt.spec.ts` separar os resultados de impressão do Android e do iPhone. Confirmar `files|1|comprovante.escpos|application/octet-stream|1b40`, ID confirmado, entrada, saída, salvar sem imprimir, reimpressão e independência do link e do PDF digital.
- [ ] **R4** — em `e2e/finance-thermal-print.spec.ts` testar consulta avulsa e detalhes, histórico, agrupamento, perfil de consulta, cartões a 320 px e em paisagem, foco, cancelamento sem alerta e **Usar PDF** apenas após evento elegível. Exigir a sequência de formatos `["escpos", "pdf"]` só após segundo pedido explícito. Testar PDF longo nesse caminho e manter o caso Android direto. Nenhum pop-up ou seletor de largura no iPhone.
- [ ] **R5** — em `e2e/finance-iphone-print.spec.ts` conservar o perfil iPhone 13 sobre WebKit. Validar rotação durante o segundo toque, atraso antes de ocultar e troca de unidade. Testar a resposta tardia depois de descartar uma oferta de PDF. Em `e2e/finance-resume.spec.ts` e `e2e/finance-recovery.spec.ts` conferir contagem de impressões, reconciliação da gravação incerta e retomadas abaixo e acima de 30 s. Ajustar apenas as expectativas de formato pertinentes.
- [ ] Conferir que os testes antigos que fixavam PDF para iPhone detectam o novo contrato antes de atualizar suas expectativas. Reexecutar os casos novos isoladamente e depois a seleção integrada. Manter coberturas de Android, inclusive cancelamento e arquivo recusado, desktop com compartilhamento disponível e iPad com as duas larguras.
- [ ] Rodar `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test` e `git diff --check`. Exigir saída zero. Revisar somente o diff da entrega, sem artefatos, dados de sessão ou mudanças em banco.
- [ ] Em cada laboratório usar `node scripts/finance-local.mjs build` e `node scripts/finance-local.mjs start` em processos separados para a mesma revisão. O auxiliar usa `npm run build`, `npm run start` e `npm run test:e2e`. Recompilar após mudança funcional. Na porta 3217 configurar `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3217` e executar a seleção a seguir.

```sh
node scripts/finance-local.mjs e2e \
  e2e/finance-iphone-print.spec.ts e2e/finance-thermal-print.spec.ts \
  e2e/finance-thermal-receipt.spec.ts e2e/finance-digital-receipt.spec.ts \
  e2e/finance-attendance.spec.ts e2e/finance-desktop-entry.spec.ts \
  e2e/finance-mobile-flow.spec.ts e2e/finance-mobile-documents.spec.ts \
  e2e/finance-mobile-webkit.spec.ts e2e/finance-mobile-pwa.spec.ts \
  --workers=1 --retries=0
```

- [ ] Em 3268 rodar `node scripts/finance-local.mjs phase4-e2e` e `node scripts/finance-local.mjs e2e` sem filtros. Conferir que recuperação e retomada rodaram nos dois dispositivos simulados. Documentar falhas, testes ignorados e pré-requisitos ausentes. Encerrar somente os processos do ensaio. Registrar as suítes e os resultados técnicos no relatório em commit local.

### Tarefa 5 · Aceite físico e decisão de liberação na mesma fase

**Saída** — preencher `docs/finance/validacao-impressao-iphone-br-rawprinter.md` com evidências A1–A5. Uma linha por ambiente, com revisão, versões do iOS e do aplicativo, configuração, tipo de arquivo, presença do destino, quantidade de cópias, ritmo, legibilidade e resultado. Distinguir resultados relatados da prova anterior, simulados e observados no novo fluxo.

- [ ] Usar a candidata em HTTPS autorizado, dados fictícios, papel de 58 mm, uma cópia e a GoldenSky conectada a um único aparelho. Manter as opções da prova anterior, incluindo **Imprimir em partes** desligado e o tamanho dos blocos em branco. Verificar se o aplicativo imprime automaticamente antes de repetir qualquer envio.
- [ ] Executar separadamente no Safari e no EKLESIAS instalado. Preparar a mesma entrada de R$ 100,00 mais R$ 23,45. Confirmar que o seletor oferece o BR RawPrinter e que o app interpreta `comprovante.escpos`. Comparar com o PDF anterior nas mesmas condições. Anotar o tempo do primeiro movimento do papel até o fim e a presença de pausas. Conferir logo da igreja, acentos, horário, todos os itens, total, rodapé e ausência de corte lateral.
- [ ] Em cada ambiente repetir com saída, reimpressão, situação histórica e cancelamento no seletor antes de escolher o aplicativo. Confirmar zero cópias ao cancelar, uma por envio aceito e nenhuma gravação financeira adicional. Testar a alternativa PDF por novo toque após cancelamento. Confirmar retorno ao atendimento e ausência de envio automático.
- [ ] Conferir no desktop o diálogo de impressão direto e no Android o PDF entregue ao RawBT. Registrar testes físicos indisponíveis separadamente dos testes automatizados.
- [ ] Se o arquivo não for aceito, registrar o ponto exato de falha entre preparação, `canShare`, `share`, destino, interpretação pelo aplicativo e papel. Não declarar A5 aprovado só porque o PDF funcionou. Se a candidata precisar ser revertida, restaurar a escolha anterior de PDF para o iPhone e repetir as regressões de plataforma, sem migração ou alteração no Android.
- [ ] Consolidar evidências por critério na revisão testada. Marcar o que depender de equipamento ou ambiente como pendente até validação real. Registrar a atualização do relatório em commit local. Staging e produção dependem de autorização específica.
