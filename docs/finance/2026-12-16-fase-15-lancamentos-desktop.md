# Fase 15 · Entradas, saídas e correções no computador

16 de dezembro de 2026 · Base local `c719656` · Continuação da [Fase 14](2026-12-15-fase-14-mobile.md).

## Checklist

- [x] 15.1 Medir a área visível, a rolagem e o tamanho das rotas antes das mudanças.
- [x] 15.2 Manter o formulário em um painel lateral único, com largura e espaçamento adaptáveis.
- [x] 15.3 Mostrar o filtro de congregação permitido antes da busca por nome e indicar o carregamento.
- [x] 15.4 Melhorar os seletores locais para listas longas, teclado e busca por partes do nome.
- [x] 15.5 Manter o total e as ações de gravação visíveis durante a rolagem.
- [x] 15.6 Permitir voltar da conferência ao campo da seção correspondente.
- [x] 15.7 Facilitar o acesso ao comprovante confirmado e retirar a confirmação anterior ao iniciar outro preenchimento.
- [x] 15.8 Exibir as mudanças e a diferença de valor calculada em centavos na correção, com justificativa obrigatória.
- [x] 15.9 Revisar foco, atalhos, mensagens de validação e acionamento acidental pelo teclado.
- [x] 15.10 Proteger a operação durante o envio de anexos e a recuperação de resposta perdida.
- [x] 15.11 Comparar as versões e validar os fluxos afetados no laboratório local.
- [ ] 15.12 Publicar em staging e homologar em etapa posterior.

## Uso no dia a dia

O formulário aberto acima de 760 px de largura útil reúne identificação, recebimento ou pagamento, dados e conferência. A abertura em telas de até 760 px mantém o fluxo guiado. O painel conserva o modo escolhido na abertura ao redimensionar a janela. Importações bancárias e transferências mantêm seus fluxos próprios.

| Ação | Resultado esperado |
| --- | --- |
| Buscar membro | O filtro de congregação aparece antes do nome, se permitido. A partir de três caracteres na busca por nome, o indicador aparece durante a espera de 300 ms e a consulta. É possível navegar com setas, selecionar com Enter ou trocar a pessoa. |
| Selecionar categoria | A lista abre junto ao campo. A busca por “culto oferta” encontra “Oferta de culto”. Escape fecha a lista e conserva a seleção anterior. |
| Conferir | Cada lápis retorna à seção correspondente. O total do rascunho fica no rodapé e não altera o saldo. |
| Salvar e continuar | Após a confirmação, mantém data, caixa, forma de pagamento, categoria e departamento. Limpa pessoa, valor e anexos. O mês de referência volta a acompanhar a data. Nas saídas, preserva o tipo de identificação. |
| Salvar e fechar | Volta à listagem após confirmação. O aviso dura 3,5 segundos. As ações do comprovante continuam nos detalhes do lançamento. |
| Salvar e imprimir | Com permissão, reserva a janela e encaminha para impressão após o servidor confirmar. Se o navegador bloquear a janela, é possível abrir o comprovante na confirmação sem repetir a gravação. |
| Compartilhar | Gera o link mediante solicitação. O usuário pode copiá-lo ou usar o compartilhamento nativo quando disponível. O aviso informa a validade. O X ou o início do próximo preenchimento retira a confirmação da tela. |
| Corrigir | Destaca as seções e campos alterados, mostra valor anterior, valor novo e diferença. Reverter o campo retira a indicação. O usuário informa a justificativa e usa **Salvar correção**. |

Em um campo de digitação da nova entrada ou saída, **Ctrl + Enter** ou **⌘ + Enter** salva e continua. Acrescentar **Shift** solicita impressão quando permitida. Enter sozinho em um campo de texto não grava. A seleção de opções, a composição de texto e as operações pendentes têm proteção contra o envio por atalho. O primeiro erro de validação direciona o foco ao campo correspondente.

As listas de opções usam os itens já autorizados do campo aberto. A partir de 20 opções, a ordenação usa português e comparação numérica. A busca ignora acentos, caixa e ordem das palavras. Dois ou mais termos inteiramente numéricos precisam corresponder a ocorrências numéricas separadas na descrição, inclusive quando o mesmo código se repete. Um único termo numérico admite busca parcial. Essa regra é compartilhada pelos seletores financeiros que usam `filterEntryOptions`, incluindo os do celular. A consulta de membros continua no servidor com as permissões existentes.

## Integridade

- Em caso de resposta incerta, **Verificar lançamento** reutiliza a mesma operação e preserva a intenção original de salvar, continuar ou imprimir.
- Um anexo com envio sem confirmação impede a gravação até que o usuário conclua o envio ou descarte o arquivo explicitamente.
- A correção conserva a revisão esperada, os anexos vinculados, os campos históricos e o bloqueio dos dados compartilhados com o atendimento.
- As alterações se concentram na apresentação e na interação. Não houve mudança em migrações, permissões, regras de saldo, cache, serviços financeiros ou dependências.

## Comparação local

As duas compilações de produção foram abertas no Chromium com um administrador de teste, sem service worker. A entrada inicia em pessoa cadastrada e a saída em sem identificação. O painel foi medido na abertura, com detalhes recolhidos. A medida corresponde à altura do conteúdo que excede a área de rolagem, em pixels CSS.

| Janela | Entrada antes | Entrada agora | Saída antes | Saída agora |
| --- | ---: | ---: | ---: | ---: |
| 768 × 650 | 753 | 136 | 569 | 60 |
| 1280 × 720 | 683 | 66 | 499 | 0 |
| 1366 × 768 | 635 | 0 | 451 | 0 |
| 1512 × 862 | 541 | 0 | 357 | 0 |
| 1920 × 1080 | 323 | 0 | 139 | 0 |

O campo de valor e as três ações ficaram visíveis na abertura nas cinco janelas, nos dois sentidos. O painel não apresentou rolagem horizontal. Resultados de busca, nomes extensos, dízimos, anexos, confirmações e correções podem exigir rolagem interna. A medição avalia o espaço ocupado. O tempo de trabalho de um tesoureiro e a latência em homologação ainda não foram medidos nesta fase.

### JavaScript das rotas

| Rota | Arquivos antes e depois | Antes em KiB gzip | Agora em KiB gzip | Variação em KiB |
| --- | ---: | ---: | ---: | ---: |
| Lançamentos | 14 | 273,4 | 278,1 | +4,7 |
| Importações bancárias | 11 | 177,4 | 179,0 | +1,6 |
| Comprovantes | 11 | 174,0 | 175,5 | +1,5 |

A medição usa os arquivos da compilação local por rota. Há arquivos compartilhados entre rotas. O acréscimo em Lançamentos foi de cerca de 1,7%. O teste com 300 categorias simuladas no navegador não registrou chamadas a Server Actions durante a busca e a seleção foi verificada separadamente com uma categoria válida do laboratório.

## Validação e limites

O laboratório utilizou Node.js 24.21.0, Next.js 16.3.5 e cópias locais isoladas do projeto, sem vínculo com um projeto remoto. O Supabase temporário recebeu as 156 migrações existentes e dados fictícios. A massa inicial tinha 3.500 membros, 38 unidades **incluindo a sede**, 40 caixas ou contas, 1.142 operações e 1.182 movimentos de saldo. A preparação verificou o escopo de sete perfis.

Os arquivos de código e teste modificados foram comparados com as cópias usadas na validação. O laboratório adaptou apenas o endereçamento local dos serviços e do contêiner para os testes que dependem deles. Lint, tipos e Vitest usaram uma cópia limpa, sem arquivos temporários do diretório de trabalho.

| Verificação | Resultado |
| --- | --- |
| `npm run lint -- --max-warnings=0` e `npm run typecheck` | Aprovados |
| `npm test` | 1.488 testes aprovados em 216 arquivos |
| `npm run build` | Compilação de produção concluída, com 70 de 70 páginas estáticas |
| `npm run analyze:routes` | Análise padrão e comparação das três rotas financeiras concluídas |
| `npm run test:e2e` em Chromium | 154 cenários em 30 arquivos, mais 3 complementares. Os 12 testes de desktop repetidos passaram e foram contados uma vez, totalizando 157 cenários distintos. |
| Playwright em WebKit | 22 cenários aprovados, sendo 12 do painel de computador, 6 dos seletores móveis e 4 de correção móvel |
| SQL local | 7 roteiros com transações revertidas e 12 contagens de inconsistências iguais a zero após os testes de navegador |

A seleção de Playwright foi autenticada, sem repetições automáticas e sem cenários ignorados nas rodadas finais. Os [testes do painel](../../e2e/finance-desktop-entry.spec.ts) incluem foco, teclado, cadastro em sequência, anexo pendente, link do comprovante, bloqueio de janela e correção. Os roteiros SQL cobriram comandos, escopo do contribuinte, identificação, documentos, referência mensal, comprovante digital e impressão. A [conferência de integridade](../../supabase/verification/finance_preflight.sql) verificou, entre outros pontos, saldos, efeitos ausentes ou inesperados, estornos e consistência dos comprovantes.

### O que a regressão revelou

- Uma janela curta deixava parte do valor atrás do rodapé. A grade de pagamento foi compactada e o teste passou a exigir que o campo inteiro esteja visível.
- Na primeira regressão ampla, 153 de 154 cenários passaram. A busca reutilizava um dígito de um código maior e devolvia nove opções para uma busca específica. A correção ganhou [teste unitário](../../src/modules/finance/utils/finance-entry-options.test.ts) e a regressão completa passou em uma base nova.
- Na primeira rodada de 22 cenários no WebKit, o teste da janela curta esperava o botão de computador. A barra de rolagem consumiu 8 dos 768 px, acionando o modo celular em 760 px úteis. O teste agora verifica o botão móvel quando isso acontece e compensa a barra para testar o painel de computador. O limite da aplicação foi mantido.

As medições são locais. O Playwright não valida impressora física, leitor de tela real nem entrega de mensagens a terceiros. Não houve publicação, alteração do banco compartilhado ou teste de carga. A Fase 6 e o ensaio prolongado da Fase 7 permanecem pendentes.
