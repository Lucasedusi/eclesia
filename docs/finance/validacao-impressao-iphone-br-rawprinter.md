# Validação da impressão ESC/POS no iPhone

**Financeiro · 26/12/2026 · Fase única**

[Especificação](../superpowers/specs/2026-12-26-finance-iphone-escpos-br-rawprinter-design.md) · [Plano](../superpowers/plans/2026-12-26-finance-iphone-escpos-br-rawprinter.md)

## O que foi verificado

A prova anterior, relatada pelo operador, demonstrou impressão contínua com acentos e símbolo ao compartilhar um arquivo de teste `.escpos` com o BR RawPrinter no iPhone. O teste anterior começou fora do EKLESIAS. Para confirmar o resultado da integração, ainda é preciso imprimir a partir do Safari e da PWA instalada.

A implementação solicita `comprovante.escpos` no iPhone. O servidor gera os comandos sobre o comprovante autorizado e registra uma solicitação antes de entregar o arquivo. Um novo toque em **Escolher aplicativo** usa o mesmo arquivo enquanto válido. **Usar PDF** é uma ação opcional para cancelamento ou incompatibilidade e exige outra solicitação autorizada. O contador mede pedidos de impressão. O navegador não informa quantas cópias saíram no papel.

| Critério | Verificação | Situação |
| --- | --- | --- |
| A1 | Entrada, saída, salvar sem imprimir, confirmação, reimpressão e recuperação de resposta incerta. A recuperação verificou o ID e as contagens de gravações e pedidos. | Aprovado em testes automatizados. |
| A2 | Gerador com valores de R$ 100,00 e R$ 23,45, horário original, CP860, recebimentos agrupados, histórico, total longo, controle de largura e logotipo opcional. Conferência independente dos 128 caracteres estendidos contra o codec CP860. | Aprovado em testes automatizados. |
| A3 | Cabeçalhos e integridade do binário, perfil de consulta e unidade indevida, auditoria, falha de rede, expiração, troca de unidade, cancelamento e PDF solicitado separadamente. | Aprovado em testes automatizados. |
| A4 | Quadro HTML e foco no desktop, PDF no Android, seleção legada no iPad, compartilhamento digital independente e retomada após mudança de aba. | Aprovado em testes automatizados. |
| A5 | Entrega pelo menu nativo, leitura pelo BR RawPrinter e saída térmica na GS-MTP5S a partir da versão integrada. | Pendente nos dois ambientes de iPhone. |

## Evidência técnica local

Código e suítes na revisão `fe887d9` sobre a base aprovada `55619ed`. Node 24.21.0 e dependências do lockfile. Bancos Supabase descartáveis e sessões fictícias, sem vínculo com serviço remoto. Para manter os volumes locais existentes intactos, as cópias temporárias dos auxiliares apontaram para `escpos58a` (API 58421) e `escpos58b` (API 58521). Os aplicativos permaneceram nas portas 3217 e 3268. Esses nomes e portas de laboratório não integram o código do produto.

Ao preparar o ESC/POS ou o PDF alternativo do iPhone, o servidor faz uma leitura adicional de `receipt_status` no Supabase após registrar o pedido. Se o comprovante mudou durante o registro, o pedido continua contado e o servidor devolve conflito (409) sem entregar a cópia desatualizada. **Escolher aplicativo** reutiliza o arquivo já preparado e dispensa nova leitura. Os fluxos de desktop e Android conservam as consultas anteriores.

Os testes também cobrem o cancelamento enquanto o seletor mantém a página oculta. Nesse caso, a interface pode oferecer **Usar PDF** sem conservar o arquivo ESC/POS para reenvio. O teste de compartilhamento digital após a impressão verifica o envio do link sem anexos e sem novo pedido térmico.

| Verificação | Resultado final |
| --- | --- |
| `npm run lint -- --max-warnings=0`, `npm run typecheck` e `git diff --check` | Aprovados |
| `npm test` | 1.889 testes aprovados em 252 arquivos |
| `npm run build` pelo auxiliar local nas duas cópias | Aprovado |
| Playwright em 3217 com a seleção da tarefa 4 | 92 de 92 aprovados |
| Playwright em 3268 com `phase4-e2e` | 32 de 32 aprovados |
| Playwright em 3268 com `e2e` e a seleção fixa de recuperação | 42 de 42 aprovados |

O seletor foi simulado. A suíte `finance-iphone-print.spec.ts` solicita WebKit com perfil iPhone 13 e confere o navegador em execução. Os testes observaram o arquivo entregue ao compartilhamento e não substituem o menu nativo nem a impressora. A bateria de 29 casos específicos de impressão já faz parte da seleção maior.

**Reprodução.** Usar a tarefa 4 do plano, um trabalhador e zero repetições automáticas. O laboratório de 3217 precisa de membros fictícios suficientes para duas páginas da busca por “Cadastro simulado”. A amostra básica não os continha. Após incluir 30 nomes de teste, os três casos de paginação passaram. A execução simultânea dos laboratórios excedeu os 2 GiB disponíveis no Docker local, com eventos de falta de memória no armazenamento. Nessa rodada ocorreram falhas de retomada e de invalidação de link. As verificações finais foram executadas em série, com o armazenamento saudável, sem alterar limites de tempo ou expectativas dos testes.

## Como repetir o teste em papel

Em origem HTTPS autorizada, usar dados fictícios e a mesma versão do sistema nos dois ambientes. Registrar modelo do iPhone, versões do iOS e BR RawPrinter, revisão do EKLESIAS, perfil e configuração de confirmação do aplicativo. Conectar apenas o aparelho em teste. Manter papel de 58 mm, uma cópia, **Imprimir em partes** desativado e tamanho dos blocos em branco. Se a impressão iniciar ao receber o arquivo, aguardar o fim antes de tocar novamente.

1. Com a igreja de teste e uma marca configurada, registrar Dízimo de R$ 100,00 e Oferta de R$ 23,45. Usar **Salvar e imprimir**. Se surgir **Escolher aplicativo**, tocar uma vez. Conferir se o seletor apresenta o BR RawPrinter, inclusive em **Mais**.
2. Conferir no destino o recebimento de `comprovante.escpos`. Comparar com a mesma entrada em PDF. Anotar tempo do primeiro movimento do papel até o fim e pausas. Verificar marca da igreja, acentos, data e hora, dois itens, total de R$ 123,45 e rodapé EKLESIAS. Conferir legibilidade e margens na área útil de 48 mm.
3. Testar também uma saída, histórico cancelado ou substituído, consulta e reimpressão. Conferir uma cópia por envio e nenhum novo lançamento ou alteração de saldo ao reimprimir.
4. Cancelar antes de escolher o destino. Conferir zero cópias e nenhuma repetição na volta. Escolher **Usar PDF** explicitamente e verificar que o menu se abre com apenas o PDF térmico. Reabrir detalhes antes e depois de 30 segundos.
5. Repetir nos dois ambientes. Em caso de falha, indicar a última etapa alcançada entre preparo, seletor, aplicativo e papel. O uso do PDF não substitui o aceite do ESC/POS. Registrar resultados sem nomes, dados financeiros reais, links privados ou imagens de comprovantes reais.

| Ambiente | Resultado a registrar | Estado |
| --- | --- | --- |
| iPhone no Safari | Versões, destino, arquivo, cópias, tempo, pausas e legibilidade | Pendente |
| iPhone pela Tela de Início | Mesmos pontos e retorno à PWA | Pendente |
| Android com RawBT | PDF térmico de 58 mm e uma cópia por envio | Regressão física pendente |
| Desktop | Diálogo direto, largura, foco e impressão física | Regressão física pendente |

Sem acesso ao conjunto físico nesta execução. Em caso de incompatibilidade, preservar o acesso ao PDF e reverter apenas a seleção de formato do iPhone se necessário. Nenhuma publicação decorre desta validação.
