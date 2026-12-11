# Desempenho administrativo na fase 2

Verificação de 11 de dezembro de 2026. A referência da aplicação é a revisão `d3ffc2c` de `staging`. O cenário de uso informado é de 40 usuários e 3.500 membros. Os testes usaram dados fictícios e sessões locais com diferentes permissões.

## Resultados

| Operação | Antes | Depois |
| --- | ---: | ---: |
| Abrir a edição de um membro como administrador, com catálogos frios | 6 leituras | 2 leituras |
| Obter os totais de usuários quando há outra página | 5 contagens | 1 chamada |
| Linhas de auditoria lidas na abertura | Até 100 | Até 21 para exibir 20 |
| Ocupação de um evento no Postgres local | 846,1 ms | 4,9 ms |
| Gerar Excel de 10 mil congregações | 604 ms | 101 ms |
| Gerar Excel de 10 mil regionais | 211 ms | 49 ms |
| Gerar PDF de 200 congregações | 688 ms | 266 ms |

As leituras da edição e os totais de usuários contam chamadas à API após a autorização. A auditoria usa uma linha extra para decidir se há outra página. As durações são medianas de três execuções depois de um aquecimento. O tempo percebido na tela inclui rede, autenticação, renderização e o equipamento do usuário.

A medição de Eventos somou o tempo SQL das duas consultas de referência para contar 1.001 inscrições individuais e sete vagas de caravana. A nova função devolveu 1.008 em uma linha. A contagem considera inscrições individuais pendentes, confirmadas e com entrada registrada, além das vagas das caravanas confirmadas. A política de cada fonte continua valendo. A API anterior podia truncar a lista de inscrições antes da contagem.

As medições dos arquivos cobrem a geração em memória com dados sintéticos, sem logotipo nem rede. O PDF foi medido com instrumentação das larguras de texto e manteve 34 páginas e 208.547 bytes. O Excel de congregações passou de 414.555 para 461.103 bytes, aumento de 11,2%. O de regionais passou de 172.449 para 167.075 bytes.

## Comportamento por área

- **Catálogos.** A lista e o formulário de membros compartilham consultas de cargos e congregações ativos. As regionais usam a mesma estratégia na lista. O cache de 60 segundos distingue igreja, sessão, vínculo, escopo e permissões de leitura relevantes. A primeira página padrão de Cargos também usa cache autenticado. As alterações invalidam as etiquetas do recurso por igreja.
- **Membros.** A edição reúne a ficha e os campos protegidos permitidos em uma consulta. A outra leitura traz as congregações. O cadastro continua permitindo digitação enquanto o vínculo carrega. A edição omite blocos de identidade e observações pastorais inalterados, aceita remoções explícitas e verifica vínculo e versão. A função de gravação restringe o membro à igreja e preserva nome de preferência e número de arquivo físico.
- **Usuários.** A consulta autenticada aplica os filtros e a pesquisa na relação com o perfil. Quando todos os resultados cabem na primeira página, a aplicação calcula os totais localmente. O contador com várias congregações é agrupado por perfil e situação.
- **Eventos.** O catálogo agrega ocupações para até 100 eventos por requisição. A tela de check-in busca os dados do evento, até 200 inscrições elegíveis, as dez entradas recentes e as congregações. A busca manual nessa tela percorre as inscrições carregadas. A área de detalhes consulta os itens e as respostas vinculados aos registros visíveis.
- **Auditoria.** O cursor usa data com microssegundos e UUID, com navegação nos dois sentidos. O teste percorreu 101 entradas de mesmo horário, intercalou uma nova entrada e conferiu o retorno no celular. Com 12 mil registros fictícios, o planejador ainda preferiu o índice anterior de data. O ganho demonstrado é a redução de linhas e o acesso ao histórico completo.
- **Documentos e relatórios.** A confirmação de até 20 arquivos consulta os metadados pendentes em lote e executa até duas validações simultâneas. A geração de Excel libera as linhas à medida que escreve. A leitura de regionais e congregações usa lotes de até mil registros, confere totais e duplicações e conserva o limite de 10 mil.

## Validação e publicação

- Passaram 1.383 testes do Vitest em 201 arquivos, a verificação TypeScript, a compilação e a análise dos pacotes de seis rotas.
- Passaram 42 cenários Playwright em Chromium. Entre eles estão a revogação de acesso com formulário aberto, edição no celular, busca além de mil acessos, paginação da auditoria e exportações PDF e Excel. Para simular os filtros pendentes, a sessão deve estar com o cache frio. Uma verificação adicional abriu um evento fictício, conferiu a ocupação e o check-in e confirmou o envio de dois PDFs pelo ambiente local.
- O ESLint com zero avisos passou ao excluir `tmp/**`. A execução global encontrou um import de `writeFile` sem uso no arquivo temporário preexistente `tmp/membros-etapa26.ym1J3x/review.mjs`.
- Passaram nove verificações SQL locais, incluindo `supabase/tests/administrative_phase_two.sql`. Os Advisors locais retornaram zero avisos. O lint SQL reproduziu os dois apontamentos registrados na [fase 1](./desempenho-administrativo-2026-12-10.md) sobre `storage_path` ambíguo em `claim_stale_administrative_document_cleanups` e a expressão dinâmica em `count_congregation_dependencies`.
- As migrações `20261211122415`, `20261211122418` e `20261211123629` foram aplicadas no Supabase de São Paulo. As 149 versões coincidiram e a simulação posterior confirmou o banco atualizado. Conferimos as permissões de execução, as duas políticas de Eventos e a validade do índice da auditoria. O Advisor de desempenho indicou que o índice novo ainda aguardava uso. Os avisos de segurança do projeto abrangem funções privilegiadas já expostas e a proteção contra senhas vazadas desativada.
- O destino da aplicação é a branch `staging`. As migrações são aditivas para os clientes anteriores e as políticas de leitura de Eventos passam a valer no banco compartilhado.
