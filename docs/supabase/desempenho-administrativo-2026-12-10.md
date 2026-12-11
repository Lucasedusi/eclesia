# Desempenho dos módulos administrativos

Verificação de 10 de dezembro de 2026. A referência é a revisão `b9f5adc` antes das quatro migrações. O módulo financeiro ficou fora do escopo. As medições de desempenho abaixo foram feitas exclusivamente em ambiente local.

## O que mudou

- A busca de membros compara o CPF completo por igualdade, aproveitando o índice existente. Termos numéricos parciais continuam aceitos. Códigos com letras deixaram de produzir resultados por coincidência com dígitos de outro CPF. O mesmo critério vale para a listagem e a exportação.
- A lista de membros seleciona a página antes de buscar os cargos e as regionais. Mantém a ordenação estável e a contagem em separado.
- Em Estrutura eclesiástica, abrir Regionais ou Congregações deixou de buscar todos os cargos. A aba Cargos chega com até 20 itens renderizados no servidor. O banco aplica os filtros, ordena e conta os registros. Uma edição atualiza a página com os filtros atuais.
- O Dashboard mantém a consulta agregada. As políticas de acesso resolvem as permissões em conjunto e evitam repetir o cálculo para cada vínculo. A interface reaproveita a ordenação dos rankings e mantém a lista completa disponível.
- As políticas administrativas preservam as verificações de igreja, acesso selecionado, congregação, permissões e arquivamento. As permissões para emitir credenciais e para buscar por CPF continuam distintas.

## Medições individuais

Usamos PostgreSQL 17.6 em um ambiente local isolado, com dados fictícios, papel `authenticated` e RLS ativa. A igreja de teste tinha 3.500 membros em duas congregações, 2.800 identidades com CPF e 700 vínculos distribuídos entre oito cargos. Cada consulta foi aquecida uma vez e repetida três vezes. A tabela mostra a mediana dessas três repetições, medida pelo cliente SQL local.

| Operação | Antes | Depois |
| --- | ---: | ---: |
| Dashboard com indicadores e rankings | 1.358,3 ms | 21,4 ms |
| Contagem por CPF completo | 3.735,8 ms | 15,7 ms |
| Contagem por código alfanumérico | 3.720,2 ms | 12,1 ms |
| Contagem por quatro dígitos | 3.702,9 ms | 17,7 ms |
| Página 175 de membros com 20 registros e seus cargos | 4.647,7 ms | 33,6 ms |

A consulta por código retornava dois registros. Um deles aparecia apenas porque parte do CPF coincidia com os números do código. A versão atual retornou o único registro correto. As outras quatro consultas mantiveram as contagens esperadas. O tempo de busca acima se refere à contagem filtrada, que é uma das consultas da tela.

## Simulação de 40 sessões

Com a versão atual, o `pgbench` executou 40 sessões simultâneas com identidades administrativas fictícias distintas e acesso à mesma igreja. O contêiner local dispunha de duas CPUs virtuais. Cada sessão realizou três transações de leitura, com validação do resultado esperado. O conjunto foi dividido igualmente entre Dashboard, busca por código, busca numérica parcial, página 175 de membros e primeira página de cargos.

As 120 transações terminaram sem falhas. A mediana foi **279 ms**, o percentil 95 foi **664 ms** e o maior tempo observado foi **756 ms**. É um teste curto de concorrência no banco. Não inclui autenticação HTTP, Vercel, chamadas PostgREST, transferência pela rede ou renderização pelo navegador. A capacidade do Supabase Micro em produção precisa ser medida no ambiente real.

## Validação e pendências

- Passaram 1.347 testes Vitest em 195 arquivos, 20 cenários Playwright autenticados em Chromium, 19 roteiros SQL administrativos e a auditoria SQL de desempenho. Também passaram a verificação de tipos, o build local com dados de teste, a análise das rotas e a verificação de espaços no diff.
- Os verificadores locais de segurança e desempenho do Supabase passaram de dez avisos para zero no nível de aviso ou erro. Havia sete ocorrências de recálculo de autenticação e três ocorrências de políticas permissivas sobrepostas.
- O ESLint passou com `tmp/**` excluído. A execução completa com tolerância zero a avisos aponta um import de `writeFile` sem uso em `tmp/membros-etapa26.ym1J3x/review.mjs`, linha 3, arquivo temporário anterior a esta alteração.
- O lint SQL apontou duas funções preexistentes. Em `public.claim_stale_administrative_document_cleanups`, a referência a `storage_path` é ambígua. Em `private.count_congregation_dependencies`, o verificador interpretou uma lista de tabelas como uma única relação em SQL dinâmico. Essas funções ficaram inalteradas.
- A CLI local regenerou os tipos do Supabase com a nova função de cargos e omitiu o metadado da versão do PostgREST que constava na geração remota. A assinatura da função coincide com a gerada pelo banco remoto. A verificação de tipos passou.

## Publicação

O Supabase de São Paulo recebeu as migrações `20261211011242`, `20261211011243`, `20261211011402` e `20261211011403` antes da publicação da aplicação. A nova aba Cargos depende de `get_organization_position_page`. O histórico local coincidiu com as 146 versões remotas e a simulação posterior não encontrou pendências. Confirmamos a disponibilidade de `extensions.unaccent` e da ordenação `pt-BR-x-icu`.

As 13 tabelas verificadas mantiveram a RLS ativa. Uma consulta remota de leitura sem identidade de usuário não retornou escopos, membros, cargos ou indicadores. O verificador de desempenho remoto ficou sem avisos. O de segurança ainda indicou duas categorias preexistentes, a execução de funções privilegiadas por usuários autenticados e a proteção desativada contra senhas vazadas. As três funções desta entrega não constam nesses alertas.

A publicação da aplicação foi autorizada somente para a branch `staging`, vinculada a [staging.eklesias.com.br](https://staging.eklesias.com.br). A branch `main` permanece separada. Para medir a experiência completa no navegador, é necessária uma sessão válida de teste no ambiente publicado.
