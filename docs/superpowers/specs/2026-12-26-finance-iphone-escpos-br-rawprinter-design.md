# Comprovantes térmicos no iPhone com ESC/POS e BR RawPrinter

**Especificação para revisão · Fase única · 26/12/2026 · Base local `d9d9ef5`**

[Plano de implementação](../plans/2026-12-26-finance-iphone-escpos-br-rawprinter.md) · [Fluxo anterior do iPhone](2026-12-26-finance-iphone-thermal-printing-design.md) · [Impressão e retomada](2026-12-24-finance-print-and-resume-design.md)

## 1. Resultado esperado

No Financeiro do EKLESIAS, o operador deve conseguir imprimir um comprovante de 58 mm no iPhone com a fluidez observada na prova de conceito, mantendo os botões atuais e o conteúdo financeiro completo.

**Salvar e imprimir ou Imprimir comprovante → Compartilhar do iOS → BR RawPrinter → GoldenSky GS-MTP5S.**

O EKLESIAS entrega um arquivo. O operador escolhe o destino e o BR RawPrinter controla a comunicação Bluetooth e a eventual confirmação. O aplicativo pode estar configurado para imprimir ao receber o arquivo. Uma única ação nunca deve despachar duas cópias.

### Evidência e limite da prova

O operador relatou pausas tanto no PDF recebido da PWA quanto na reimpressão do mesmo PDF pela biblioteca do aplicativo. Ao enviar um `.escpos` pelo menu Compartilhar do iPhone, obteve impressão contínua, acentos e logotipo. A amostra 04 usava texto CP860 e um símbolo monocromático de 96 × 96 pontos. O teste sustenta a escolha do formato. A causa exata das pausas permanece indeterminada.

**Pendente de aceite físico** — o Safari e a PWA instalada precisam entregar o arquivo gerado pelo sistema com o nome correto e o BR RawPrinter disponível como destino. O [BR RawPrinter declara suporte a ESC/POS](https://apps.apple.com/br/app/br-rawprinter/id6751583298). A [Web Share API](https://www.w3.org/TR/web-share/) deixa a escolha dos destinos a cargo do ambiente. Um resultado positivo em `canShare` ou a conclusão de `share` não atesta qual aplicativo recebeu o arquivo nem se houve impressão.

## 2. Escopo e decisões propostas

| Ambiente ou ação | Contrato da entrega |
| --- | --- |
| iPhone identificado pelo mecanismo atual, em Safari e PWA | Priorizar `comprovante.escpos`. Usar o PDF térmico como alternativa explícita em caso de incompatibilidade. |
| Android, inclusive PWA | Preservar `comprovante.pdf` de 58 mm, seletor nativo e RawBT. |
| Desktop, inclusive macOS | Preservar HTML em quadro isolado, spinner no botão e diálogo do navegador. |
| iPad, iPadOS identificado como Mac com toque e iPod | Preservar `ios-legacy` e suas opções atuais de largura. |
| Comprovante digital | Manter compartilhamento, link, PDF digital e permissões próprios. |
| Outros módulos, extratos e eventos | Sem alterações. |

O aparelho continua identificado por `receiptPlatform`. Largura, orientação e presença de compartilhamento governam apresentação ou capacidade, sem reclassificar o dispositivo.

**Alternativas avaliadas.** O PDF atual mantém a tipografia e já funciona no iPhone, mas apresentou pausas. A geração de ESC/POS no servidor reutiliza o comprovante autorizado, evita enviar a página inteira como imagem e preserva o caminho que funcionou no equipamento. Em troca, a tipografia passa a depender da fonte interna. Gerar no navegador exigiria transferir os dados estruturados e reproduzir ali as regras do documento. Por isso, a proposta adota a geração no servidor. Base64 e TXT ficam restritos à prova de conceito.

A fase inclui geração, entrega, regressão e aceite físico. Ficam fora aplicativo nativo, seleção forçada do BR RawPrinter, comunicação Bluetooth pelo site, novos serviços externos, mudança de banco, SDK, novo seletor de formatos e impressão silenciosa pelo EKLESIAS.

## 3. Jornada do operador

1. **Salvar** conclui o lançamento e aguarda a ação de imprimir. **Salvar e imprimir** só prepara a cópia depois de obter o ID confirmado, com o atendimento visível e ativo. Uma resposta financeira ambígua segue a recuperação pela mesma chave. Manter “Lançamento confirmado.” mesmo se a impressão falhar.
2. **Reimpressão** nos detalhes, em comprovantes agrupados, históricos e na consulta avulsa usa a versão escolhida. Abrir um endereço com `imprimir=1` no iPhone continua exigindo toque. Nenhum novo lançamento, comprovante, saldo ou gravação por retorno do aplicativo.
3. **Preparo** mantém os dois cartões móveis, o spinner dentro da ação, o foco e a proteção contra toque duplo. Sem página intermediária, seletor de largura, instruções permanentes, link público ou impressão pelo navegador no iPhone.
4. **Compartilhamento** oferece apenas um arquivo, sem título, URL ou texto adicional. Se o gesto expirar, o mesmo botão passa a **Escolher aplicativo**. O toque reutiliza a cópia pendente. Depois de compartilhar, a tela de origem continua disponível enquanto o acesso for válido.
5. **Retorno** mantém as quatro otimizações de retomada existentes. Uma volta passiva em menos de 30 s da atualização válida não inicia releitura. Na primeira volta elegível, atualizar a lista uma vez e conferir o detalhe quando necessário. Preservar exceções de reconexão, invalidação e perda de acesso. Nenhuma retomada reenvia o comprovante.

## 4. Conteúdo e perfil de impressão

Partir do mesmo `ThermalReceipt` produzido por `toThermalReceipt`. Preservar a ordem e a semântica do documento, inclusive igreja, congregação, título conforme entrada ou saída, situação, pessoa ou identificação coletiva, data e hora original em `America/Sao_Paulo`, pagamento, todos os itens, departamento, classificação, valores, total, mensagens, endereço e CNPJ válido quando aplicáveis. Destacar **CANCELADO** e **SUBSTITUÍDO** acima da identificação da pessoa. Encerrar com **EKLESIAS**.

Amostra ilustrativa para uma entrada fictícia, com campos opcionais omitidos. A impressão real usa os dados autorizados da instituição.

```text
         IGREJA EXEMPLO
        Congregação Sede
  Comprovante de contribuição
 ------------------------------
Pessoa fictícia
Data: 24/12/2026 às 15:34
Pagamento: Pix
 ------------------------------
Dízimo                R$ 100,00
  Congregação
Oferta                 R$ 23,45
  Missões
 ------------------------------
        TOTAL R$ 123,45
 ------------------------------
 Obrigado por sua contribuição.
  Deus ama quem dá com alegria
            EKLESIAS
```

| Elemento | Regra proposta |
| --- | --- |
| Papel e fonte | [GoldenSky GS-MTP5S](https://www.goldensky.com.br/informatica-eletronicos/impressoras/mini-impressora-portatil-bluetooth-termica-58mm-android-ios-805), bobina 58 mm, área útil 48 mm, 384 pontos a 203 DPI. Fonte A de 12 × 24, com 32 colunas físicas. Reservar a última coluna como na prova, até 31 posições normais e 15 em largura dupla. |
| Texto | Normalizar em NFC, usar [CP860](https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/PC/CP860.TXT) com [ESC t 3](https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/esc_lt.html). Usar espaço comum para os espaços monetários e equivalentes simples para aspas e travessões tipográficos. Preservar acentos. Se sobrar caractere sem representação fiel, oferecer PDF antes de gerar ou auditar uma cópia incompleta. |
| Diagramação | Centralizar cabeçalho e rodapé. Destacar pessoa, situação e total. Quebrar por palavras e depois por caracteres codificados. Manter valores inteiros à direita. Se não couberem com o rótulo, usar linha própria. Reduzir o destaque do total para largura normal antes de separar rótulo e valor. Sem reticências ou arredondamento adicional. |
| Logotipo | Usar a marca da igreja já carregada pelo serviço. A amostra usava o símbolo do EKLESIAS apenas para teste. Preservar proporções em tela branca de 96 × 96 pontos, 1 bit por ponto, uma imagem centralizada por [GS v 0](https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/gs_lv_0.html). São 1.152 bytes de imagem. Logo ausente, inválido, vazio ou ilegível pelo decodificador pode ser omitido. Preservar o texto. |
| Comandos | Inicializar com `ESC @`, imprimir a imagem opcional, selecionar CP860 e usar somente alinhamento, negrito, tamanho, texto e avanço controlados pelo gerador. Restaurar estilo normal, alinhamento à esquerda e tabela 0, com três avanços de linha após o rodapé. Sem corte, gaveta, campainha ou alteração persistente. |

Somente o gerador pode emitir comandos. Tratar todos os campos como texto, inclusive os nomes de igreja e de categorias. Separar quebras legítimas das sequências de controle antes da codificação. Bloquear a interpretação de `ESC`, `GS`, `FS`, `DLE`, NUL e demais controles vindos de dados. Preservar bytes altos válidos da CP860 e bytes da imagem no bloco de tamanho declarado. Nenhum fragmento binário fornecido pelo cliente entra no documento.

## 5. Contrato, autorização e auditoria

- Ampliar `POST /api/finance/receipts/print` para `format` igual a `html`, `pdf` ou `escpos`. Manter `congregationId`, `receiptId` e `format`, com esquema estrito, limite atual de 4.096 bytes, origem e tipo de conteúdo verificados. Admitir o único campo opcional `checkGlyphs` com valor literal `true` exclusivamente em `pdf`, solicitado pelo botão de compatibilidade do iPhone. Nenhum desses parâmetros concede acesso.
- Preservar autenticação, `finance.view`, capacidade de consulta, bloqueio de `VIEWER`, RLS, igreja derivada da sessão, escopo autorizado da congregação, ID da versão e exclusão lógica. Reutilizar `getFinanceReceipt`, `toThermalReceipt` e `recordPrintRequest`. Gerar em memória, conferir situação e registrar o pedido antes de enviar bytes. Se a auditoria falhar, reter o arquivo.
- Para ESC/POS, retornar `application/octet-stream`, disposição de anexo com o nome fixo `comprovante.escpos`, `X-Receipt-Bytes` com o tamanho decimal do documento original, `private, no-store`, `nosniff` e `no-referrer`. Validar tipo, tamanho positivo exato, início `1B 40` e término `1B 74 00 0A 0A 0A` no cliente. São verificações do formato desta aplicação. Manter HTML e PDF com os contratos existentes.
- Cada preparação entregue registra uma solicitação, mesmo se o seletor for cancelado. Uma continuação por toque adicional não gera outro pedido. O PDF solicitado explicitamente depois do ESC/POS é outra preparação autorizada e pode gerar outro registro. Uma interrupção após o registro não desfaz a auditoria. O contador não representa cópias físicas.
- Nada de CPF, dados bancários, notas internas, identificadores no nome do arquivo, bytes em logs, armazenamento local do documento ou cache do serviço da PWA. Após compartilhar, o destino pode reter uma cópia. Usar dados fictícios em todas as validações.

## 6. Compatibilidade e tratamento de falhas

Manter o limite de preparo de 30 s, incluindo a leitura do corpo. O prazo para o segundo toque é independente, de 30 s a partir do arquivo pronto, sem renovação. Usar o arquivo real em `navigator.canShare({ files: [file] })`. Com [ativação transitória](https://webkit.org/blog/13862/the-user-activation-api/) ausente como propriedade, tentar uma vez. Com valor falso ou primeira recusa `NotAllowedError`, oferecer o toque adicional. Não insistir depois da segunda recusa.

| Evento no iPhone | Resultado |
| --- | --- |
| Contexto inseguro ou ausência de `share` ou `canShare` | Antes do POST, “Este dispositivo não permite compartilhar arquivos. Tente imprimir em outro dispositivo.” |
| `422 THERMAL_ESCPOS_UNSUPPORTED_TEXT` | “Alguns caracteres precisam do PDF para serem impressos.” Oferecer **Usar PDF** apenas para esse comprovante. |
| `canShare` recusa o ESC/POS, `TypeError` ou `DataError` no envio ou segunda recusa de permissão | “Não foi possível compartilhar o arquivo da impressora.” Oferecer **Usar PDF** e permitir nova tentativa consciente. |
| BR RawPrinter ausente do seletor | O operador pode procurar em **Mais** ou cancelar. Após `AbortError` no seletor ESC/POS, voltar ao botão original sem alerta. Disponibilizar **Usar PDF** discretamente no contexto atual. |
| **Usar PDF** | Novo toque explícito, mesmo ID e autorização renovada. Usar `format: "pdf"` com `checkGlyphs: true`, o layout térmico atual, validação de `%PDF-` e mesmo controle de gesto. Recusa ou cancelamento encerra a tentativa sem alternância automática. |
| `422 THERMAL_PDF_UNSUPPORTED_TEXT` no PDF alternativo | “Não é possível reproduzir todos os caracteres. Confira o comprovante no desktop antes de imprimir.” Bloquear o envio incompleto, sem auditoria dessa preparação ou nova oferta de PDF. |
| Atraso, rede, corpo truncado, tipo incorreto, erro de auditoria ou falha inesperada | Manter a mensagem de falha atual e **Tentar novamente**. Não enviar conteúdo defeituoso nem trocar de formato para contornar o erro. |
| `401`, `403`, `409` ou `422` de revisão | Preservar as negativas e o descarte atuais, inclusive bloqueio de versão desatualizada. Sem alternativa de PDF. Manter a orientação para desktop se o próprio PDF for longo demais. |

A ação **Usar PDF** é contextual, separada do comprovante digital e ausente no caminho bem-sucedido. Retirar a oferta ao iniciar qualquer nova tentativa ou trocar de contexto. Sem cópia pendente após cancelamento. Não anunciar impressão concluída, abrir dois seletores, disparar download ou imprimir na volta.

**Proteção do PDF alternativo.** Com `checkGlyphs` ativo, conferir os caracteres de cada linha já normalizada e composta com a fonte efetivamente usada, antes de registrar a solicitação. A [biblioteca PDF já disponível](https://pdf-lib.js.org/docs/api/classes/pdffont#getcharacterset) expõe os caracteres da fonte. A proposta mantém as fontes atuais e orienta o uso do desktop quando ambas as saídas do iPhone forem insuficientes. O pedido Android segue sem a opção e sem alteração de comportamento.

Descartar a preparação e o arquivo pendente ao expirar, fechar a confirmação ou detalhe, mudar atendimento, unidade, sessão ou versão, perder acesso, sair da página ou ocultá-la antes do envio. Invalidar respostas tardias. Durante o seletor aberto o iOS pode ocultar a tela. Uma recusa tardia com a página oculta nunca deve rearmar o arquivo.

## 7. Aceite da entrega única

| ID | Resultado verificável |
| --- | --- |
| A1 | Salvar, salvar e imprimir, recuperar confirmação incerta e reimprimir operam sobre o ID correto. Uma única gravação financeira e uma auditoria por pedido preparado. Sem repetição por gesto, cancelamento ou retomada. |
| A2 | Arquivo íntegro, campos e valores completos, CP860, logo opcional, entradas, saídas, históricos, agrupados e limites de largura. Texto externo incapaz de introduzir comandos. |
| A3 | Somente o arquivo autorizado chega ao compartilhamento. Cobrir negativas, falha de auditoria, expiração, trocas de contexto, acessibilidade, cartão digital independente e alternativa explícita de PDF. |
| A4 | Desktop, Android, iPad, comprovante digital e otimizações de retomada passam nas respectivas regressões. |
| A5 | No iPhone físico, registrar separadamente Safari e PWA em HTTPS, versões, destino visível, recebimento e resultado no papel. Cada ambiente deve imprimir uma cópia completa por envio do caso de referência, sem as pausas recorrentes do PDF, com acentos, marca configurada, total de R$ 123,45 e rodapé. Confirmar saída, histórico, reimpressão e cancelamento antes de escolher o destino. |

A aprovação de A5 exige o caminho `.escpos` iniciado pelo EKLESIAS. PDF, simulação do seletor e compartilhamento anterior por outro aplicativo são evidências distintas. Se houver incompatibilidade, localizar a etapa e manter disponível o caminho do PDF. A reversão retorna apenas a seleção do iPhone para o PDF anterior. Publicação em staging e produção exige autorização própria.
