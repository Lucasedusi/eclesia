# Fase 16 · Organização dos lançamentos no computador

16 de dezembro de 2026 · Base local e de homologação `b410674` · Continuação da [Fase 15](2026-12-16-fase-15-lancamentos-desktop.md).

## Checklist

- [x] 16.1 Restaurar o painel lateral de 650 px.
- [x] 16.2 Organizar os campos em até duas colunas alinhadas.
- [x] 16.3 Ampliar a separação visual entre as seções.
- [x] 16.4 Destacar o valor da entrada e da saída em toda a largura.
- [x] 16.5 Restaurar a conferência com rótulos, valores, detalhes e total, sem lápis de edição.
- [x] 16.6 Apresentar os resultados da busca de membros em uma lista flutuante.
- [x] 16.7 Validar teclado, seleção, foco, paginação e descarte de respostas atrasadas.
- [x] 16.8 Retirar o aviso de atualização adiada e preservar os rascunhos.
- [x] 16.9 Aplicar o padrão às correções e manter a comparação de valores.
- [x] 16.10 Conferir apresentação, desempenho, integridade e regressões no laboratório.
- [ ] 16.11 Publicar em staging e conferir a versão publicada em etapa posterior.

## Uso no computador

Identificação, recebimento ou pagamento e dados do lançamento usam duas colunas quando há pares de campos. A separação até o divisor é de 24 a 26 px, com mais 24 px antes do título seguinte. O valor ocupa a linha inteira, com campo de 58 px, números de 23 px, fundo verde-claro para entrada e vermelho-claro para saída. Categoria e departamento ficam lado a lado. A classificação do dízimo aparece em linha própria quando aplicável.

O resumo volta a mostrar os dados em duas colunas, a descrição do item e o total ao final. Os campos continuam editáveis diretamente no formulário. O rodapé mantém as ações de gravação visíveis. Correções preservam a justificativa, os destaques de alteração, a comparação em centavos e o bloqueio dos campos de atendimento. O celular conserva a navegação guiada.

### Busca de membros

A busca por nome sinaliza a espera a partir do terceiro caractere e mantém o intervalo de 300 ms. A lista flutuante usa o componente de seletores do projeto. O campo conserva o foco e comunica a opção ativa. Cada consulta ao servidor retorna até cinco candidatos com dados de identificação limitados. O filtro de congregação segue disponível apenas ao administrador autorizado. As regras de escopo e a função de consulta permaneceram iguais.

| Ação | Efeito |
| --- | --- |
| Digitar ou acionar a lupa | Consulta o termo no escopo permitido e descarta respostas antigas. |
| Setas para cima e para baixo | Destacam um candidato e mantêm a opção visível. |
| Enter | Seleciona uma opção destacada. Sem destaque, aciona a pesquisa. |
| Page Up e Page Down | Voltam e avançam entre páginas disponíveis. |
| Escape ou clique fora | Fecha a lista, conserva o termo e invalida a consulta pendente. |
| Escolher uma pessoa | Fecha a lista e move o foco para o próximo campo necessário. |

### Retomada e atualização

Foi possível reproduzir o aviso de atualização pendente ao simular a retomada com um formulário intacto na versão anterior. O aviso usava o mesmo estado de espera para edição, navegação e filtragem. O caso exato de permanência após fechar o painel não foi reproduzido em staging.

O bloqueio temporário agora guarda uma tentativa de atualização em memória. A retomada, as alterações de outra aba e a volta da conexão continuam solicitando a atualização. O fluxo aguarda a liberação do formulário e preserva os dados em edição. Os testes verificam que eventos agrupados de foco e visibilidade resultam em uma leitura após o fechamento, sem o aviso. A proteção de rascunhos durante a atualização do aplicativo instalado permanece ativa, inclusive para rascunhos ocultos. A mudança não introduziu consultas periódicas.

## Medições locais

O comparativo usa duas compilações de produção no Chromium, o mesmo perfil de administrador, mesma massa inicial e o mesmo termo fictício. Na janela de 1366 × 768, com cinco resultados, o campo de valor descia 255 px. Na versão final, deslocou-se 0 px tanto no carregamento quanto na exibição dos resultados. As medições finais em 768 × 650 e 1512 × 806 também deram 0 px. Cada busca medida gerou uma chamada de Server Action em ambas as versões.

| Janela em px | Largura do painel antes → agora | Rolagem interna na entrada antes → agora | Rolagem interna na saída antes → agora |
| --- | ---: | ---: | ---: |
| 768 × 650 | 700 → 650 | 136 → 614 | 60 → 530 |
| 1280 × 720 | 717 → 650 | 66 → 544 | 0 → 460 |
| 1366 × 768 | 765 → 650 | 0 → 496 | 0 → 412 |
| 1512 × 806 | 840 → 650 | 35 → 492 | 0 → 406 |
| 1920 × 1080 | 840 → 650 | 0 → 218 | 0 → 132 |
| 1440 × 1330 | 806 → 650 | 0 → 0 | 0 → 0 |

Rolagem interna é a diferença entre a altura do conteúdo e a área disponível na abertura, em pixels CSS. O aumento acompanha a volta do resumo e do espaçamento. As ações permaneceram visíveis, sem excesso horizontal nas janelas medidas. Os testes aguardam o término da animação de abertura antes de comparar coordenadas. As medidas não estimam o tempo individual de preenchimento.

| JavaScript da rota em KiB gzip | Antes | Agora | Arquivos |
| --- | ---: | ---: | ---: |
| Lançamentos | 278,1 | 278,9 | 14 |
| Importações bancárias | 179,0 | 179,2 | 11 |
| Comprovantes | 175,5 | 175,8 | 11 |

O acréscimo medido em Lançamentos foi de 0,8 KiB com gzip. Nenhuma biblioteca foi adicionada.

## Validação da etapa 16.10

O laboratório isolado utilizou Node.js 24.21.0 e Next.js 16.3.5, com um Supabase local sem vínculo remoto. A preparação usou as 156 migrações existentes e sete perfis, 3.500 membros fictícios, 38 unidades incluindo a sede, 40 caixas ou contas, 1.142 operações e 1.182 movimentos de saldo. As cópias de validação excluíram arquivos de ambiente locais. Os testes com endereços fixos usaram portas e contêineres exclusivos. A comparação dos arquivos descontou apenas esses ajustes de endereçamento.

### Achados durante a implementação

- O resumo antigo foi recuperado a partir da estrutura anterior à Fase 15. Os testes de criação e correção conferem o valor, o histórico e as ações disponíveis.
- A lista com cinco candidatos foi testada enquanto a consulta estava pendente, após a resposta, ao mudar a unidade e após o fechamento. A paginação permaneceu acessível em uma janela de 650 px de altura. Um recorte de fração de pixel no último candidato foi corrigido com margem interna de rolagem. O teste manteve a exigência de 100% de visibilidade da opção ativa.
- A busca do operador restrito foi validada em 393 e 1366 px. Um membro de outra unidade continuou indisponível. Os testes e o roteiro local de medição passaram a identificar o campo pelo rótulo ou pela função de caixa de combinação no computador.
- Uma verificação de correção dependia de o item estar na primeira página do mês. A massa acumulada deslocou o registro para outra página. O cenário agora restringe a listagem à data do próprio lançamento e mantém a conferência do filtro obsoleto, da identidade e da correção.
- A rodada preliminar foi interrompida e substituída. Com dois laboratórios ativos, houve indisponibilidade de consultas e o PostgreSQL local registrou cancelamentos por tempo excedido. A instância anterior foi encerrada e as verificações afetadas foram repetidas na instância final. Esses eventos locais não medem a capacidade do Supabase remoto.

### Resultados finais

| Validação | Resultado |
| --- | --- |
| `npm run lint -- --max-warnings=0` e `npm run typecheck` | Aprovados |
| `npm test` | 1.490 testes em 216 arquivos, todos aprovados |
| `npm run build` | Compilação de produção concluída e 70 de 70 páginas estáticas |
| `npm run analyze:routes` | Execuções padrão e direcionada concluídas |
| `npm run test:e2e` em Chromium | 165 cenários distintos aprovados em 33 arquivos após as repetições descritas abaixo |
| Playwright em WebKit | 28 de 28 cenários aprovados, sendo 18 do desktop, 6 dos seletores móveis e 4 de correção no celular |
| PostgreSQL | 7 roteiros concluídos com rollback e 12 contagens de inconsistências iguais a zero no banco local após os testes |

A rodada principal no Chromium registrou 160 aprovações e 2 falhas em 162 cenários. A primeira falha ocorreu na navegação das importações bancárias durante indisponibilidade local. A segunda ocorreu num teste de 1440 px que ainda buscava a função antiga do campo e dos resultados. A rodada complementar aprovou os dois cenários, repetiu o caso de 320 px e cobriu outros três cenários. Os números acima descontam as duplicações. Nenhum cenário ignorado foi contabilizado como aprovado.

A [cobertura do painel](../../e2e/finance-desktop-entry.spec.ts) e os [testes de retomada](../../e2e/finance-resume.spec.ts) incluem o comportamento com e sem edição, perda de resposta, prevenção de envio acidental e retorno ao campo. Os roteiros SQL verificaram comandos, escopo de contribuintes, identificação, documentos, mês de referência, comprovantes digitais e impressão. A [conferência final](../../supabase/verification/finance_preflight.sql) incluiu saldos, efeitos de lançamentos, estornos, vínculos e recibos.

A validação de impressão foi automatizada, sem impressora física. O uso com leitor de tela e o tempo de preenchimento por operadores reais não foram medidos. O ambiente remoto, o histórico de migrações e a publicação permaneceram inalterados. A Fase 6 e o ensaio prolongado da Fase 7 continuam pendentes.
