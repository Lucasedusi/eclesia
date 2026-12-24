# Cadastro de patrimônio da Catedral

**Modelagem aprovada · 23/12/2026 · Eklesias · Administração**

Referência local da análise em `staging`, revisão `65b0d01`. Implementação por etapas, iniciando por banco de dados e permissões. Qualquer alteração remota e publicação continuam sujeitas a autorização.

## 1. O que o administrador poderá fazer

Abrir **Patrimônio** no menu administrativo, ao lado de Documentos, cadastrar os bens da Catedral, procurar por nome e categoria, consultar e editar uma ficha, baixar seu PDF e emitir a relação de bens por categoria. O local físico pode ser outra rua, um depósito ou uma sala. A unidade proprietária continua sendo a Catedral da igreja ativa.

Recomendo uma página própria em `/patrimonio`. Assim, abrir Regionais ou Congregações continua sem consultar bens. A página de Patrimônio também dispensa o carregamento de regionais, congregações, membros e catálogos financeiros.

### Decisões aprovadas

| Tema | Recomendação | Efeito no dia a dia |
| --- | --- | --- |
| Nome da categoria | **Mídia**, para câmeras, lentes e equipamento de transmissão. | Uma das nove categorias fixas. |
| Valor | Exigir valor unitário em reais maior que zero. Usar o preço de aquisição quando conhecido e permitir marcar **Valor estimado** para bens antigos ou doados. | O resumo sinaliza estimativas. Se faltar qualquer referência, o administrador precisará levantar o valor antes de salvar. |
| Itens iguais | Permitir quantidade maior que um apenas em Móveis e Ferramentas idênticos, no mesmo local, sem identificação individual e com o mesmo preço. | 30 cadeiras de R$ 120,00 geram uma ficha de R$ 3.600,00. Duas câmeras com números de série diferentes geram duas fichas. |

O valor é uma referência para o inventário. Esta versão não cria lançamentos, não calcula depreciação e não altera o Financeiro. Ações de baixa, arquivamento, exclusão, transferência, anexos, etiquetas e relatórios contábeis ficam fora da primeira entrega. Como ainda não haverá baixa, o resumo representa **o que está cadastrado**. Vale priorizar a baixa com motivo e histórico na etapa seguinte, para registrar vendas e descartes sem apagar fichas.

## 2. Tela e fluxo

1. **Listar.** Cabeçalho “Patrimônio”, indicação fixa “Administração · Catedral” e botão “Novo cadastro”. Manter o resumo de cadastros, unidades e valor de referência de toda a Catedral durante buscas, filtros e paginação. Mostrar a contagem filtrada no rodapé da lista. Sinalizar quando a soma inclui estimativas.
2. **Filtrar.** Campo “Buscar por nome”, seletor “Todas as categorias” e botão “Limpar filtros”. Aplicar o nome com Enter ou clique na lupa. Apagar o último caractere, pressionar Esc ou clicar em “Limpar pesquisa” remove a busca aplicada, preserva a categoria e volta à página 1. Limpar apenas um rascunho dispensa nova consulta. Combinar a categoria com o último nome confirmado. Buscar trechos literais sem diferenciar acentos ou maiúsculas. Alterar filtro volta à página 1. Ordenar pelo nome em português e desempatar pelo identificador.
3. **Navegar.** Exibir 20 registros por página, com nome e código abaixo, categoria, local ou endereço, quantidade, valor total e ações Ver e Editar. Uma unidade ocupa uma linha, assim como um grupo de itens iguais. Usar cartões no celular. Clicar na linha abre a ficha. Os botões têm rótulos acessíveis e funcionam por teclado.
4. **Cadastrar.** Abrir um único modal. Escolher a categoria, informar nome e valor, preencher apenas o bloco aplicável e salvar. Mostrar observações e campos extras de forma recolhível. Exibir o total calculado junto ao valor quando houver várias unidades. Gerar o código automaticamente. Distinguir lista vazia, busca sem resultado e erro com nova tentativa.
5. **Ver e editar.** Reutilizar a apresentação de Regionais e Congregações, com resumo, seções e rodapé “Imprimir / PDF” e “Editar bem”. Ao salvar, preservar os filtros da lista e atualizar os totais da Catedral. Ajustar a página se necessário. Avisar se a edição retirar o bem do filtro. Ao fechar, devolver o foco e preservar a posição.
6. **Imprimir.** Gerar uma ficha individual da versão salva, mantendo a janela aberta durante o download. Se outra pessoa alterou o bem, solicitar atualização da ficha antes de emitir. Em caso de falha, permitir nova tentativa. O botão da ficha emite diretamente o PDF individual.
7. **Relatório de bens.** Abrir “Relatório” ao lado de “Novo cadastro”. Escolher uma das nove categorias e baixar PDF ou Excel. A categoria da lista vem pré-selecionada. O relatório inclui todos os bens ativos da categoria em ordem alfabética, independentemente do nome pesquisado e da página. Alterar a categoria no modal preserva os filtros da lista.

### Alinhamento do modal

Seguir os controles, espaçamentos, cabeçalho e rodapé de Regionais e Congregações. Em telas largas, usar duas colunas de mesma largura, com dois campos por linha em todas as categorias. No celular, um campo por linha. Manter rótulos e controles alinhados, inclusive em caso de erro. Deixar espaço vertical entre as linhas. Mostrar o prefixo R$ e formatar o valor em reais e centavos a cada dígito. Combinar o indicador de estimativa com o valor e redistribuir os campos complementares conforme a categoria. Não criar campos artificiais para preencher lacunas.

### Campos visíveis por categoria

Todos os bens têm **categoria, nome e valor unitário** obrigatórios. Para uma unidade, o rótulo é “Valor do bem”. O campo de localização aceita texto curto. Nos imóveis e terrenos, ele vira “Endereço ou localização” para acolher também lotes rurais sem endereço postal. Observações, data de aquisição e a indicação de estimativa são opcionais.

| Categoria fixa | Também obrigatório | Complementos opcionais |
| --- | --- | --- |
| Imóveis | Endereço ou localização | Área do terreno e área construída em m², medidas adicionais, matrícula, nº da conta de água e nº da unidade consumidora de energia |
| Veículos | Placa e RENAVAM | Marca, modelo e ano |
| Terrenos | Endereço ou localização | Área total em m², medidas adicionais, quadra, lote e matrícula |
| Sonorização | Nenhum | Marca, modelo e nº de série |
| Mídia | Nenhum | Marca, modelo e nº de série |
| Eletrônicos | Nenhum | Marca, modelo e nº de série |
| Ferramentas | Nenhum | Marca, modelo, nº de série ou quantidade de itens iguais |
| Móveis | Nenhum | Quantidade de itens iguais |
| Outros | Nenhum | Usar as observações comuns para descrever uma particularidade |

- **Imóvel e terreno.** Uma casa com seu lote pode ser uma única ficha em Imóveis, com as duas áreas e o valor do conjunto. Só lançar o terreno separadamente se for um bem distinto, evitando somar o mesmo valor duas vezes. Medidas adicionais aceitam “12 m de frente, 10 m de fundo”. Não calcular a área de um lote irregular por multiplicação.
- **Contas de consumo.** Cada imóvel guarda seus próprios identificadores como texto, com zeros à esquerda. O cadastro da congregação já tem um único par de contas em `congregation_utility_accounts`. Usar os mesmos rótulos e limites, sem copiar ou sincronizar esses dados. Duas casas da Catedral podem ter contas diferentes.
- **Identificação.** Permitir nomes repetidos. Gerar um código legível por igreja, como `PAT-000042`, estável na edição. Também confirmar a identificação individual de equipamentos por número de série quando disponível. Impedir duplicidade de placa ou RENAVAM entre veículos não arquivados da mesma igreja.
- **Correção da categoria.** Preservar campos compartilhados. Antes de descartar dados incompatíveis, informar quais serão removidos e pedir confirmação. Cancelar mantém o conteúdo. Salvar remove os campos incompatíveis na mesma operação. Nunca deixar quantidades agrupadas migrarem silenciosamente para um item individual.
- **Ficha em PDF.** Usar o cabeçalho institucional, nome da Catedral, código e nome do bem, categoria, localização, quantidade, valores, indicação de estimativa, campos específicos preenchidos, observações, data de emissão e rodapé Eklesias. O documento completo é de uso interno e pode conter RENAVAM e contas de consumo. A listagem não recebe esses identificadores. Não criar URL pública ou arquivo permanente.

## 3. Modelagem proposta

Uma nova tabela de domínio, **`public.church_assets`**, concentra os dados tipados. As nove categorias e seus campos são conhecidos. Uma tabela permite validar as combinações, consultar valores e impor unicidade sem catálogo editável nem junção por categoria. Campos sem aplicação ficam nulos. Reavaliar tabelas dependentes se um imóvel passar a ter vários medidores ou se houver histórico de movimentações.

| Relação | Cardinalidade e regra |
| --- | --- |
| `churches.id` → `church_assets.church_id` | Uma igreja pode ter muitos bens. A igreja é obrigatória e imutável. |
| `congregations(church_id, id)` → `church_assets(church_id, congregation_id)` | Chave estrangeira composta com exclusão restrita. Apenas a única Sede ativa e não arquivada da mesma igreja é elegível. A chave garante a igreja. A política e a validação de escrita garantem a Sede. |
| `profiles.id` → autores | Identificar o autor pelo vínculo autenticado e registrar criação e alteração. Reutilizar a auditoria existente. |

### Dicionário de dados

| Colunas propostas | Tipo no PostgreSQL | Regra |
| --- | --- | --- |
| `id`, `church_id`, `congregation_id` | UUID | Chave primária e vínculos obrigatórios. Impedir troca de identidade ou unidade. |
| `asset_number` | bigint | Positivo, automático, único por igreja e imutável. Formatar com prefixo PAT e no mínimo seis dígitos. |
| `category`, `name` | text, varchar(160) | Obrigatórios. Nome sem espaços nas pontas e não vazio. Categoria limitada pelos nove códigos. |
| `quantity`, `unit_value`, `is_estimated` | integer, numeric, boolean | Quantidade inicial 1, preço entre R$ 0,01 e R$ 999.999.999.999,99, estimativa inicialmente desmarcada. A restrição rejeita frações de centavo antes de qualquer arredondamento. |
| `location`, `acquired_on`, `notes` | varchar(300), date, varchar(1000) | Endereço obrigatório para Imóveis e Terrenos. Aquisição opcional sem data futura. |
| `land_area_m2`, `built_area_m2`, `dimensions` | numeric(14,2), numeric(14,2), varchar(160) | Áreas positivas e finitas se informadas. Área construída exclusiva de Imóveis. |
| `registry_number`, `block_number`, `lot_number` | varchar(80), varchar(40), varchar(40) | Matrícula em Imóveis e Terrenos. Quadra e lote em Terrenos. |
| `water_account`, `energy_unit` | varchar(64) cada | Exclusivos de Imóveis. Um par opcional por bem. |
| `license_plate`, `renavam`, `vehicle_year` | varchar(7), varchar(11), smallint | Exclusivos de Veículos. Placa em maiúsculas sem separador, nos padrões antigo e Mercosul. O banco completa RENAVAM de nove dígitos com dois zeros à esquerda antes de conferir duplicidade. Ano opcional. |
| `brand`, `model`, `serial_number` | varchar(100), varchar(100), varchar(120) | Usar a matriz da seção 2. Série preenchida exige quantidade 1. |
| `revision` | integer | Começa em 1. Atualização condicionada à versão lida, com incremento atômico. |
| `created_at`, `updated_at`, `deleted_at` | timestamptz | Relógio do banco. Exclusão lógica reservada, inicialmente nula. |
| `created_by`, `updated_by`, `deleted_by` | UUID | Autores definidos pelo servidor ou banco. Proibir alteração manual e manter exclusão nula na primeira versão. |

**Domínio.** Usar `REAL_ESTATE`, `VEHICLE`, `LAND`, `SOUND`, `MEDIA`, `ELECTRONICS`, `TOOLS`, `FURNITURE` e `OTHER`. Espelhar a lista fixa e as regras condicionais no banco e nos esquemas Zod. Rejeitar chaves estranhas e valores incompatíveis inclusive em escritas diretas.

**Precisão.** Validar centavos antes de gravar. Calcular o total da linha no banco por quantidade × valor unitário e somar os resultados filtrados sem armazenar outra coluna editável. Transportar decimais exatos como texto ou centavos dentro do limite seguro. Manter a precisão de valores agregados e formatar em pt-BR. Não usar ponto flutuante para cálculos monetários.

**Concorrência.** Reservar o próximo número em transação, com bloqueio por igreja e restrição única que inclua também linhas arquivadas. Evitar numeração calculada no navegador ou por contagem. A edição exige igreja, Sede, ID, registro não arquivado e versão esperada. Informar conflito e permitir recarregar sem sobrescrever a edição concorrente.

## 4. Acesso, isolamento e auditoria

| Operação | Permissões propostas para o administrador da igreja |
| --- | --- |
| Menu, listagem e detalhes | `assets.view` |
| Criar e editar | `assets.view` e `assets.manage` |
| Emitir a ficha ou um relatório por categoria | `assets.view` e `assets.reports.export` |

- Vincular as três permissões somente a `ADMIN` com escopo `CHURCH`. Exigir vínculo selecionado e ativo. Ajustar o catálogo, os limites por papel e escopo no banco e as opções de personalização na aplicação. Impedir a concessão para outros papéis, mesmo por permissão individual. Um segundo vínculo administrativo inativo ou não selecionado não habilita acesso.
- Adotar o padrão de Documentos no menu com `churchAdminOnly`. Conferir `requireAccessContext()`, `PERMISSIONS`, papel, escopo e vínculo em cada entrada. Se o usuário mudar de igreja ou vínculo com formulário aberto, rejeitar a operação antiga e solicitar recarga. Nunca aceitar a propriedade do bem a partir do formulário.
- Resolver a Sede no banco pela igreja do contexto, `is_headquarters = true`, `status = 'ACTIVE'` e `deleted_at is null`. Não depender do texto “Catedral”. Sem uma única Sede válida, bloquear operações e orientar o administrador a conferir a configuração. Proteger a gravação e a leitura pelo par igreja e Sede, além do ID nas operações individuais.
- Usar o cliente Supabase autenticado, RLS e privilégios explícitos. Negar acesso anônimo e exclusão. Preferir leitura e funções com `SECURITY INVOKER`. Permitir escrita somente nos campos necessários com validação de autoria, versão e propriedade também no banco. Aplicar políticas de leitura, inclusão com `WITH CHECK` e atualização com `USING` e `WITH CHECK`. Validar o acesso direto pela API, incluindo tentativas de escolher outra unidade.
- Auditar criação e edição na transação da gravação. Para a emissão, ampliar de forma restrita os eventos permitidos de auditoria de relatórios, validar novamente o bem e registrar antes de entregar o PDF. Guardar ação, identificadores, autor e horário. Não registrar conteúdo da ficha, valores, placa, RENAVAM, contas, endereço ou texto de busca. Se uma rotina precisar de privilégios adicionais, mantê-la privada, com caminho de busca vazio, objetos qualificados, verificações explícitas e execução mínima.
- No PDF, autorizar novamente, validar origem, limitar o corpo e aceitar apenas ID e versão para a consulta. Usar dados do servidor e resposta `private, no-store`. Em acesso negado ou bem indisponível, não revelar a existência de registros de outra igreja.

Referência para a revisão técnica de [privilégios da API](https://supabase.com/docs/guides/api/securing-your-api) e [políticas de linha do Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

## 5. Desempenho e impacto no sistema online

| Ponto de controle | Critério proposto |
| --- | --- |
| Primeira página | Uma chamada de dados após a autorização para resolver a Sede, resumir e paginar em uma visão consistente dos dados. Entregar até 20 linhas, contagem de registros, soma das quantidades, soma dos valores e indicação de estimativas. Nenhuma consulta por linha. |
| Busca | Consultar uma vez por busca confirmada, ignorar respostas ultrapassadas e filtrar no banco, inclusive quando o resultado estiver depois dos primeiros mil bens. Nenhuma consulta para montar as categorias fixas. |
| Ficha e edição | Uma leitura individual sob demanda. Não mandar contas, RENAVAM, matrícula, observações ou demais detalhes na carga da lista. Carregar o código dos modais quando necessário. |
| Renderização | Preservar Cache Components e pré-carregamento parcial. Deixar sessão e consultas atrás de Suspense com esqueleto correspondente. Integrar a rota ao indicador de navegação administrativa. Carregar o gerador de PDF apenas no servidor ao emitir. |
| Atualização | Começar sem cache compartilhado de dados patrimoniais. Revalidar a rota e recarregar a consulta ativa uma vez após a gravação. Se as medições justificarem cache da primeira página, distinguir igreja, Sede, sessão, vínculo e permissões, autorizar antes da leitura e invalidar só a etiqueta da igreja afetada. |
| Medição | Comparar primeira abertura e repetições, mediana e p95, tamanho da resposta, consultas e JavaScript compactado. Usar o cenário administrativo local com até 40 sessões e dados fictícios. As metas acima ainda precisam de verificação. |

**Índices propostos.** Garantir unicidade de `(church_id, asset_number)` e unicidade parcial por igreja, separadamente para placa e RENAVAM preenchidos em veículos não arquivados. Usar índice que comece por `(church_id, congregation_id)` e suporte a ordenação por nome com a mesma colação da consulta e ID. Verificar no plano se o filtro de categoria merece uma variante. Uma busca por trecho sem acentos precisa de medição própria. Só considerar índice de trigramas sobre nome normalizado se houver benefício demonstrado. Avaliar autorização em conjunto, evitando repetir a resolução do vínculo por linha. Conferir com `EXPLAIN (ANALYZE, BUFFERS)` sob RLS local.

## 6. Etapas e critérios de aceite

| Etapa | Entrega e condição para avançar |
| --- | --- |
| 1. Aprovação funcional | Aprovados Mídia, valor estimado, agrupamento de móveis e ferramentas e adiamento da baixa. A orientação posterior de alinhamento do modal prevalece sobre a ilustração inicial. |
| 2. Banco local e permissões | Criar migração aditiva pelo CLI, sem editar as existentes. Incluir campos, índices, permissões, RLS, validações, consultas e auditoria. Verificar tipos gerados e compatibilidade do aplicativo anterior. |
| 3. Serviços e listagem | Implementar `src/modules/assets`, rota autenticada, menu, filtros, paginação, resumo, estados de carga e falha. Confirmar isolamento e ausência de consultas de Patrimônio em outras telas. |
| 4. Cadastro, edição e ficha | Validar as nove categorias, regras monetárias, troca de categoria, versão concorrente e fluxo no celular e computador. |
| 5. PDF individual | Integrar o cabeçalho de relatórios e a emissão auditada. Conferir campos opcionais, textos extensos, acentos, quebras de página, totais e repetição após falha. |
| 6. Homologação | Executar os testes abaixo em ambiente isolado e registrar resultados. Demonstrar o fluxo com dados fictícios. Corrigir regressões antes de liberar. |
| 7. Publicação autorizada | Confirmar projeto, histórico e simulação da migração. Separar a autorização do banco remoto da publicação da aplicação, inclusive se homologação e produção compartilharem o banco. Aplicar a mudança aditiva antes da interface. Se necessário, voltar a aplicação à versão anterior, preservando os dados. |

### Casos que devem passar

- Duas casas mantêm contas distintas, inclusive números iniciados em zero. Alterar uma casa não altera a outra ou a Sede. Um terreno irregular conserva medidas e área declarada.
- Um veículo sem placa ou RENAVAM não é salvo. Duplicidades são rejeitadas inclusive em solicitações simultâneas. A mensagem não identifica dados de outra igreja.
- Uma câmera precisa apenas de nome, categoria e valor. Trinta cadeiras a R$ 120,00 e uma câmera a R$ 4.800,00 resultam em 2 cadastros, 31 unidades e R$ 8.400,00. Filtrar por Móveis retorna 1 cadastro, 30 unidades e R$ 3.600,00.
- Buscar “camera” encontra “Câmera”. Com mais de 20 resultados, filtros e totais abrangem todas as páginas. Testar nomes repetidos, última página, celular e navegação pelo teclado.
- Testar ausência de sessão, todos os papéis, outra igreja, congregação comum, permissão individual indevida, troca e revogação de vínculo com modal aberto, Sede ausente, bem arquivado e ID alheio. Exercitar página, ações, API direta, banco e PDF.
- Simular duas edições concorrentes, falha de gravação, falha de auditoria e mudança antes da emissão. A aplicação não sobrescreve a versão recente nem entrega PDF sem autorização e registro.

**Verificação técnica na implementação.** Executar Vitest focado, `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` com sessão local em `E2E_STORAGE_STATE`, `npm run analyze:routes -- patrimonio documentos estrutura-eclesiastica/regionais estrutura-eclesiastica/congregacoes` e revisão do diff. Validar SQL local, histórico, privilégios, políticas, planos e Advisors de segurança e desempenho. Regenerar `src/lib/supabase/database.types.ts` pelo CLI. Não usar dados reais.

### Contrato da etapa de banco e permissões

Implementação na [migração de Patrimônio](../../../supabase/migrations/20261223190150_church_assets_and_permissions.sql) e [testes transacionais](../../../supabase/tests/church_assets.sql). O primeiro ambiente de validação é local.

- **Listagem.** Chamar `get_church_asset_page(p_church_id, p_search, p_category, p_page)` pelo cliente autenticado. Omitir a categoria para listar todas. A resposta contém `headquartersId`, `total`, `units`, `amount`, `hasEstimates`, `page` e `items`. Os totais monetários e o número patrimonial vêm em texto. Resultado nulo indica ausência de escopo válido. Uma consulta válida sem bens devolve lista vazia e totais zerados.
- **Criação.** O servidor usa a igreja do contexto e a Sede autorizada. A gravação em `church_assets` determina a unidade novamente no banco e rejeita outra congregação. Código, autores e versão são automáticos. Na apresentação, formatar `asset_number` ou `assetNumber` com o prefixo e preenchimento definidos na seção 2.
- **Edição.** Consultar a ficha pelo ID, igreja e Sede, filtrando `deleted_at is null`. Atualizar com esses mesmos filtros e a revisão original, enviando `revision` incrementada de um. Só indicar sucesso se exatamente uma linha tiver sido alterada. O banco bloqueia revisão incompatível e registra criação e edição na mesma transação.
- **Emissão.** Gerar em memória e chamar `record_church_asset_export(p_church_id, p_id, p_revision)` imediatamente antes de entregar o PDF. Exigir retorno verdadeiro. A função verifica a permissão de exportação e a versão do registro, depois grava o evento sem copiar o conteúdo da ficha.

### Verificação local da etapa de banco e permissões

Em 23/12/2026, o Supabase descartável executou as 167 migrações em ordem, incluindo a nova tabela. Os verificadores de segurança e desempenho não registraram alertas de nível de aviso ou erro. O lint SQL sinalizou 13 funções anteriores, incluindo o SQL dinâmico de `private.count_congregation_dependencies`. Nenhuma função de Patrimônio apareceu nesses apontamentos.

Na API autenticada, oito criações simultâneas geraram oito números distintos. Duas edições com a mesma revisão produziram uma atualização. As consultas de outro papel e a tentativa de escolher uma congregação comum foram bloqueadas. O editor de usuários exibiu as três permissões apenas para o administrador nos cenários do Playwright.

Para medir a consulta, foram usados PostgreSQL 17.6 local, RLS ativa e 3.500 bens fictícios da categoria Mídia, a R$ 12,40 cada. Cada medição individual teve um aquecimento e dez execuções. O teste conferiu a contagem, o tamanho da página e o total de R$ 43.400,00 para a lista completa.

| Consulta | Mediana local |
| --- | ---: |
| Primeira página e totais | 12,45 ms |
| Página 175 e totais | 12,55 ms |
| Busca por um nome sem acento | 6,11 ms |

O teste de carga com `pgbench` utilizou 40 sessões com identidades administrativas distintas, três transações por sessão, consultando a primeira página. As 120 transações passaram, com p95 de 568,56 ms. A medição cobre a execução local no banco. Rede, autenticação HTTP, renderização e desempenho em produção devem ser avaliados separadamente.

### Etapa 3 · Consulta dos bens da Catedral

A [página de Patrimônio](../../../src/app/(authenticated)/patrimonio/page.tsx) usa o menu lateral após Documentos e o menu do perfil no celular. Os quatro atalhos inferiores permanecem disponíveis. O [serviço de consulta](../../../src/modules/assets/services/asset-page.service.ts) valida o vínculo de administrador da igreja e a permissão de leitura na abertura e a cada alteração de filtro ou página. O navegador preserva os indicadores da primeira carga sem filtro. A paginação usa a contagem dos resultados da busca. Cadastro, edição, ficha e PDF ficam nas etapas 4 e 5.

O [teste de navegador](../../../e2e/assets.spec.ts) usa as sessões locais de `scripts/finance-local.mjs` em uma igreja fictícia descartável, com `E2E_ASSETS_LOCAL=true` e os endereços do aplicativo e do Supabase em `127.0.0.1`. Ele inclui 21 cadastros na igreja vazia e verifica as 51 unidades e o total de R$ 1.230.380,50 nas duas páginas. Também cobre os filtros combinados, a pesquisa sem acentos, uma resposta atrasada, a recuperação após falha de rede, a leitura de valores no tablet, o menu no celular e a recusa do acesso da secretaria.

Com a telemetria administrativa habilitada na compilação local, a rota mediu 81,2 KB de JavaScript comprimido, ante 108,2 KB em Regionais e em Congregações. A abertura dessas duas telas não disparou consultas de patrimônio. Cada leitura de Patrimônio fez uma chamada de dados após a autorização.

Na verificação final com os 21 bens, enquanto a máquina também executava as verificações de código, a primeira resposta HTML autenticada completa levou 113,1 ms e teve 225.079 bytes descomprimidos. Em 20 repetições sequenciais, a mediana foi 52,8 ms e o p95 foi 90,3 ms. Essas medições HTTP são locais e excluem a renderização do navegador.

### Etapa 4 · Cadastro, edição e visualização

A listagem abre o [formulário](../../../src/modules/assets/components/asset-form.tsx) por **Novo cadastro** ou pelo lápis de cada bem. O clique na linha, no cartão ou no ícone de olho abre a [ficha](../../../src/modules/assets/components/asset-dialog-content.tsx). Cada categoria exibe pares de controles de mesma largura e altura. Até 650 px, o formulário passa para uma coluna. As informações complementares ficam recolhidas. O formulário informa quais campos serão removidos ao mudar a categoria e aguarda confirmação antes de limpar os valores incompatíveis.

O navegador carrega o código da ficha e do formulário separadamente. A ficha faz uma leitura individual com o cliente autenticado. O botão **Editar bem** reaproveita a ficha e a versão já consultadas. O [serviço de gravação](../../../src/modules/assets/services/asset.service.ts) confere o vínculo ativo, as permissões e os campos recebidos. A igreja vem da sessão. A política do banco e o gatilho verificam a Sede. A atualização exige a revisão original e oferece **Recarregar ficha** em caso de conflito.

Após a gravação, a [rota de salvamento](../../../src/app/api/assets/route.ts) revalida `/patrimonio` e devolve a página atualizada. Sem filtros, essa página já contém os totais da Catedral. Com filtros ativos, o servidor lê a página filtrada e os totais gerais em paralelo e envia ao navegador apenas uma lista. Uma falha na consulta posterior à gravação permite repetir apenas a consulta. A emissão de PDF permanece na etapa 5.

Os [testes de gravação](../../../e2e/assets-registration.spec.ts) exigem `E2E_ASSETS_WRITE_LOCAL=true`, endereços locais de aplicativo e Supabase em `127.0.0.1` e uma sessão administrativa de teste. Executar em uma igreja descartável distinta daquela usada para os totais fixos da etapa 3. Os cenários verificam as dimensões dos campos, valores agrupados, mudanças de categoria, contas com zeros à esquerda, conflito entre duas abas e duplicidade de veículo no celular. Em verificação local adicional, retirar a permissão de gravação com a edição aberta bloqueou a alteração e manteve a ficha disponível para consulta.

### Etapa 5 · Ficha patrimonial em PDF

Na ficha do bem, **Imprimir / PDF** inicia o download sem fechar a janela. A [rota de emissão](../../../src/app/api/assets/pdf/route.ts) aceita um POST da mesma origem, com corpo JSON de até 1.024 bytes contendo apenas o ID e a revisão. Os cabeçalhos identificam o vínculo e a Sede esperados pela tela. O [serviço de exportação](../../../src/modules/assets/services/asset-export.service.ts) deriva a igreja da sessão ativa, exige administrador de igreja com `assets.view` e `assets.reports.export` e consulta o bem com RLS. Editar e exportar são permissões independentes.

O [gerador](../../../src/modules/assets/services/asset-pdf.service.ts) é carregado sob demanda no servidor. A ficha A4 usa a identidade dos relatórios administrativos, código do bem, valores em reais, sinalização de estimativa e campos da categoria. A identificação institucional usa o nome da Sede quando disponível. Sem acesso a Organização, o subtítulo fica **Catedral**, dispensando a consulta a congregações. O rodapé mostra a data e hora de São Paulo e a numeração das páginas.

A emissão gera os bytes em memória. Antes de entregá-los, o banco verifica a versão e a autorização e registra `EXPORT_ASSET_REPORT`. Só um retorno verdadeiro libera o arquivo, com `Cache-Control: private, no-store`. Uma alteração concorrente oferece **Recarregar ficha**. Em falha transitória, o administrador pode repetir a emissão. O aplicativo não mantém cópia permanente nem disponibiliza link público.

### Etapa 6 · Homologação local em 23/12/2026

Os testes usaram uma cópia isolada da aplicação e um Supabase descartável com dados fictícios. As 167 migrações coincidiram com o histórico local. A regeneração dos tipos diferiu apenas por uma linha em branco no final. Os [testes SQL](../../../supabase/tests/church_assets.sql) passaram. Os Advisors de segurança e desempenho não apontaram avisos nem erros.

| Cenário | Resultado observado |
| --- | --- |
| Inventário | Trinta cadeiras de R$ 120,00 e uma câmera de R$ 4.800,00 somaram R$ 8.400,00 em 31 unidades. O filtro Móveis retornou 30 unidades, R$ 3.600,00 e nenhuma estimativa. |
| Dados por categoria | As contas de duas casas permaneceram independentes e conservaram os zeros iniciais. O terreno preservou 325,65 m² e as medidas irregulares. Duas inclusões simultâneas com placa repetida e outro par com RENAVAM repetido gravaram um veículo por par. |
| Navegação e impressão | O teclado abriu e fechou a ficha com retorno de foco. O download manteve o modal aberto no computador e no celular. As fichas renderizadas preservaram acentos, valores extremos, textos extensos e paginação. |
| Concorrência e falhas | Ao alterar a quantidade de 30 para 31 em outra aba, a versão anterior foi recusada. A recarga permitiu emitir R$ 3.720,00. A falha simulada de gravação preservou o formulário. Uma falha induzida no registro de auditoria impediu o download. A nova tentativa gerou uma única emissão. |
| Acesso | Foram verificados ausência de sessão, cinco papéis, escopo de congregação, outra igreja, Sede ausente, permissão individual indevida, bem arquivado simulado e ID alheio. A troca ou revogação de vínculo e a retirada da permissão de exportar com o modal aberto impediram a emissão. A auditoria não copiou os dados da ficha. |

**Medições HTTP locais.** A carga usou 3.500 bens da categoria Mídia a R$ 12,40, com total de R$ 43.400,00. A página 175 continha os 20 últimos bens. A busca sem acentos encontrou “Câmera 3500”. No plano sob RLS a função de escopo executou uma vez e a ordenação dos primeiros 20 itens usou 30 KB. Os tempos abaixo incluem a leitura completa da resposta pelo cliente HTTP local e excluem o desenho da página pelo navegador.

| Compilação de produção local | Amostras | Mediana | p95 |
| --- | ---: | ---: | ---: |
| Listagem após a primeira abertura | 20 | 35,1 ms | 68,6 ms |
| Listagem com 40 sessões administrativas distintas em três rodadas | 120 | 451,1 ms | 571,9 ms |
| PDF individual de imóvel após a primeira emissão | 20 | 64,9 ms | 74,8 ms |

A primeira abertura levou 241,2 ms e retornou 284.916 bytes de HTML descomprimido. As 141 aberturas fizeram 141 chamadas de listagem após autorização. O primeiro PDF levou 240,9 ms e teve 15.292 bytes. As 21 emissões geraram 21 eventos. O JavaScript inicial compactado ficou em 96,4 KB, igual à etapa 4. Documentos mediu 99,4 KB, Regionais e Congregações mediram 108,3 KB cada.

**Verificações de código.** Passaram 65 testes focados, 1.743 testes Vitest no total, 26 cenários Playwright selecionados, TypeScript, build, análise das rotas e revisão de diferenças. O lint estrito passou na cópia limpa. Na árvore original, 42 arquivos temporários anteriores em `tmp/` produziram 99 erros e 136 avisos. Nenhum arquivo de aplicação foi sinalizado.

**Demonstração local.** Em Patrimônio, abrir **Novo cadastro**, escolher **Imóveis**, preencher os dados de exemplo e salvar. Filtrar pelo nome, abrir a ficha com Enter e selecionar **Imprimir / PDF**. Conferir no arquivo o mesmo código, as contas e o valor que aparecem na tela. A ficha de exemplo foi baixada do ambiente descartável. A aplicação em produção e o banco remoto ficaram fora desta homologação local.

### Referências locais para a implementação

- [Navegação e restrição de Documentos](../../../src/constants/navigation.ts) e [contexto de acesso](../../../src/modules/auth/services/access-context.service.ts).
- [Listagem da Organização](../../../src/modules/organization/components/organization-management.tsx), [fichas individuais](../../../src/modules/organization/components/organization-details-modal.tsx) e [paginação de Cargos](../../../src/modules/organization/services/position-page.service.ts).
- [Identificação da Catedral](../../../src/modules/finance/services/finance-payable.service.ts), [contas de congregação](../../../supabase/migrations/20261126010649_congregation_utility_accounts.sql) e [auditoria de relatórios](../../../supabase/migrations/20261222023753_harden_audit_and_api_privileges.sql).
- [Desempenho administrativo](../../supabase/desempenho-administrativo-2026-12-10.md), [leituras e paginação](../../supabase/desempenho-administrativo-fase-2-2026-12-11.md) e [medição de navegação e PDF](../../supabase/desempenho-administrativo-fase-2-2-2026-12-11.md).

## Relatório por categoria

A rota `POST /api/assets/report` aceita uma categoria e um formato. Exige administrador ativo da igreja com `assets.view` e `assets.reports.export`. Usa o vínculo autenticado e confirma a Sede ativa. Os arquivos mostram a igreja, a categoria, a data de emissão, os totais de cadastros, unidades e valores, além de nome, código, local, quantidade, valor total e indicação de estimativa de cada bem.

A consulta `get_church_asset_category_report` lê a categoria inteira de uma vez com RLS. O servidor carrega o gerador do formato solicitado sob demanda. Uma categoria vazia ou acima do limite administrativo de 10.000 cadastros gera um aviso. Nenhuma lista parcial é entregue.

Após renderizar, `record_church_asset_category_export` confere a permissão, a Sede e as revisões de todos os itens. Uma alteração durante a geração exige nova emissão. A auditoria registra um evento `EXPORT_ASSET_CATEGORY_REPORT` com categoria, formato e contagem. O download exige auditoria bem-sucedida e usa `private, no-store`.
