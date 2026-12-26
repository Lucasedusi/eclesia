# Impressão térmica no iPhone com o Thermer

**Verificação local de 26/12/2026 · Uma fase · Base `ecff96e` · Revisão funcional `955991a`**

[Especificação](../superpowers/specs/2026-12-26-finance-iphone-thermal-printing-design.md) e [plano](../superpowers/plans/2026-12-26-finance-iphone-thermal-printing.md).

## O que foi verificado

O caminho do iPhone usa o mesmo gerador térmico do Android. O Eklesias prepara e oferece `comprovante.pdf` ao seletor nativo. O sistema operacional lista os destinos e o operador escolhe o Thermer. A simulação de compartilhamento examina o arquivo entregue pelo navegador. O recebimento pelo aplicativo e a impressão em papel continuam pendentes.

| Critério | Resultado | Evidência |
| --- | --- | --- |
| A1 · Gravação e reimpressão | Verificado em ambiente local | **Salvar** aguardou a ação de imprimir. **Salvar e imprimir** aguardou a confirmação. Na perda simulada da resposta, a mesma chave recuperou um lançamento e um comprovante. A continuação manteve o contador em 1. Uma reimpressão explícita elevou o contador a 2 com o mesmo ID. |
| A2 · Interface | Verificado em navegador | A ação do detalhe ofereceu o PDF e o cartão digital abriu seu próprio diálogo. A consulta com `imprimir=1` e preferência anterior de 80 mm aguardou o toque. Foram verificados os cartões entre 320 e 760 px e a apresentação a partir de 761 px, foco e permissão de consulta. |
| A3 · Entrega | Verificado com seletor simulado | O navegador recebeu um arquivo de tipo `application/pdf` com início `%PDF-`, sem outro campo. Segundo toque, rotação e duplo acionamento mantiveram uma única solicitação. Os testes cobriram cancelamento, expiração, formato inválido, tempo excedido e indisponibilidade de compartilhamento. |
| A4 · Retomada | Verificado em navegador | O arquivo foi descartado ao fechar a confirmação, iniciar outro atendimento, mudar de unidade, ocultar a página durante o preparo ou receber uma negativa de acesso. A volta curta não releu a lista. A volta após 30 segundos permitiu uma atualização e nenhuma nova impressão. |
| A5 · Outras plataformas | Regressão automatizada aprovada. Conferência física pendente | As simulações preservaram a entrega do PDF no Android, o quadro de impressão no desktop e os controles de largura no iPad. |
| A6 · GoldenSky com Thermer | Pendente | O ambiente local não dispõe do iPhone da equipe com o Thermer e a GS-MTP5S. A presença do destino, a conexão Bluetooth, a escala e a saída no papel precisam de teste real. |

## Como reproduzir a verificação técnica

- Node 24.21.0, instalação pelo lockfile, servidor Next.js em compilação de produção e Supabase local descartável, sem vínculo com serviços remotos. Os volumes de trabalho existentes foram preservados. Cópias temporárias dos auxiliares apontaram as duas seleções para a base fictícia `iphonethermal` com API na porta 56321. Os servidores de teste rodaram em loopback, um por vez.
- A versão anterior abriu uma segunda página nos testes de entrada e saída no iPhone. Os testes unitários reproduziram a ausência dos métodos estáticos de `AbortSignal` e a recusa tardia que deixava o PDF pronto em uma página oculta. As mesmas verificações passaram após as mudanças.
- `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test`, `npm run build` pelo auxiliar local e `git diff --check` passaram. O primeiro lint identificou um import sem uso apenas na cópia temporária do auxiliar de teste. A cópia foi corrigida e o comando completo passou sem avisos. O Vitest aprovou 1.840 testes em 250 arquivos, incluindo 78 verificações na seleção de impressão, rotas e controles móveis.
- Playwright com um trabalhador e sem repetição automática. Rodar a seleção da tarefa 4 em 3217. Em 3268, executar `phase4-e2e` e `e2e` sem filtros conforme o plano. A configuração nomeia o projeto `chromium`. A suíte `finance-iphone-print.spec.ts` seleciona explicitamente WebKit com o perfil iPhone 13 e verifica o navegador em execução. Compartilhamento e diálogos de impressão foram simulados.
- Foram 89 execuções aprovadas em 3217 e 74 em 3268 (32 de retomada e atualização da PWA, 42 da seleção que inclui recuperação). As seleções têm casos em comum. A soma de 163 execuções considera apenas as rodadas finais e inclui os três cenários de impressão em WebKit. Nenhum teste das seleções finais foi ignorado.

## Roteiro para aceite físico

Em uma origem HTTPS autorizada, usar somente comprovantes fictícios. Registrar a revisão do Eklesias, modelo do iPhone, versões do iOS e do Thermer e configuração de papel. Manter o Android desconectado da impressora durante o teste do iPhone.

1. No Thermer, localizar a GoldenSky GS-MTP5S e imprimir o teste do próprio aplicativo. Conferir permissões, conexão e eventuais limitações da licença.
2. Pelo app Arquivos, compartilhar um PDF térmico de 58 mm e escolher o Thermer. Se necessário, procurar em **Mais**. Conferir se o aplicativo recebe o arquivo e imprime sem margens excessivas.
3. No Safari e depois no Eklesias da Tela de Início, testar **Salvar e imprimir** em entrada e saída. Se aparecer **Escolher aplicativo**, tocar uma vez. No Thermer, conferir e confirmar. Reimprimir um atendimento agrupado e uma versão cancelada ou substituída.
4. Conferir uma cópia por confirmação, largura útil de 48 mm (384 pontos a 203 DPI), acentos, nomes longos, horário, itens, total, situação e rodapé **EKLESIAS**. Comparar o mesmo conteúdo no Android com RawBT e no desktop.
5. Cancelar no seletor e no aplicativo separadamente. Voltar antes e depois de 30 segundos, bloquear e desbloquear o aparelho e repetir o atendimento. Verificar zero cópias involuntárias, nenhuma repetição da gravação financeira e manutenção do contexto enquanto a sessão continuar ativa.

Registrar por ambiente os pedidos, confirmações, desistências, cópias corretas, extras e falhas. Identificar onde uma falha ocorreu, sem anexar dados de membros ou links privados. A publicação em staging e a liberação em produção continuam sujeitas a autorização.
