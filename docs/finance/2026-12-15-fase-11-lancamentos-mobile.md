# Fase 11 · Lançamentos em quatro etapas no celular

15 de dezembro de 2026 · Referência local `09b52e9` · Continuação da [Fase 10](2026-12-15-fase-10-usabilidade.md).

## Escopo e decisões

A janela de inclusão manual escolhe a apresentação ao abrir. Até 760 px usa as etapas. Uma mudança de orientação, do teclado ou de largura mantém a apresentação e o rascunho até o fechamento. O desktop continua com o formulário completo. Correções, importações e transferências seguem seus fluxos anteriores. Não houve mudança no esquema, nos serviços de gravação, nas permissões, nos critérios financeiros nem nas dependências.

| Etapa | Comportamento para a tesouraria |
|---|---|
| 11.1 · Referência | Mesma sequência com pessoa não cadastrada, caixa com forma única e dados fictícios para entrada e saída. As medições de tela e rede estão registradas abaixo. |
| 11.2 · Navegação | Um formulário, progresso textual e visual, rolagem interna e ações fora da área de rolagem. A etapa não cria rota. Voltar mantém os dados. Fechar uma alteração pede confirmação. |
| 11.3 · Identificação | Pergunta por direção, busca existente, seleção explícita e manutenção de congregação e matrícula na conferência quando disponíveis. Pesquisa por nome, CPF ou matrícula continua sujeita às permissões da Fase 10. |
| 11.4 · Pagamento e classificação | Caixa filtra a forma de pagamento. A referência aparece quando exigida. O mês continua independente quando alterado manualmente. O valor vem antes da categoria no celular. Classificação do dízimo e departamento seguem as regras existentes. |
| 11.5 · Conferência | Total único, direção, identificação, data, competência, caixa, forma, categoria, departamento, classificação e detalhes aplicáveis. Cada grupo permite editar e voltar à conferência. Uma inconsistência leva à etapa responsável. |
| 11.6 · Continuidade | Salvar e Salvar e continuar só aparecem na conferência. Após a confirmação, o atalho para manter os dados anteriores exige uma identificação válida e um pagamento reutilizável. O operador pode escolher alterar. O início de outra identificação retira o comprovante anterior da tela. |
| 11.7 · Acessibilidade | O foco identifica a etapa sem abrir o teclado automaticamente. Um erro local anuncia o problema e aponta o campo correspondente. A área disponível acompanha o teclado através de VisualViewport. Os testes incluem cabeçalho, foco, larguras pequenas, redução de altura, rotação, navegação com Voltar e teclado. |
| 11.8 · Validação | Evidências e limites abaixo. |
| 11.9 · Publicação | Pendente de solicitação. Nenhum push, deploy ou alteração de banco remoto. |

## Proteções

- [Formulário](../../src/modules/finance/components/finance-entry-form.tsx) e [navegação](../../src/modules/finance/hooks/use-finance-entry-steps.ts) mantêm o rascunho em memória. O histórico do navegador recebe apenas um marcador de navegação local. Uma atualização completa pode perder o rascunho. O aviso de saída continua ativo.
- Os botões intermediários não submetem o formulário. Enter na busca permanece local à busca e o aviso de navegação não oferece salvar fora da conferência. Um segundo toque rápido na região de Conferir não pode acionar o botão de gravação que aparece no mesmo lugar.
- As [validações](../../src/modules/finance/utils/finance-entry-steps.ts) são aplicadas ao avançar e novamente ao conferir e ao salvar. Alterar a identificação pode exigir outra classificação. O comando financeiro continua passando pelo schema integral e pelas verificações do servidor e do banco.
- Enquanto um anexo estiver em envio ou com confirmação pendente, a conferência aguarda a conclusão, nova tentativa ou descarte explícito. A seleção de um anexo tem suas próprias requisições de armazenamento.
- Após uma resposta de gravação incerta, o formulário mantém a operação e a intenção original. Verificar lançamento reapresenta o mesmo comando com a mesma chave. Continuar para outra inclusão exige confirmação do servidor.
- O atalho reaproveita data, caixa e forma quando válidos. Se a forma exige uma referência ou a competência anterior difere do mês da data, o usuário revê a etapa de pagamento. Os padrões de categoria e departamento permanecem disponíveis. A nova operação não herda pessoa, valor, classificação, comprovantes, descrição, documentos ou anexos. Para uma saída identificada permanece apenas o tipo de favorecido.

## Método da comparação

- Node.js 24.21.0 e Next.js 16.3.5 em build local de produção. A cópia de teste não recebeu os arquivos de ambiente do projeto. O laboratório Supabase em loopback executou a sequência local das 156 migrações existentes. Base sintética inicial com 3.500 membros, 38 unidades incluindo a sede, 40 caixas ou contas, 1.142 operações e 1.182 registros de razão.
- Os testes usam sessões locais próprias. Na cópia descartável, nomes e portas dos laboratórios foram ajustados, e a seleção explícita de arquivos do Playwright foi feita com um trabalhador e sem repetição automática. As mudanças temporárias do laboratório não integram o código entregue.
- A comparação de abertura usa 390 × 844, conta administradora e seções opcionais recolhidas. São contados os campos disponíveis no formulário, incluindo os que exigem rolagem, excluindo botões, campos de outras etapas e o conteúdo de seções fechadas. A leitura bruta inicial de 14 e 11 contabilizava três controles dentro de detalhes recolhidos, por isso foi revista. A quantidade de campos pode mudar com o perfil, a identificação e o tipo de lançamento.
- A medição de rolagem usa a diferença entre a altura do conteúdo e a área de rolagem disponível. O valor representa espaço excedente, não a distância percorrida por uma pessoa. Resultados da busca, teclado, detalhes abertos e textos longos podem exigir rolagem.
- Foram acompanhados os pedidos de rede da página durante o preenchimento comum, sem consulta ao diretório nem anexos. A gravação foi cronometrada do acionamento de Salvar até o fechamento confirmado. São tempos do navegador automatizado. O trabalho humano, a qualidade da rede móvel e o tempo de resposta dos fornecedores em homologação não foram medidos.

| Medida | Fase 10 | Fase 11 |
|---|---:|---:|
| Campos na abertura da entrada | 11 | 4 |
| Campos na abertura da saída | 8 | 1 |
| Navegação explícita até a conferência | Nenhum avanço obrigatório | 3 avanços, ou 2 com reaproveitamento |
| Lançamentos no manifesto, gzip | 259,2 KiB | 266,3 KiB |
| Importações no manifesto, gzip | 171,5 KiB | 172,6 KiB |
| Comprovantes no manifesto, gzip | 168,0 KiB | 169,1 KiB |

O manifesto de lançamentos mantém 14 arquivos e cresce 7,1 KiB em gzip, cerca de 2,7%. Os valores descrevem os arquivos referenciados e não permitem deduzir os bytes efetivamente transferidos por pessoa. O custo operacional a acompanhar é o dos toques adicionais. A vantagem buscada é orientar o usuário e reduzir erros. Uma sessão de uso com tesoureiros é necessária para verificar tempo por lançamento correto e facilidade de aprendizado.

## Ocorrências durante o desenvolvimento

- O teste inicial não encontrou a identificação da primeira etapa no formulário anterior. A primeira rodada integrada teve 88 aprovações em 93 cenários. Três cenários de desktop ficaram sem a ação de continuidade quando a largura variou durante uma captura de tela. A implementação passou a definir a apresentação na abertura. Dois testes móveis ainda esperavam a instrução do cabeçalho anterior e o campo de caixa na primeira tela. Foram atualizados para percorrer as etapas e verificar os controles equivalentes.
- No teste de toque repetido foi possível atingir Salvar e continuar com o segundo toque em Conferir. O rodapé passou a bloquear essa repetição por proximidade e tempo, sem esperar uma requisição para continuar. O bloqueio de envio em curso e a chave de operação foram mantidos.
- Uma segunda rodada teve 91 aprovações em 96 cenários. Na janela de lentidão, quatro testes de navegação, detalhes, filtro de período e importação não concluíram. Uma chamada de contexto levou cerca de 11,7 s e o contêiner local de Storage havia reiniciado. A causa exata não foi isolada. O quinto teste selecionava tanto o campo de competência quanto o botão do calendário. O seletor passou a exigir o nome exato. Os cinco cenários passaram na repetição direcionada. A verificação final utilizou apenas um laboratório desta fase.
- A primeira repetição da medição da versão anterior iniciou antes de o servidor estar pronto. Outra foi interrompida por tempo limite durante a oscilação do ambiente. Essas tentativas parciais ficaram fora das amostras de tempo. Os dados históricos completos foram preservados.
- A identificação de uma nova pessoa podia coexistir com as ações do comprovante anterior. Na inclusão seguinte, o início de outra identificação retira o aviso anterior e o atalho de reaproveitamento só fica disponível com identificação válida.
- O lint na pasta de trabalho também percorre arquivos ignorados pelo Git. O script anterior `tmp/membros-etapa26.ym1J3x/review.mjs` possui um import de `writeFile` sem uso na linha 3. O arquivo foi preservado. O comando integral com tolerância zero foi repetido em uma cópia limpa contendo os arquivos versionados e as alterações desta fase, sem esse temporário.
- A rodada ampla final aprovou 95 dos 96 cenários. O cenário de busca interrompida retinha a resposta da consulta automática enquanto esperava clicar na lupa já desabilitada. O teste agora intercepta a operação antes de digitar, aguarda a busca automática, interrompe a resposta e repete manualmente. Os dois arquivos de retomada e entrada móvel passaram integralmente na repetição, 19 de 19. A última alteração foi restrita ao teste. Os 96 cenários distintos passaram entre as execuções, sem somar repetições ao total.

## Resultados finais

[Amostras locais de tempo, chamadas e geometria](2026-12-15-fase-11-amostras.json). Nos 20 lançamentos de medição do fluxo novo houve zero solicitações fetch/XHR durante o preenchimento e uma Server Action por salvamento. A medição de rede foi feita na página, sem estimar o número de consultas internas do servidor. A mediana de duração da chamada de toque do Playwright para avançar foi 29 ms no Chromium e 39 ms no WebKit, com 30 avanços emulados em cada um. Esse intervalo inclui o próprio Playwright.

| Ambiente | Amostras por direção | Mediana de entrada até fechar | Mediana de saída até fechar |
|---|---:|---:|---:|
| Referência Chromium | 3 | 99 ms | 97 ms |
| Quatro etapas Chromium | 5 | 101 ms | 99 ms |
| Quatro etapas WebKit | 5 | 147 ms | 125 ms |

No Chromium, o conteúdo inicial anterior excedia a altura do painel em 1.130 px na entrada e 856 px na saída. Nos exemplos simples medidos em 390 × 844, as quatro etapas couberam separadamente na área disponível. Não houve transbordamento horizontal. As amostras são pequenas, de laboratórios locais com a mesma preparação inicial e diferentes históricos de testes. Não demonstram melhoria ou regressão estatística no salvamento e não estimam a produtividade da tesouraria.

| Verificação | Resultado |
|---|---|
| Lint sem avisos | Aprovado na cópia limpa. Também passou na pasta de trabalho excluindo apenas o script temporário mencionado. |
| TypeScript e Vitest | Aprovados. 1.476 testes em 214 arquivos. |
| Build e análise das rotas | 70 de 70 páginas geradas. Manifestos padrão e financeiros conferidos. |
| Playwright | 96 cenários distintos em 18 arquivos no Chromium, incluindo a correção do teste e a repetição descritas acima. Nenhum cenário selecionado foi ignorado. |
| Toque emulado | Chromium e WebKit, busca de Maria, identificação e matrícula, dízimo, valor com altura reduzida, conferência, confirmação, comprovante e reaproveitamento. A navegação de retorno manteve o contexto. |
| PostgreSQL local | Sete testes transacionais aprovados. Doze controles de conciliação zerados após as últimas gravações. |

Os scripts em `supabase/tests` foram `finance_commands_verification`, `finance_contributor_scope`, `finance_identification`, `finance_identity_documents_verification`, `finance_reference_month`, `finance_digital_receipts` e `finance_receipt_print_verification`. A conferência usou `supabase/verification/finance_preflight.sql`. O código da aplicação foi comparado com o da cópia compilada. Os serviços criados para a fase foram encerrados.

## Aceite ainda pendente

- [ ] Conferir em Android e iPhone físicos a abertura do teclado, rotação, gesto de voltar, leitor de tela e legibilidade. A emulação não comprova o comportamento do sistema operacional.
- [ ] Observar usuários da tesouraria registrando uma oferta, um dízimo, uma saída e uma sequência com troca de caixa. Registrar conclusão sem ajuda, dúvidas, tempo e erros sem dados pessoais.
- [ ] Autorizar a Fase 11.9 separadamente para homologação. Não houve teste em staging, impressão física ou carga. A Fase 6 e o ensaio prolongado da Fase 7 continuam pausados.
