# Eklesias e Financeiro · Homologação da identidade 1.1

**21 de dezembro de 2026 · Etapa 07 · Publicação pendente**

A versão web passou nas verificações locais. A decisão de publicar a instalação conjunta continua em aberto. Ainda faltam Android com Chrome e iPhone com Safari físicos, uma origem HTTPS de teste autorizada e a verificação dos atalhos nas duas ordens de instalação. Nenhuma mudança foi enviada a um ambiente remoto.

| Entrega | Resultado local | Condição que falta |
| --- | --- | --- |
| Identidade web | Login, recuperação, navegação, favicons, títulos e separação da marca da igreja verificados | Conferir a origem pública do cartão de compartilhamento e o teclado nos aparelhos |
| Giro Financeiro | Atualização do serviço da versão original, isolamento do cache e preservação de edições testados | Observar a troca do ícone em uma instalação anterior, sem reinstalar |
| Instalação do Eklesias | Manifesto, seis artes do iPhone e alternância com o Financeiro verificados | Confirmar duas instalações, abertura por ícone, captura de links e tempo de partida no sistema operacional |

## Comparação com a versão anterior

A referência é `c3c3fae`, anterior às seis etapas de identidade. A candidata inclui `f761af6` e os ajustes desta etapa. Ambos os builds de produção foram gerados na mesma máquina com Node 24.21.0, a mesma versão do Next.js, o mesmo lockfile e dados fictícios em Supabase local. Os builds com telemetria e navegação instantânea ficaram separados.

### Carregamento das páginas

LCP é o tempo até a exibição do maior elemento de conteúdo visível. A tabela traz medianas em milissegundos no Chromium, em rede local. Cada célula agrega cinco visitas. Na abertura fria foi criado um contexto limpo. Na quente houve nova navegação à mesma URL nesse contexto. As revisões foram alternadas.

| Página | Largura | Fria antes | Fria depois | Quente antes | Quente depois |
| --- | ---: | ---: | ---: | ---: | ---: |
| Login | 390 | 28 | 28 | 52 | 60 |
| Login | 1440 | 36 | 36 | 28 | 28 |
| Recuperação | 390 | 28 | 28 | 48 | 48 |
| Recuperação | 1440 | 32 | 32 | 28 | 28 |
| Painel | 390 | 124 | 120 | 368 | 356 |
| Painel | 1440 | 136 | 136 | 372 | 376 |
| Financeiro | 390 | 312 | 312 | 328 | 320 |
| Financeiro | 1440 | 320 | 320 | 332 | 332 |
| Membros | 1440 | 156 | 172 | 320 | 316 |
| Eventos | 1440 | 144 | 136 | 376 | 384 |
| Lançamentos | 1440 | 316 | 324 | 328 | 324 |

As 220 visitas da tabela foram complementadas por 112 visitas em sete pares por cenário para login, Membros e Lançamentos. Na repetição, o login móvel quente passou de 44 para 48 ms. Membros a frio passou de 156 para 160 ms e Lançamentos permaneceu em 316 ms. As pequenas diferenças no login quente e em Membros se repetiram com menor magnitude. Devem ser acompanhadas quando houver dados reais.

Nas 332 visitas não houve download de arte de abertura ou cartão social, chamada externa, erro de página, resposta HTTP de erro ou nova rolagem horizontal. O maior CLS da rodada principal foi 0,00134 nas duas revisões. As medições são de página. O tempo desde o toque no atalho ainda precisa ser medido nos aparelhos.

### Entrada autenticada

Vinte entradas reais com credenciais descartáveis em builds locais instrumentados, com cinco amostras por condição e revisão, em 390 px. A chegada ao painel é medida a partir do envio do formulário. Os dois intervalos não devem ser somados.

| Marcador | Fria antes | Fria depois | Quente antes | Quente depois |
| --- | ---: | ---: | ---: | ---: |
| `login.form.ready` | 73 ms | 78 ms | 31 ms | 32 ms |
| `login.dashboard.ready` | 444 ms | 442 ms | 436 ms | 432 ms |

### Peso dos arquivos

Nas 52 páginas analisadas, a quantidade de blocos JavaScript não mudou. Em gzip, 41 diminuíram, dez ficaram iguais e apenas `/onboarding` aumentou 0,1 KiB, de 41,5 para 41,6 KiB. Os sete caminhos principais ficaram menores na medição por rota.

| Rota | Gzip antes em KiB | Gzip depois em KiB | Variação de JS na rede em desktop, bytes | Variação de transferência total a frio em desktop, bytes |
| --- | ---: | ---: | ---: | ---: |
| `/login` | 43,4 | 42,7 | −1.155 | +5.138 |
| `/recuperar-senha` | 42,5 | 41,8 | −1.155 | +4.334 |
| `/` | 75,7 | 75,6 | +250 | +4.949 |
| `/membros` | 105,8 | 105,7 | +244 | +5.786 |
| `/eventos` | 98,6 | 98,5 | +248 | +5.318 |
| `/financeiro` | 180,7 | 180,5 | +248 | +1.967 |
| `/financeiro/lancamentos` | 280,0 | 279,8 | +248 | +1.918 |

O analisador conta os blocos de referência da rota. A rede também inclui código compartilhado, HTML, estilos e artes. A coluna de JS compara o corpo transferido com compressão. A coluna total inclui os demais recursos e cabeçalhos. Em 390 px, a transferência total a frio cresceu 3.309 bytes no login, 1.954 no painel e 382 no Financeiro. O pequeno acréscimo de JS fora do login inclui a proteção contra duplicidade de metadados durante a primeira navegação. Nenhuma biblioteca ou fonte foi adicionada.

## Verificação visual e ajustes finais

Foram comparados 32 pares de capturas dos builds original e final em Chromium 151 e WebKit 26.5. As 798 caixas comparáveis coincidiram em posição e dimensão. A contagem trata em separado o novo desenho do nome da marca, 16,92 px mais estreito, e o título de 1 × 1 px mantido para leitores de tela na barra recolhida. O contêiner da marca financeira ganhou o papel de imagem acessível e manteve suas dimensões.

- A tela de carregamento do login reservava alturas maiores que os controles finais em 320 × 568. A senha subia 12 px e o botão 24 px. No tablet e desktop havia diferença de 5 px. O primeiro campo do cadastro também se deslocava até 25,58 px. Os espaços temporários foram alinhados às medidas finais. Os testes com e sem execução dos scripts da página verificam as posições com tolerância de 1 px em quatro tamanhos.
- A troca do nome e da imagem de uma igreja fictícia passou no ensaio local. A evidência de duas instituições da Etapa 03 complementa esse cenário. As artes de instalação não usam imagens de igrejas.
- O teste de pré-carregamento aguarda a lista de vínculos se estabilizar e ainda exige a lista exata. Após uma leitura inicial duplicada, foram conferidas 64 aberturas das versões anterior e corrigida em dois navegadores, sem downloads repetidos de uma mesma arte.
- O teste do cartão de login agora respeita a omissão de origens inválidas ou de loopback em staging. Informar ao Playwright o mesmo `NEXT_PUBLIC_SITE_URL` e o mesmo ambiente usados no build. A prévia publicada dependerá de uma origem HTTPS institucional válida.
- Na primeira execução de telemetria, a igreja fictícia não tinha registro de preferências. A marcação de Configurações depende da disponibilidade desses dados. Depois de completar a configuração exclusivamente no laboratório, os quatro testes de telemetria passaram.

## Instalação e reversão

O painel anuncia `/eklesias.webmanifest` e inicia em `/`. O Financeiro usa `/financeiro.webmanifest` e inicia em `/financeiro`. Os identificadores são distintos e os dois escopos continuam em `/`. O login compartilhado preserva o destino solicitado e não oferece instalação. O perfil contábil segue para o Financeiro.

Em HTTPS local com certificado temporário, os perfis móveis fizeram 38 verificações de identidade, com as duas ordens de acesso, suspensão e reativação da instalação geral e perfil contábil. O Chromium não apontou erros na leitura dos manifestos. O WebKit selecionou uma imagem para cada um dos seis tamanhos em retrato e nenhuma nos três controles de paisagem, escala ou tamanho não cobertos. O Android recebe a cor `#415BA5` e os ícones comuns e adaptáveis de 192 e 512 px. A abertura fica a cargo da plataforma, sem temporizador.

Na troca do build original pelo final na mesma origem local, o serviço financeiro aguardou a ação de atualizar. O identificador, a rota inicial, o escopo e o registro permaneceram os mesmos. O endereço do ícone passou a indicar a versão 1.1. O único documento guardado pelo serviço permaneceu `/financeiro-offline.html`. As sete verificações sem rede reservaram a contingência verde ao Financeiro e a seus retornos de login. Até atualizar o serviço antigo, uma instalação existente ainda pode usar a regra anterior.

**Controle de ativação.** A configuração padrão mantém a instalação geral habilitada como na Etapa 06. Para uma liberação parcial ou reversão, configurar `EKLESIAS_PWA_ENABLED=false` no build e na execução, gerar uma nova compilação e conferir novamente os cabeçalhos. Isso retira do painel o manifesto, o ícone Apple de instalação e as imagens de abertura, preservando os favicons, os arquivos já distribuídos, a barra do navegador, o filtro offline e a proteção de metadados duplicados. O build com essa opção passou em 19 testes. A opção não remove atalhos existentes nem limpa o cache de usuários.

A [orientação do web.dev sobre escopos sobrepostos](https://web.dev/articles/building-multiple-pwas-on-the-same-domain) descreve possíveis conflitos na oferta de instalação e no encaminhamento de links. Só a verificação física permite decidir se os dois atalhos convivem adequadamente nesta origem.

### Antes de autorizar publicação

1. Em Android com Chrome e iPhone com Safari, usar homologação HTTPS autorizada. Em cada plataforma, testar primeiro a atualização de um Financeiro já instalado e depois a instalação do Eklesias. Repetir em perfil limpo na ordem inversa.
2. Registrar aparelho, versões, se a segunda instalação foi oferecida, nome e ícone de cada atalho, abertura fria e quente, modo independente, orientação e destino. Conferir o teclado, o menu Mais, links diretos, expiração real, retorno por perfil, edição pendente, perda de rede e reconexão.
3. Se houver bloqueio da segunda instalação, tela ou link incorreto, manter a oferta geral suspensa. Preservar as URLs do Financeiro e os dados locais. Não reverter a Etapa 06 inteira, pois isso também removeria correções de convivência.
4. Com a autorização correspondente, verificar separadamente identidade web, Giro Financeiro e instalação do Eklesias, nessa ordem. Os marcos de Git das etapas anteriores são referências de comparação. A revisão corrigida e a opção de ativação devem ser consideradas antes de escolher o conteúdo de cada liberação.
5. Depois de uma publicação autorizada, comparar p75 por rota, dispositivo e tipo de entrada em janelas equivalentes. Metas do projeto de LCP até 2,5 s, INP até 200 ms e CLS até 0,1. Os números locais não substituem essas métricas.

## Cobertura e reprodução

| Verificação local | Resultado |
| --- | --- |
| `npm run lint -- --max-warnings=0` e `npm run typecheck` | Passaram nas duas revisões |
| `npm test` | 1.574 testes em 227 arquivos na referência e 1.644 em 230 arquivos na candidata. A seleção focada de 82 está incluída no total da candidata |
| `npm run build` seguido de `npm run analyze:routes` | Builds de produção e análise de 52 páginas nas duas revisões |
| `npm run test:e2e` sem sessão | 510 cenários coletados, 19 aprovados e 491 ignorados na execução pública |
| Execuções com pré-requisitos específicos | Mais 101 cenários distintos aprovados. Total de 120 de 510, sem somar repetições, execuções em outro navegador ou builds alternativos. Os 390 restantes não foram validados |

Para repetir a comparação, iniciar cada build em uma porta local própria com `npm run start`. Apontar `E2E_BASE_URL` para a porta correspondente. Usar a mesma massa sintética e separar os seguintes perfis em ambientes descartáveis.

- Sessões por função em `E2E_STORAGE_STATE`, contas de acesso temporárias, `E2E_FINANCE_FIXTURE` e `E2E_MEMBER_REPORT_FIXTURE`. Executar login, recuperação, identidade, navegação, barra lateral, menus, expiração simulada, configurações, acessibilidade dos controles e atualização financeira. Repetir os fluxos críticos em WebKit.
- Instância vazia e `E2E_FIRST_CHURCH=1` para o primeiro cadastro. O seletor inicial incluía um controle extra. Depois de restringir a comparação aos campos visíveis e corrigir as medidas provisórias, o teste passou nos dois navegadores.
- Build separado com `E2E_TESTING=true` para navegação instantânea. O gerenciador de documentos não encontrou o acionador na primeira passagem e passou ao repetir isoladamente. Foram cobertos os 21 cenários desse arquivo.
- Build e execução locais com `VERCEL_TARGET_ENV=staging` para marcadores de tempo e verificação do cartão. Repetir a transição entre aplicativos também em um build com a instalação geral suspensa.

As verificações de identidade utilizaram perfis e dados de teste específicos. Não houve execução integral dos fluxos de negócio de documentos, relatórios, organizações, eventos, membros ou operações financeiras. Algumas suítes pedem bases próprias de importação e recuperação, portas fixas como 3217 e 3268, Supabase na porta 56321, contêiner `supabase_db_eclesia`, caixa de e-mail de testes, registros de eventos ou permissões e documentos específicos. O laboratório desta etapa foi mantido separado desses ambientes. O arquivo `cobertura.csv` no pacote de evidências discrimina as contagens, as variáveis referenciadas e os serviços locais por arquivo de teste. Não contém valores de sessão ou credenciais.

As medições e capturas ficam no pacote local em `tmp/identidade-1-1/depois/`. O comparativo pode ser aberto offline. Nenhum dado de produção, serviço de pagamento ou envio real de e-mail foi usado.
