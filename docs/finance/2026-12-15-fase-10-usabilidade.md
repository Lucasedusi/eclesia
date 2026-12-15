# Fase 10 · Entradas, saídas e identificação de membros

15 de dezembro de 2026 · Entrega local · Base de homologação `3b6d34a` e ajuste inicial `3526519`.

Esta entrega complementa a [avaliação inicial](2026-12-14-usabilidade-lancamentos.md). A decisão atual substitui a exceção de identificação entre congregações registrada na Fase 2. O cadastro geral de membros e a consulta de congregações para repasses seguem suas próprias regras.

## O que muda para a tesouraria

- [x] **10.2 · Busca.** O nome dispara uma pesquisa após três caracteres e 300 ms sem digitação. Enter e a lupa antecipam a consulta. A pesquisa aceita partes do nome em qualquer ordem e ignora acentos e diferenças de caixa. Matrícula e CPF usam correspondência exata. Cinco pessoas por página, ordenadas por correspondência, início do nome, unidade e desempate estável. Nenhuma é escolhida automaticamente. A escolha e a conferência exibem congregação e matrícula disponível. Trocar pessoa preserva os outros campos.
- [x] **10.3 · Foco.** No computador, a entrada começa na identificação e a saída no primeiro campo necessário. A seta para baixo leva ao primeiro resultado. As setas percorrem a lista, Enter escolhe o botão em foco e Esc fecha os resultados antes do modal. Ao selecionar, o foco avança sem aguardar o próximo quadro. Ao fechar uma inclusão, o botão da operação recupera o foco. No celular, abrir o modal não solicita o teclado e a rolagem reserva espaço para a lista acima do botão fixo.
- [x] **10.4 · Continuidade.** Após confirmação do servidor, Salvar e continuar mantém data, caixa, forma de pagamento, categoria, departamento e abertura dos detalhes. Na saída, conserva o tipo de favorecido e exige uma nova escolha quando a anterior era identificada. Limpa pessoa, valor, classificação, referência de pagamento, descrição, documentos e anexos. Na entrada, volta à identificação. Uma tentativa incerta conserva os dados e a mesma chave da operação até a confirmação. A referência de pagamento reaparece em novas inclusões somente se a forma a exigir. O mês de referência continua independente.
- [x] **10.5 · Comprovantes.** No computador, Salvar e imprimir reserva uma janela no clique e só encaminha o recibo confirmado. O bloqueio da janela gera aviso e acesso ao mesmo recibo. Imprimir novamente não grava outra movimentação. No celular, Salvar e Salvar e continuar são as duas ações da inclusão. Depois da confirmação, é possível consultar, imprimir e, quando autorizado, preparar o compartilhamento. O link só é solicitado por ação explícita. A preferência de 58 ou 80 mm fica no dispositivo, sem guardar dados do recibo nessa preferência.
- [x] **10.6 · Verificação local.** Testes de escopo, banco, teclado, toque emulado, confirmação, recuperação, impressão digital, correções e importações. As provas físicas permanecem fora desta entrega.

## Autorização e compatibilidade

| Acesso efetivo | Consulta e vínculo de membro |
|---|---|
| Administrador ativo da igreja com permissão de identificação | Membros ativos da mesma igreja, com filtro opcional pela congregação do membro. A unidade contábil e o caixa permanecem os do lançamento. |
| Tesoureiro ou outro operador autorizado com escopo de congregação | Somente membros ativos da própria congregação. |
| Operador não administrador com escopo de igreja | Somente a unidade operacional atribuída. Ter leitura de outras unidades não autoriza pesquisar seus membros. |
| Acesso revogado, sem permissão ou outra igreja | Sem consulta ou novo vínculo. |

A [migração nova](../../supabase/migrations/20261215122742_finance_scoped_contributor_search.sql) uniformiza a consulta paginada e a consulta anterior. As duas funções públicas executam com os privilégios do chamador. A função privada valida a sessão e a permissão e devolve a projeção mínima, sem CPF, contatos ou histórico. O servidor valida os filtros, separa a unidade de lançamento do filtro de membro e restringe a resposta. Resultados antigos são descartados ao alterar a consulta.

A função de gravação confere novamente o vínculo e bloqueia a linha do membro durante a validação. A regra se aplica a novos lançamentos, correções e efetivação de importações. Não há conversão dos dados anteriores. Se um lançamento histórico vinculado a outra unidade precisar de correção com esse membro, um administrador autorizado deve tratar a correção. A opção de identificar uma congregação como contraparte continua disponível.

## Evidências locais

Foi usado um ambiente sem vínculo remoto, com autenticação local, dados fictícios, 3.500 membros, 38 unidades incluindo a sede e 40 caixas ou contas. A base inicial continha 1.142 operações e 1.182 registros de razão. A suíte de navegação usou um trabalhador e nenhuma repetição automática. Portas e identificadores de contêineres foram ajustados apenas nas cópias temporárias do laboratório.

| Verificação | Resultado |
|---|---|
| Lint com tolerância zero e TypeScript | Aprovados |
| Vitest | 1.473 testes em 213 arquivos |
| Build de produção local | 70 de 70 páginas geradas |
| Playwright selecionado para os fluxos afetados | 79 de 79 em 17 arquivos, Chromium, nenhum ignorado |
| Repetição após o ajuste final de tipo SQL | 15 de 15 cenários de usabilidade e recuperação, já incluídos no conjunto anterior |
| PostgreSQL | 156 migrações locais em ordem, 14 scripts transacionais aprovados e tipos regenerados |
| Conferência de saldos, razão, vínculos e comprovantes | 12 controles zerados depois dos testes |
| Análise de rotas | Lançamentos 259,2 KiB gzip, importações 171,5 KiB e comprovantes 168 KiB. Valores dos arquivos listados nos manifestos, sem inferir tráfego efetivo. |

No Chromium e no WebKit com iPhone 13 emulado, a conta administradora percorreu 16 páginas com 80 resultados distintos para Maria. A consulta por partes localizou Maria de Souza Silva. Dois homônimos puderam ser diferenciados. A conta da tesouraria local encontrou apenas as duas pessoas da sua unidade nessa pesquisa. Uma resposta atrasada não substituiu uma busca posterior. O campo de referência foi validado com uma forma fictícia que exigia seu preenchimento e a troca de forma limpou seu conteúdo. O compartilhamento chegou à preparação do link local, sem envio externo.

Os testes iniciais identificaram falhas de escopo na regra anterior, foco, barra móvel sobre o resultado, seletores ambíguos, portas fixas e dependência de uma única conta bancária na massa. Uma rodada teve 78 de 79 aprovados e a data ficou vazia após a escolha de uma congregação. A aplicação passou a mover o foco durante a atualização do formulário. A repetição integral em base limpa passou. A geração de tipos emitiu um aviso de quantidade de ouvintes do Node no gerador da CLI. As duas gerações comparadas foram idênticas.

### Banco de dados

Os scripts de `supabase/tests` exercitados foram `finance_contributor_scope`, `finance_phase2_references`, `finance_identity_documents_verification`, `finance_access_verification`, `finance_commands_verification`, `finance_identification`, `finance_scope_and_bank_reads`, `finance_queries_verification`, `finance_reference_month`, `finance_bank_import_verification`, `finance_bank_import_lifecycle`, `finance_digital_receipts`, `finance_receipt_print_verification` e `finance_read_scope_performance`. A conferência também usou `supabase/verification/finance_phase2.sql` e `finance_preflight.sql`.

Os Advisors locais de segurança e desempenho na base nova retornaram 621 itens informativos, sendo 141 sobre chaves estrangeiras sem índices, 470 sobre índices sem uso observado e 10 sobre tabelas com RLS sem políticas. Nenhum aviso ou erro. O uso de índices de uma instalação vazia não representa o uso em produção.

O lint SQL global, separado dos Advisors, ainda aponta 18 avisos e dois erros fora das funções modificadas. Os erros são a referência ambígua a `storage_path` em `public.claim_stale_administrative_document_cleanups` e a relação construída incorretamente em `private.count_congregation_dependencies`, ambos [documentados anteriormente](2026-10-23-bank-statement-import.md). A inicialização explícita de JSON na função financeira removeu o aviso local. Não foram alteradas as 155 migrações preexistentes.

## Antes de homologar

- [ ] Autorizar separadamente a aplicação da migração no Supabase compartilhado e a publicação em staging. A regra de identificação também passa a atingir a versão anterior quando a migração é aplicada. Coordenar a janela das duas entregas.
- [ ] Conferir os perfis, as atribuições operacionais e os casos históricos de outra unidade. Validar o fluxo com administrador e tesoureiro após a publicação.
- [ ] Quando houver equipamento disponível, conferir teclado físico e virtual, papel, margens e saída real da impressora. A automação interceptou a chamada de impressão e validou o documento digital. Não atesta saída em papel ou produtividade humana.

Nenhuma publicação ou operação de banco remoto integra esta entrega. A Fase 6 e o ensaio prolongado da Fase 7 continuam pendentes.
