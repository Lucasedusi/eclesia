# Fase 13 · Seletores de entradas e saídas no celular

15 de dezembro de 2026 · Base local `c1b5506` · Continuação da [Fase 12](2026-12-15-fase-12-ajustes-mobile.md).

## Comportamento

O fluxo guiado de inclusão manual mantém as quatro etapas. Tocar em um seletor abre uma lista opaca no mesmo modal. A busca recebe foco apenas por ação do usuário. Ao tocar em uma opção, a lista fecha e o foco retorna ao campo. A seta de retorno, Escape e Voltar do navegador cancelam a escolha. O rascunho e a etapa permanecem no formulário.

| Campo | Busca no celular | Regra preservada |
| --- | --- | --- |
| Recebido de ou Pago a | Lista curta | Tipos permitidos para cada direção e perfil |
| Buscar por | Lista curta | Nome, CPF ou matrícula |
| Congregação do membro | Sempre | Só aparece quando o perfil tem acesso ao filtro. “Todas as congregações” continua disponível nesse escopo. |
| Caixa ou conta | A partir de 9 opções | Caixas disponíveis para a unidade |
| Forma de pagamento | A partir de 9 opções | Métodos vinculados ao caixa escolhido |
| Categoria | Sempre | Categorias ativas da direção do lançamento ou comuns às duas direções |
| Departamento | A partir de 9 opções | A mudança de categoria pode sugerir o departamento vinculado |
| Classificação do dízimo | Sempre | Aparece quando o lançamento exige classificação |

O item vazio “Selecione” fica fora das listas obrigatórias. A partir de 20 itens reais, a lista usa ordenação em português do Brasil, com agrupamento por inicial e ordenação numérica. O agrupamento desaparece durante a filtragem. Uma busca por `misso ofer` encontra “Oferta de missões”. O filtro exige todos os termos, em qualquer ordem, sem diferenciar acentos e maiúsculas.

## Checklist de implementação

- [x] **13.1 · Diagnóstico.** O painel anterior posicionava a lista acima ou abaixo do campo, dava foco à busca na abertura e permitia rolagem no painel e nas opções. O novo padrão se aplica ao fluxo guiado escolhido ao abrir o modal em até 760 px e é mantido durante a rotação.
- [x] **13.2 · Componente.** `PickerSelect` aceita um painel opcional. `FinanceSelect` usa `FinanceEntryOptions` apenas no fluxo guiado. O campo original continua responsável pelo valor e pelo evento de mudança.
- [x] **13.3 · Teclado e altura.** A tela reutiliza as medidas do `visualViewport` do lançamento. Cabeçalho, pesquisa e contagem permanecem visíveis. Apenas a lista rola. O formulário fica inativo enquanto a lista está aberta.
- [x] **13.4 · Busca local.** O índice é montado na abertura com os textos das opções habilitadas e reutilizado durante a digitação. Há contagem, limpeza e aviso de lista vazia. A ação de busca do teclado com resultados transfere o foco para a lista, sem escolher ou salvar.
- [x] **13.5 · Cobertura.** Os oito campos da tabela usam o mesmo padrão. Os calendários, a busca remota de pessoas e o campo de pesquisa de congregação como contribuinte continuam nos componentes próprios. O computador, as correções, as transferências e as importações conservam a apresentação anterior.
- [x] **13.6 · Retorno seguro.** A lista mostra a escolha atual com marca de seleção. Repetir essa escolha evita disparar outra mudança e preserva campos dependentes. Ao cancelar, o foco e a rolagem voltam ao formulário. A lista usa o histórico existente do modal.
- [x] **13.7 · Escala.** Vitest e Playwright exercitam 300, 500 e 1.000 opções em memória. O teste de navegador também verifica rotação, chegada ao último item, filtragem e cancelamento sem submeter os identificadores fictícios.
- [x] **13.8 · Verificação local.** Toque, teclado, nomes acessíveis, ordem de foco, seleção, cancelamento, altura útil reduzida e regressões do fluxo guiado e do computador.
- [ ] **13.9 · Homologação.** Publicação em staging e verificação da versão publicada aguardam autorização separada.

## Evidências locais

O laboratório usou Node.js 24.21.0, Next.js 16.3.5 e Supabase local sem vínculo remoto. A base fictícia recebeu as 156 migrações existentes e começou com 3.500 membros, 38 unidades, 40 caixas e contas, 1.142 operações e 1.182 registros no livro de movimentações. A seleção de testes foi executada com sessões locais, um trabalhador e zero repetições automáticas. Nomes e portas do laboratório foram ajustados apenas na cópia de testes.

| Verificação | Resultado |
| --- | --- |
| Lint sem avisos, TypeScript, Vitest | Aprovados em cópia limpa do conteúdo versionado com as alterações da fase. 1.485 testes em 215 arquivos. |
| Build de produção local e análise de rotas | Aprovados, inclusive após o ajuste final de contraste do campo de busca e do indicador de foco. |
| Playwright do Financeiro em Chromium | 112 de 112 cenários em 23 arquivos antes do último ajuste de contraste, em cerca de 2,8 minutos. |
| Playwright após o ajuste de contraste | 19 de 19 em Chromium, incluindo os seletores anteriores e calendários. 6 de 6 no WebKit para os novos seletores. Nenhum cenário ignorado nas rodadas de validação. |
| SQL local | Sete roteiros com reversão concluídos para comandos, escopo do contribuinte, identificação, documentos, competência, comprovantes digitais e impressão. Os 12 controles de `finance_preflight.sql` retornaram zero ocorrências. |

### Medições dos seletores

Medianas em milissegundos, cinco repetições por tamanho e navegador, com build de produção local no Mac. Foram injetadas opções fictícias no campo de categoria apenas no navegador. A abertura mede do evento de soltura do toque até a leitura das dimensões da última opção no primeiro quadro de animação. A filtragem mede do evento de edição até a mesma leitura, com a consulta `misso cont`, que mantém um quinto dos itens.

| Opções | Abrir no Chromium | Filtrar no Chromium | Abrir no WebKit | Filtrar no WebKit |
| ---: | ---: | ---: | ---: | ---: |
| 300 | 8,5 | 2,0 | 15,0 | 8,0 |
| 500 | 12,6 | 2,2 | 20,0 | 8,0 |
| 1.000 | 22,6 | 5,2 | 38,0 | 7,0 |

As medições isolam a apresentação e o filtro de uma lista disponível em memória. O carregamento inicial dos catálogos, o tempo de exibição no painel físico e o teclado do sistema ficam fora da medição. A amostra não permite estimar percentis de cauda ou o tempo em celulares de entrada. Não houve chamadas de ações do servidor no percurso medido.

O teste de rotação para 844 px registrou 15 requisições GET de pré-carregamento do Next.js para outras páginas, ao aparecer o menu de computador. A verificação de rede separa essas requisições pelos cabeçalhos de pré-carregamento de componentes do servidor. Também verifica que a busca e a seleção não fazem requisições de dados adicionais.

O tamanho em KiB com gzip passou de 267,7 para 270,6 em Lançamentos, de 173,0 para 175,9 em Importações e de 169,6 para 172,5 em Comprovantes. As três rotas compartilham código do Financeiro. Permaneceram com 14, 11 e 11 arquivos, respectivamente. Não foi adicionada biblioteca nem requisição de código ao abrir o seletor.

### Ocorrências resolvidas

- No Chromium, o clique de compatibilidade após o toque podia atingir uma opção recém-montada. O seletor guiado impede esse segundo evento. Os testes usam toques reais do Playwright na abertura e na escolha.
- No WebKit, o botão de voltar podia transferir o foco ao modal após fechar a lista. O botão agora preserva o foco até o fechamento. A rolagem guarda uma margem para a opção ativa, evitando corte por arredondamento. A medição da superfície tolera diferenças inferiores a meio pixel na altura.
- A primeira versão da integração foi reprovada pelo lint por passar uma referência a uma função durante a renderização. A integração passou a receber um componente. A verificação final passou sem desativar regras.
- A revisão visual identificou o texto de busca cortado em telas estreitas. A instrução visível passou a ser “Buscar na lista”. O nome acessível mantém o campo específico. O texto de ajuda tem contraste calculado de 5,93 para 1 contra o fundo branco.

## Limites e segurança

Sem mudanças em dependências, contratos de servidor, autenticação, permissões, esquema, migrações ou banco compartilhado. A busca usa somente as opções que o formulário recebeu. As regras de autorização, vínculos, validação financeira e confirmação pelo servidor continuam nos respectivos serviços. O componente não grava o texto pesquisado em armazenamento, histórico ou URL.

O comportamento do teclado foi simulado por mudanças de altura e deslocamento da área visível. Ainda cabe conferir os teclados virtuais nos aparelhos de uso, o botão de retorno do Android e os leitores de tela TalkBack e VoiceOver. A Fase 6 e o ensaio prolongado da Fase 7 continuam pausados.
