# Financeiro · Consolidação e homologação local · 9.1 a 9.4

14 de dezembro de 2026 · Eclésia · [Amostras e controles](./2026-12-14-fase-9-amostras.json) · [Aceite anterior](./2026-12-14-fase-8-aceite.md)

**Parecer** — A candidata foi ensaiada em um banco que já tinha dados antes de receber as três migrações. A autorização desta rodada se limita à preparação local. O próximo ponto de decisão é a janela de mudança no Supabase compartilhado. A aplicação publicada e o projeto local principal continuam em versões diferentes, conforme planejado.

## 9.1 · Origem, referências e preservação

| Referência | Commit | Migrações no Git | Evidência |
|---|---|---:|---|
| Produção | `6300e07` | 135 | main local, origin, GitHub e implantação de produção pronta na Vercel em gru1 |
| Homologação | `2fc9c84` | 152 | staging local, origin, GitHub e domínio de staging da Vercel pronto em gru1 |
| Principal no Mac | `ea43d8e` | 155 | `codex/financeiro-fase-6`, sete arquivos modificados e oito novos preservados |
| Candidata ensaiada | `8bfe891` | 155 | `codex/financeiro-fase-8` e base de `codex/financeiro-fase-9` |

**Um único banco remoto** atende os dois ambientes. O número 135 conta arquivos na árvore de main. O banco efetivamente utilizado pela produção já tem **152** registros de histórico e PostgreSQL 17.6. Esses registros coincidiram integralmente com staging por nome e versão. A consulta de catálogo confirmou a assinatura e o corpo da RPC anterior do informativo comparado ao laboratório, a ausência da nova RPC do membro e a ausência do bucket e das duas políticas a criar. Isso não constitui comparação completa de todos os objetos do esquema nem revisão de dados reais.

- O GitHub indicou 70 commits em staging além de main, sem commits exclusivos de main. A candidata contém sete commits adicionais, com staging como ancestral direto na linha de histórico. Se essas pontas continuarem iguais, a integração é possível por avanço direto. Não houve merge, rebase, atualização de staging, push ou publicação.
- A reserva externa à árvore contém os 15 arquivos pendentes da Fase 6, a referência de origem, o estado Git e as assinaturas SHA-256. A cópia foi extraída em outro diretório e conferida. A verificação final voltou a comparar cada conteúdo e o estado Git. Os outros diretórios e os quatro stashes foram mantidos. Dois diretórios de outras frentes também tinham trabalho pendente e uma entrada antiga estava marcada pelo Git para poda. Nada foi removido.
- Referências locais de segurança em `refs/codex/financeiro-9-20261214/` para main, staging e fases 6, 7 e 8. A referência da Fase 6 protege o commit. A cópia externa protege as edições sem commit. Nenhuma dessas reservas substitui um backup fora do computador.

## 9.2 · Candidata de integração

O código validado tem SHA `8bfe8916c2fbf8dcdbce0d0e5286ae592de25c6b`. A branch da Fase 9 foi aberta em diretório próprio, preservando a principal. Como os sete commits já formavam uma sequência, não foi necessário remontar as mudanças. Os dois arquivos desta entrega acrescentam apenas evidência documental.

| Escopo de staging até a candidata | Arquivos | Revisão |
|---|---:|---|
| Aplicação e testes de unidade | 70 | Financeiro, extrato de membros, encerramento de sessão após acesso financeiro, telemetria, documentos e limpeza de partes temporárias |
| Testes de navegador | 23 | Escopo, repetição, impressão, importações, contas e regras de demonstrativo |
| Executores de laboratório | 22 | Suporte local das fases aprovadas, incluindo a triagem curta já existente. Sem executar carga. |
| Supabase | 9 | Três migrações adicionais, quatro testes SQL e dois controles de verificação |
| Evidências históricas | 14 | Relatórios e amostras de fases concluídas |

**138 arquivos**, sendo 56 adicionados e 82 modificados. A comparação incluiu integridade dos 22 arquivos com assinaturas da Fase 8, histórico das migrações, verificação de espaços pelo Git e busca de arquivos locais, chaves, credenciais e dados de sessão. Nenhuma correspondência preocupante nos padrões examinados. Não há alterações em dependências, lockfile, configuração do Next, configuração versionada do Supabase ou Vercel em relação a staging. A instrumentação em andamento na Fase 6 não entrou na candidata. A busca por padrões tem cobertura limitada e deve acompanhar a revisão humana antes da publicação.

## 9.3 · Atualização com dados e ensaio de retorno

**Isolamento.** O perfil Colima eclesia estava parado e foi iniciado. As pilhas que já existiam voltaram com a máquina virtual. O projeto novo `eclesiaf9` começou sem usuários e sem operações financeiras. A primeira inicialização de banco vazio utilizou a publicação padrão de portas em todas as interfaces. Antes de criar usuários, a pilha foi reiniciada com o mesmo volume e [rede local vinculada a 127.0.0.1](https://supabase.com/docs/guides/local-development). Conferência no Docker e no Mac para API 56721, PostgreSQL 56722 e Mailpit 56724. Aplicações locais nas portas 3287, 3288 e 3289. Cópias extraídas do Git sem .env reais ou vínculo remoto. Pagamentos em modo de teste e e-mail local.

A instalação recebeu as 152 migrações de staging. A igreja de referência começou com 3.500 membros, 38 unidades **incluindo a sede**, 40 caixas e contas, 1.142 operações e 1.182 itens no razão. Se houver 38 congregações além da sede, há uma unidade adicional a considerar. Existe uma segunda igreja de controle e há massa auxiliar para os testes do módulo de membros. Os totais na tabela seguinte abrangem todas as massas depois dos dois fluxos de escrita das versões publicadas.

| Momento | Operações | Razão | Revisões | Recibos | Auditoria | Diferenças nos 12 controles |
|---|---:|---:|---:|---:|---:|---:|
| Esquema 152 com dados | 1.174 | 1.217 | 1.174 | 42 | 3.640 | 0 |
| Cópia recuperada em `f9_retorno` | 1.174 | 1.217 | 1.174 | 42 | 3.640 | 0 |
| Após 153 | 1.174 | 1.217 | 1.174 | 42 | 3.640 | 0 |
| Após 154 | 1.174 | 1.217 | 1.174 | 42 | 3.640 | 0 |
| Após 155 | 1.174 | 1.217 | 1.174 | 42 | 3.640 | 0 |

Além das contagens, compararam-se assinaturas do conteúdo de **36 tabelas** e quatro respostas do informativo em duas unidades e dois períodos, removendo apenas a data de geração das respostas. Uma assinatura global inicial divergiu com contagens idênticas. A comparação foi repetida com ordem explícita em cada tabela, ordenação do conjunto de tabelas e fuso UTC. As 36 assinaturas coincidiram individualmente na origem e na restauração. O mesmo método foi mantido em cada atualização. O primeiro resultado foi inconclusivo. Não houve ajuste de dados para obter igualdade.

1. [153 · Extrato do membro](../../supabase/migrations/20261213171857_member_finance_export_snapshot.sql) cria `get_member_finance_export` com execução como chamador, quatro permissões, RLS, autorização de arquivados e limite de 10.000 itens. Há limite local de 2 s de espera por travas. A versão nova depende da função.
2. [154 · Informativo mensal](../../supabase/migrations/20261213201930_finance_informative_months.sql) substitui a implementação de `get_finance_informative_report`, preserva a assinatura e os direitos do chamador. O código anterior passa a usar esse novo corpo assim que a migração termina. Conferir totais e acessos entre as duas etapas.
3. [155 · Importações](../../supabase/migrations/20261213201931_finance_import_parts.sql) cria `finance-import-parts` privado, com 1.048.592 bytes por objeto, e duas políticas restritivas. Conferidas ausência prévia, criação das políticas, proteção e limpeza. Confirmar ausência de colisão de nome e execução da limpeza no destino.

A execução foi local e individual via `supabase migration up --local`, com uma única nova migração disponível a cada passagem. O histórico foi conferido por nome e versão em cada ponto. Os diretórios finais de migrações coincidiram byte a byte. Nenhum arquivo histórico foi modificado. Vinte e quatro funções e 33 vínculos passaram pela verificação da Fase 2. As 15 chaves estrangeiras ainda sem validação retroativa no catálogo remoto exigem revisão do acervo real em condições autorizadas. A massa fictícia não permite atestar a consistência desse acervo.

### Recuperação e limites da prova

O CLI listou nove backups físicos do Supabase. O último apareceu como concluído em **14/12/2026 às 03h50 de Brasília**. A recuperação por instante estava desativada. A consulta limitou-se ao catálogo, sem baixar ou restaurar material real. Confirmar novamente a idade do último ponto recuperável na janela e acordar a perda máxima tolerável. Gravações posteriores precisam de reconciliação própria.

- O banco fictício anterior à atualização foi exportado por fluxo direto de `pg_dump` para `pg_restore`, em transação única, em outro banco do mesmo PostgreSQL. Foram excluídos dados efêmeros de sessões, MFA de sessão, tokens, fluxos de autenticação e segredos do Vault, além de publicações e assinaturas. A prova não cobre perda do host nem uma restauração gerenciada completa.
- Foi testada separadamente a cópia de um PDF fictício por memória entre dois buckets privados de ensaio. A leitura no destino preservou o SHA-256 e a abertura do documento. O acesso anônimo foi recusado nas duas origens de leitura. Os objetos e buckets dessa prova foram removidos. Isso verifica o procedimento para um objeto. Ainda é necessário confirmar um backup independente dos arquivos reais e seus vínculos, pois o [backup do banco Supabase](https://supabase.com/docs/guides/platform/backups) cobre metadados do Storage.

## 9.4 · Evidência de aceite

| Área | Resultado desta rodada |
|---|---|
| Qualidade da candidata | Lint sem avisos, tipos e 1.466 testes em 212 arquivos. Oito testes dos executores e matriz de documentos em processo separado. |
| Builds em modo de produção | main 67/67, staging 70/70 e candidata 70/70 páginas estáticas. Mesmas versões da aplicação que os commits da seção 9.1. |
| Escritas nas versões anteriores | Entrada, correção e cancelamento pela main e pela staging antes e depois da atualização. Quatro fluxos aprovados no navegador com banco fictício. |
| Documentos nas três versões | Nove respostas HTTP 200 com assinatura de arquivo válida. Informativo, analítico e XLSX do membro em main, staging e candidata no esquema 155. Não houve nova comparação visual completa entre as três versões. |
| Navegador da candidata | 212/212, nenhum ignorado e nenhuma repetição automática. Foram 34 centrais, 13 de atualização, 5 de recibos, 6 de membros e 154 adicionais. Sem a falha de seletor registrada na [Fase 8](./2026-12-14-fase-8-aceite.md). |
| Acesso e documentos | Sete casos com relógio real e um com relógio controlado. Incluem duas igrejas, revogação durante edição, perfis, leitura de anexos, expiração real de URL, histórico, exportação e limites da API. |
| Sessão inativa | Apenas no caso de acesso anônimo e inativo foi adiantado `Date.now` em 31 minutos no processo local da aplicação. A resposta de acesso e o redirecionamento foram conferidos. Nenhuma alteração no Mac, no Auth ou no código versionado. Resultado simulado, sem medição de inatividade da Fase 6. |
| Importação e documentos grandes | 15/15 verificações de transporte, limites e repetição em PDF e XLSX, sem partes remanescentes ao final. Prova em papel dispensada anteriormente. |
| Concorrência funcional | 27/27 cenários, com saldo igual ao razão. Incluem reenvio, conflito, falha parcial, estorno, transferências opostas, importação, exportação durante correção e contabilidade. Sem ensaio de carga. |
| Banco | 34/34 roteiros SQL na execução final, com reversão e confirmação de término. Seis falhas deliberadas detectadas e revertidas pelo verificador da massa. Doze controles sem divergência após as gravações e no encerramento. |
| Rotas | 15 analisadas. Mesmos tamanhos gzip da Fase 8 na precisão da ferramenta. Uma diferença bruta de 0,1 KB na rota do comprovante. Lançamentos com 255,6 KB gzip e detalhe de importação com 251,9 KB, inclusive dependências compartilhadas. |

**Intercorrências e retestes.** A primeira rodada SQL foi descartada. O limite do processo cliente foi configurado em 115 s, abaixo dos 240 s que o próprio roteiro de documentos admite. O processo cliente avançou e uma transação continuou ocupada no PostgreSQL. Houve seis erros posteriores e uma espera por trava de transação observada. A rodada válida elevou o limite externo a 330 s, conferiu o término após cada rollback e repetiu os 34 arquivos em série. O caso de documentos demorou 149,4 s no laboratório. Essa duração abrange construção da massa e verificações de muitos limites. Não é a latência de uma emissão. As assinaturas das 36 tabelas coincidiram antes e depois da rodada válida, incluindo a auditoria.

**Advisors e tipos.** Os Advisors locais registraram 629 itens INFO no projeto inteiro, sendo 141 chaves sem índice dedicado, 478 índices sem uso observado e dez tabelas com RLS sem política. Sem WARN ou ERROR no relatório local. A diferença de índices sem uso em relação à Fase 8 é sensível à janela de coleta. Não criar nem remover índices com base apenas nisso. A primeira geração de tipos procurou a rede padrão. A repetição com a rede dedicada passou com aviso `MaxListenersExceededWarning` e uma quebra de linha a mais no fim. Contratos idênticos após retirar o espaço final, sem alterar os tipos do repositório.

### Nova comparação de Caixas e Relatórios

Abertura direta no Chromium local, 1.440 × 900, sede em novembro de 2026, mesma sessão administrativa, mesmo esquema 155. Um navegador, um acesso por vez e blocos staging → candidata → candidata → staging. Um par de aquecimento excluído de cada bloco. Doze medições por tela e versão. O relógio simulado de autenticação não participou desta comparação. O servidor da referência foi reiniciado antes dos blocos. Caches do servidor não foram forçados. A leitura ocorreu durante a espera de uma URL assinada, depois da suíte de navegador e antes das corridas.

| Tela e versão | Primeiro byte p50 | DOM interativo p50 | Conteúdo visível p50 | Faixa até conteúdo |
|---|---:|---:|---:|---:|
| Caixas · staging | 11 ms | 74 ms | 316 ms | 88–318 ms |
| Caixas · candidata | 9 ms | 71 ms | 314,5 ms | 83–396 ms |
| Relatórios · staging | 11 ms | 65 ms | 317,5 ms | 93–319 ms |
| Relatórios · candidata | 10 ms | 65 ms | 316,5 ms | 313–324 ms |

Para contar a tela como visível, foram exigidos o título e um cartão com o texto de saldo ou o botão de geração. `domInteractive` se refere ao documento do navegador e não mede a conclusão da hidratação do React. O critério de conteúdo é mais estrito que o da Fase 8. A diferença de medianas em Caixas foi pequena nesta amostra. Ainda houve variação individual, inclusive o maior tempo de 396 ms. O primeiro byte chegou cedo em ambas as versões. A próxima investigação deve observar a chegada do conteúdo financeiro e sua renderização. Estes números não identificam a causa, nem representam a Vercel ou a capacidade sustentada do Micro.

## Plano operacional para decisão posterior

1. **Conferir o alvo.** Reconsultar as duas pontas do GitHub, aliases e identificadores das implantações prontas, ambiente, chaves configuradas por nome, conexão ao banco correto, histórico e objetos existentes. Conferir se um push de branch abriria um preview com acesso ao banco compartilhado. Manter esse acesso bloqueado para testes com escrita. Se as pontas ou o histórico mudarem, interromper e recalcular a diferença. Não incluir a árvore da Fase 6.
2. **Preparar a janela.** Obter autorização específica para cada recurso compartilhado. Identificar responsáveis técnico e financeiro, confirmar o backup recuperável, a cópia dos arquivos privados, as operações desde o último backup, o limite aceitável de perda e o prazo de retorno. Rever as 15 FKs em ambiente autorizado, as transações longas e os riscos de bloqueio. Verificar os doze controles com visibilidade completa e sem saída de dados pessoais, somente em escopo autorizado.
3. **Promover com pontos de parada.** A mudança de banco afeta produção imediatamente, ainda com main publicada. Se autorizada, fazer primeiro a revisão do plano pendente. Prosseguir só se forem os três arquivos conhecidos. Verificar o resultado, grants, travas e conciliação de cada passo. Parar se houver espera anormal, dados divergentes, acesso indevido ou objeto inesperado. Não publicar a candidata sobre 152 migrações.
4. **Integrar somente após o banco estar compatível.** Com aprovação de GitHub e Vercel, promover a revisão exata de staging combinada com o responsável, conferir o SHA e a implantação pronta, verificar o alias e executar apenas consultas permitidas. A produção continua na main. Testes com escrita, concorrência e carga ficam fora do ambiente compartilhado.
5. **Retorno.** Paralisar os fluxos afetados e preservar auditoria, chaves de intenção e pedidos sem resposta. Conferir se o problema é aplicação, banco ou objeto privado. Se for da aplicação, escolher a última implantação compatível **do mesmo ambiente** e conferir as variáveis daquela versão. Utilizar o [retorno da Vercel](https://vercel.com/docs/instant-rollback) somente quando aprovado. A aplicação anterior continuará usando o novo corpo do informativo. Se a falha for na função ou no Storage, o retorno do aplicativo sozinho não basta. Conter o impacto e revisar correção progressiva, sem editar, desfazer ou apagar migrações antigas. Se houver perda de dados, [recuperar em projeto isolado](https://supabase.com/docs/guides/platform/clone-project), desligar efeitos externos, conferir arquivos, reconciliar todas as operações posteriores ao ponto restaurado e obter validação financeira antes de uma troca. Sem reenvio em lote.
6. **Alinhar o Mac ao final.** Manter a Fase 6 em diretório próprio ou reserva restaurada e validada. Não substituir a árvore com alterações. Só depois da publicação aprovada, comparar local, origin/staging, GitHub, implantação e histórico. A etapa 9.6 exige identidade de commit entre a árvore de trabalho escolhida e staging. O código de produção continua separado.

### Como reproduzir

- Usar o lockfile correspondente a cada commit, Node 24.21.0, npm 12.2.0, Next 16.3.5, PostgreSQL 17 e CLI Supabase 2.117.0. A main teve instalação própria com `npm ci`. Staging e candidata compartilharam a versão do lockfile e receberam cópias locais das dependências. Usar `git archive` e conferir ausência de ambiente real ou projeto vinculado. Seguir a preparação dos laboratórios das [fases anteriores](./2026-12-14-fase-8-aceite.md). Os adaptadores de identificação de projeto, portas e seleção de testes foram temporários, fora da árvore de entrega.
- Subir o Supabase em projeto exclusivo, somente as 152 migrações iniciais, sem Studio, Realtime, Edge Runtime, Supavisor ou telemetria. Preparar massa, sessões e fichas. Repetir a sequência de gravações, restauração, atualização e comparações das seções anteriores. Para os informativos usar sede e uma unidade, setembro a novembro e novembro de 2026, sem prebenda ou repasse nas quatro comparações SQL. Comparar o JSON sem `generatedAt`.
- Rodar `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test -- --maxWorkers=3 --reporter=dot`, `npm run build`, `npm run test:e2e` com perfis fictícios, um trabalhador e zero tentativas automáticas. A seleção abrange os 45 arquivos financeiros e seis casos da ficha de membro. Rodar `npm run analyze:routes` com os caminhos das amostras. Incluir testes das fases 2, 3 e 5, os arquivos SQL registrados, `finance_preflight.sql`, `finance_phase2.sql`, Advisors e geração local dos tipos em separado.
- Manter sessões, arquivos privados, logs e alterações temporárias fora do Git. O laboratório local foi encerrado com os volumes preservados. O Colima e os serviços de outros projetos foram mantidos.

**Limites do aceite.** A Fase 6 e a carga prolongada da Fase 7 continuam suspensas. A prova de compatibilidade cobre os fluxos testados e não certifica todos os módulos da main, a integridade do acervo real, a capacidade da infraestrutura ou uma recuperação completa de produção. As etapas 9.5 e 9.6 não foram executadas.
