# Impressão térmica de comprovantes no iPhone com o Thermer

**Especificação para revisão · 26/12/2026 · Fase única**

[Plano de implementação](../plans/2026-12-26-finance-iphone-thermal-printing.md) · Referência local `ecff96e`

## 1. Resultado esperado

No iPhone, quem registra ou consulta um lançamento deve conseguir imprimir o mesmo comprovante térmico de **58 mm** já usado no Android, sem sair para uma página de impressão do Eklesias. O fluxo proposto é o mesmo no Safari e no Eklesias adicionado à Tela de Início (PWA).

**Imprimir comprovante → Compartilhar do iOS → Thermer → conferir e imprimir → voltar ao Eklesias.**

Em um novo lançamento, **Salvar e imprimir** inicia esse caminho depois da confirmação financeira. Se o iOS exigir um novo toque, o mesmo botão passa a **Escolher aplicativo**. O atendimento continua disponível e a operação financeira permanece concluída.

A entrega reúne adaptação, regressão e validação física em uma única fase. Esta proposta atualiza apenas o tratamento do iPhone nas especificações de [impressão em 58 mm](2026-12-23-finance-thermal-printing-design.md) e de [impressão e retomada](2026-12-24-finance-print-and-resume-design.md). Valem os ajustes mais recentes de interface e o rodapé **EKLESIAS**.

## 2. Compatibilidade e limites

| Ambiente | Experiência esperada |
| --- | --- |
| iPhone no Safari e na PWA | PDF térmico privado pelo compartilhamento nativo. O operador escolhe o Thermer e confirma a impressão no aplicativo. |
| Android no Chrome e na PWA | Preservar PDF, seletor nativo e uso do RawBT. |
| Desktop, inclusive Mac com compartilhamento disponível | Preservar HTML térmico em quadro isolado e diálogo de impressão do navegador. |
| iPad, iPadOS com identificação de Mac e iPod | Manter o fluxo anterior, incluindo a escolha da largura onde disponível. A extensão a esses dispositivos fica fora deste pedido. |

Identificar a plataforma pelos sinais já disponíveis no navegador. Separar o iPhone reconhecível dos demais dispositivos Apple, inclusive em paisagem. O tamanho da janela determina o layout. A presença de `navigator.share` indica uma capacidade do navegador. Nenhum desses dois fatores identifica um iPhone. Quando o navegador omitir a identificação do aparelho, preservar a classificação atual aplicável aos sinais recebidos.

**O que o Eklesias controla.** Gerar o PDF, validar o arquivo e pedir ao iOS que abra a [folha de compartilhamento](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share). O iOS decide quais aplicativos aparecem, a ordem e os rótulos. O operador pode precisar procurar o Thermer em [Mais, nas opções de compartilhamento do iPhone](https://support.apple.com/pt-br/guide/iphone/iphc572ca489/27/ios/27). O Eklesias não consegue verificar sua instalação, forçar sua seleção, saber qual aplicativo recebeu o arquivo ou confirmar a saída de papel. O Thermer controla a conexão, as configurações e a confirmação final.

**O que precisa de prova física.** A [ficha do Thermer na App Store](https://apps.apple.com/br/app/impressora-t%C3%A9rmica-bluetooth/id1599863946) descreve recebimento de PDFs por compartilhamento e impressão ESC/POS. A [GoldenSky GS-MTP5S](https://www.goldensky.com.br/informatica-eletronicos/impressoras/mini-impressora-portatil-bluetooth-termica-58mm-android-ios-805) menciona Bluetooth 2.0/SPP e limita a indicação de compatibilidade a versões antigas do iOS. A recomendação do manual é um ponto de partida. A combinação exata de aparelho, versão de iOS, Thermer e impressora continua **pendente de homologação**.

Começar a validação com dados fictícios, preferencialmente antes do desenvolvimento. Desconectar outros aparelhos da impressora, localizar a unidade no Thermer e imprimir um teste do próprio aplicativo. Depois, no app Arquivos, compartilhar um PDF térmico de 58 mm com o Thermer. Registrar separadamente conexão, disponibilidade do destino, leitura do PDF e resultado no papel. Se essa sequência falhar, investigar a etapa afetada antes de atribuir o problema ao Eklesias. Uma falha confirmada impede o aceite físico. Qualquer mudança de formato, aplicativo ou equipamento requer nova decisão.

## 3. Percursos no Financeiro

| Origem | Regra de interação |
| --- | --- |
| Nova entrada ou saída, **Salvar e imprimir** | Preservar a ação existente na conferência. Gravar uma vez. Aguardar o identificador do comprovante confirmado. Com a tela ainda ativa e visível, iniciar a preparação e manter **Lançamento confirmado.** Não abrir janela antecipada. |
| **Salvar** e confirmação | Salvar sozinho gera zero pedidos de impressão. Quando houver comprovante e permissão, **Imprimir** usa o identificador confirmado. Manter **Compartilhar** para o link digital. Conservar **Imprimir novamente** onde o layout já usa essa expressão. |
| Lista → **Detalhes do lançamento** | **Imprimir comprovante** solicita a versão escolhida, inclusive em atendimento agrupado e no histórico permitido. Preservar **Cancelado** e **Substituído**. O usuário não é levado à consulta avulsa para imprimir. |
| Consulta avulsa em `/financeiro/comprovantes/[receiptId]` | Permitir a leitura e oferecer impressão mediante ação explícita de pessoa autorizada. Abrir o endereço, inclusive com `imprimir=1`, recarregar ou voltar à tela gera zero pedidos automáticos no iPhone. |
| Sem comprovante ou perfil de consulta | Manter o aviso de indisponibilidade quando aplicável. Preservar a consulta permitida ao `VIEWER` sem habilitar impressão ou criação de link. |

Nos detalhes, até **760 px** inclusive, manter os dois cartões iguais, com ícone acima do texto, **Imprimir comprovante** à esquerda e **Comprovante digital** à direita. Se apenas uma ação for permitida, ocupar a linha inteira. A partir de **761 px**, manter o layout existente. Garantir foco visível, nome acessível, alvo mínimo de **44 × 44 px** no mobile e leitura a partir de **320 px**. Manter o diálogo digital independente.

No iPhone, dispensar o seletor de 58/80 mm e ignorar a preferência antiga de 80 mm sem apagá-la. Não exibir instrução fixa sobre Thermer ou RawBT, botão **Imprimir pelo navegador**, texto de progresso, nova aba, prévia intermediária, impressão por AirPrint ou download automático. A tela de confirmação do aplicativo escolhido faz parte do fluxo externo.

## 4. Entrega e ciclo de vida do PDF

1. **Início.** Em contexto seguro, verificar `navigator.share` e `navigator.canShare` antes do pedido. Na ausência de algum requisito, exibir a mensagem de incompatibilidade sem chamar a API. Durante `preparing` e `dispatching`, mostrar o spinner no próprio botão acionado, indicar `aria-busy` e impedir pedidos concorrentes no mesmo controle de impressão.
2. **Preparação.** Reutilizar `POST /api/finance/receipts/print` com `{ congregationId, receiptId, format: "pdf" }`. Manter credenciais da mesma origem, `no-store`, rejeição de redirecionamento, cancelamento e limite de **30 segundos** até a leitura do corpo. Funcionar mesmo sem os métodos estáticos `AbortSignal.any` ou `AbortSignal.timeout`.
3. **Validação.** Exigir resposta bem-sucedida, tipo `application/pdf` e assinatura inicial `%PDF-`. Criar `comprovante.pdf` e verificar `navigator.canShare({ files: [file] })` com o arquivo real. Se aceito, enviar exclusivamente `navigator.share({ files: [file] })`. Sem título, texto, URL, campo adicional ou tentativa por outro canal.
4. **Toque adicional.** O [WebKit limita a duração da ativação do usuário](https://webkit.org/blog/13862/the-user-activation-api/). Se `navigator.userActivation?.isActive` for `false` ou a primeira chamada falhar com `NotAllowedError`, passar a `ready` e exibir **Escolher aplicativo**. Se o indicador estiver ausente, tentar o compartilhamento uma vez. O segundo toque consome o mesmo arquivo imediatamente, sem nova espera, geração, consulta ou auditoria. Nova recusa encerra a tentativa com erro recuperável.
5. **Validade.** Manter o PDF pendente apenas em memória por até **30 segundos a partir da preparação completa do arquivo**, sem renovar o prazo em uma recusa. Conferir a hora também no toque após suspensão. Vencido o prazo, voltar à ação original e exigir nova solicitação explícita. O limite de preparação, a validade do arquivo e o intervalo de atualização de Lançamentos são independentes.
6. **Encerramento.** Ao concluir o compartilhamento ou receber `AbortError` do seletor, voltar a `idle` silenciosamente. Uma falha de rede ou tempo excedido durante o pedido tem tratamento de erro. Após falha recuperável, **Tentar novamente** prepara outra cópia autorizada. Cancelar ou retornar ao Eklesias nunca dispara outra impressão.

**Descarte.** Cancelar preparação e retirar cópia pendente ao ocultar a tela antes do envio, sair da página, fechar o detalhe ou a confirmação, iniciar outro atendimento, trocar unidade, versão ou sessão, ou detectar perda de acesso. Ignorar conclusões tardias. Enquanto o seletor já está aberto, a perda de foco pode ser normal. Não rearmar uma cópia pendente se uma recusa chegar com a página oculta ou após descarte. Uma cópia já entregue a outro aplicativo está fora do controle do Eklesias.

**Retomada.** Preservar as [quatro otimizações existentes](../../finance/validacao-impressao-e-retomada.md). Em Lançamentos, uma volta passiva antes de 30 segundos da atualização válida não provoca releitura por si só. Na primeira retomada elegível, atualizar a lista uma vez e conferir o detalhe somente quando necessário, sem apagar a tela. Preservar posição, foco e contexto enquanto válidos. Mudanças comunicadas por outra aba, acesso perdido e reconexão seguem as regras atuais. Evitar consultas periódicas ou extras para descobrir o aplicativo escolhido.

## 5. Documento, privacidade e integridade

- **Mesmo PDF térmico do Android.** Página única de 58 mm, margens laterais de 5 mm, área útil de 48 mm e altura calculada pelo conteúdo. A referência física é a cabeça de 384 pontos a 203 DPI. Conferir a escala no papel, inclusive se o Thermer aplicar margens próprias.
- **Mesma informação.** Logo opcional, igreja, congregação, título, pessoa ou identificação coletiva, data, horário original em `America/Sao_Paulo`, forma de pagamento, itens, classificações, total em reais, mensagens, endereço, CNPJ aplicável e rodapé **EKLESIAS**. Preservar acentos, quebras e marcações **CANCELADO** ou **SUBSTITUÍDO**. Nunca truncar um comprovante para fazê-lo caber.
- **Gravação independente.** Sem impressão de rascunho ou de resultado ambíguo. Recuperar uma gravação incerta pela mesma chave de operação. Erros, desistência, continuação e reimpressão não criam novo lançamento, comprovante ou movimentação de saldo.
- **Autorização e auditoria atuais.** Validar novamente origem, sessão, `finance.view`, capacidade, perfil, igreja, congregação, comprovante e exclusão lógica no servidor. Preservar RLS. Gerar, conferir a situação e registrar a solicitação antes de liberar o arquivo. O registro conta pedidos, inclusive se o usuário cancelar depois. Uma continuação gera zero novos registros. Uma tentativa deliberada posterior exige nova autorização. Uma mudança remota ainda desconhecida pelo aparelho não revoga bytes já recebidos.
- **Minimização.** Resposta `private, no-store`. Sem link público na impressão, dados bancários, CPF, notas internas, tokens, identificadores no nome do arquivo, conteúdo em logs ou persistência em cache da PWA. A escolha de outro destino no iOS pode entregar o PDF a terceiros. Usar somente dados fictícios nos testes e orientar a equipe a conferir o destino.
- **Limites de escopo.** Reutilizar a rota, o gerador e a auditoria. Sem novo backend, migração, permissão, SDK, aplicativo nativo, integração Bluetooth direta, esquema de URL privado, conversão automática para imagem ou alteração do comprovante digital.

## 6. Respostas visíveis

Reutilizar as mensagens de impressão atuais. Mostrar uma falha local com `role="alert"` e manter a confirmação financeira quando houver. Não anunciar sucesso físico.

| Situação | Mensagem e ação |
| --- | --- |
| Contexto inseguro, API ausente ou PDF recusado por `canShare` | “Este dispositivo não permite compartilhar o PDF. Tente imprimir em outro dispositivo.” |
| Seletor aberto sem Thermer | O operador pode consultar **Mais** ou cancelar. O Eklesias não conhece a lista de destinos. Nenhuma troca automática de canal. |
| Desistência no iOS ou no Thermer | Sem alerta de falha financeira. Permitir nova impressão por iniciativa do operador. |
| Rede, tempo excedido, corpo inválido, erro de entrega ou segunda recusa | “Não foi possível abrir a impressão.” Na confirmação, “Não foi possível abrir a impressão. O lançamento continua confirmado.” Oferecer **Tentar novamente**. |
| `409` | “A situação do comprovante mudou. Atualize a página antes de imprimir.” Bloquear a cópia desatualizada. |
| `422` por limite do PDF | “Este comprovante é longo demais para o PDF. Imprima pelo desktop.” Não emitir cópia parcial. |
| `422` por revisão de dados | “Confira os dados do comprovante antes de imprimir.” Bloquear a entrega. |
| `401` ou `403` | “Atualize a página ou entre novamente para verificar seu acesso.” Descartar arquivo e links. Fechar o detalhe e invalidar a leitura, ocultar conteúdo da consulta avulsa ou manter somente a confirmação sem ações sensíveis, conforme a origem. |

## 7. Critérios de aceite da fase única

| ID | Evidência exigida |
| --- | --- |
| A1 | No iPhone, entrada e saída por **Salvar e imprimir** gravam uma vez, usam o ID confirmado e mantêm o atendimento. **Salvar** sozinho não imprime. A reimpressão mantém o mesmo ID e o saldo. |
| A2 | Detalhes e consulta avulsa usam o PDF correto. Conferir histórico, agrupado, permissão de consulta, telas estreitas e paisagem, cartões, spinner, foco e separação do digital. Zero pop-ups, seletor de largura ou impressão automática ao abrir URL. |
| A3 | Cada entrega usa um único arquivo privado. Exercitar demora, segundo toque, cancelamento, duplo toque, expiração, falha, ausência de API e recusa do PDF. Sem solicitação ou auditoria duplicada na continuação. |
| A4 | Nenhum envio tardio, cruzamento entre unidades ou reutilização após alteração conhecida. Cobrir negativas de acesso, histórico alterado e retomadas curtas e longas na PWA e no Safari. |
| A5 | Android com RawBT, desktop e fluxo anterior do iPad preservados. O relatório identifica separadamente a simulação do seletor, o recebimento pelo aplicativo real e a impressão física. |
| A6 | Na GoldenSky real, a partir do Safari e da PWA, o Thermer aparece, recebe o PDF, permite confirmar e imprime uma cópia completa por confirmação. Conferir escala, legibilidade, total, acentos, rodapé e marcações históricas. Cancelamentos voluntários geram zero cópias. |

O aceite técnico pode ser documentado independentemente do teste em papel. Para declarar a combinação compatível, exigir A6 com versões e resultados registrados. Uma incompatibilidade deve indicar onde a sequência parou e preservar o caminho já validado no Android e no desktop. Publicações em staging e produção dependem de autorização específica.
