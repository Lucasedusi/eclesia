# Fase 12 · Busca e finalização de lançamentos no celular

15 de dezembro de 2026 · Base local `e5913bd` · Continuação da [Fase 11](2026-12-15-fase-11-lancamentos-mobile.md).

## Escopo

Inclusão manual de entradas e saídas no fluxo de quatro etapas, escolhido quando o modal abre com até 760 px de largura. A apresentação se mantém durante a rotação. Foram preservados o formulário do computador, as correções, as importações, as transferências e as regras de acesso. Sem mudanças em ações de servidor, banco, migrações ou dependências.

| Etapa | Resultado |
| --- | --- |
| 12.1 · Progresso | O indicador ganhou 20 px acima e abaixo e uma distância de 12 px entre texto e barras. Em altura reduzida, o cabeçalho e o progresso ficam compactos. |
| 12.2 · Identificação | Na busca por nome, o administrador pode filtrar a congregação antes de digitar. A tesouraria continua limitada ao escopo autorizado pelo servidor. |
| 12.3 · Teclado | O fundo opaco ocupa a tela inteira. A área interna acompanha a altura e o deslocamento visíveis. Na busca compacta, o campo fica fixo durante a rolagem dos resultados e o botão Continuar sai do caminho. O botão volta ao sair da busca ou ao recuperar a altura normal. |
| 12.4 · Seleção | Escolher uma pessoa mantém a etapa e leva o foco ao cartão. A lixeira de 44 × 44 px limpa só a seleção e devolve o foco à busca. |
| 12.5 · Confirmação | O cartão oferece Imprimir e Compartilhar lado a lado quando o usuário tem permissão e há comprovante. O X fecha apenas o cartão. Iniciar outra identificação também retira as ações anteriores. |
| 12.6 · Conferência | Salvar retorna à identificação após confirmação do servidor. Salvar e imprimir segue o mesmo caminho e abre a impressão do comprovante confirmado. Os padrões válidos de pagamento e o atalho da Fase 11 continuam disponíveis. |
| 12.7 · Listagem | A lista móvel fica sem o cartão de confirmação. As ações permanecem nos detalhes. Avisos de falha e operações pendentes continuam disponíveis. |
| 12.8 · Validação | Verificações locais em cópias isoladas, com base sintética, perfis autenticados e build de produção. |

## Integridade e privacidade

- O navegador pode reservar uma aba vazia durante o toque em Salvar e imprimir. O endereço do comprovante só é atribuído após a confirmação. Se o navegador bloquear a aba, a confirmação oferece outra tentativa de impressão sobre o mesmo comprovante.
- A perda da resposta após a gravação fecha a aba reservada e preserva a intenção de imprimir. O teste de recuperação verificou a mesma chave nas duas requisições, uma única operação, um lançamento, uma revisão, um movimento no caixa e um comprovante emitido.
- Compartilhar prepara o link sob demanda e mostra validade e orientação sobre o destinatário. Reabrir o painel reutiliza o link válido em memória. Enviar exige nova ação e depende do compartilhamento nativo. Copiar link fica disponível como alternativa. Nenhum novo link é preparado ao salvar.

## Evidências locais

O laboratório usou Node.js 24.21.0, Next.js 16.3.5 e Supabase local sem vínculo remoto. A base de partida recebeu as 156 migrações existentes, 3.500 membros fictícios, 38 unidades incluindo a sede, 40 caixas e contas, 1.142 operações e 1.182 registros no livro de movimentações. A busca incluiu 80 nomes semelhantes. Os endereços e identificadores dos serviços de teste foram adaptados apenas nas cópias isoladas.

- `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test` e `npm run build` passaram. O Vitest aprovou 1.479 testes em 214 arquivos. O lint e os testes unitários usaram uma cópia limpa do conteúdo versionado com as alterações desta fase, sem temporários anteriores ignorados pelo Git.
- Na rodada final, `npm run test:e2e` aprovou 102 de 102 cenários do Financeiro em 19 arquivos, com Chromium, um processo de execução e zero repetições automáticas. Nenhum cenário foi ignorado. A execução levou cerca de 2,8 minutos.
- Passaram sete verificações SQL transacionais com reversão ao final de cada roteiro. Elas cobriram comandos, escopo dos contribuintes, identificação, documentos, competência, comprovante digital e impressão. Após os testes de navegador, os 12 controles de `supabase/verification/finance_preflight.sql` retornaram zero ocorrências, incluindo divergências de saldo, efeitos no caixa ausentes ou inesperados, estornos inválidos e comprovantes inconsistentes.
- O Playwright exercitou alterações de altura do layout e da área visível separadamente. A busca permaneceu acessível em alturas úteis simuladas de 310, 340 e 390 px. Foi testada também a rolagem entre cinco resultados com 330 px de altura.
- Em verificações adicionais de toque no Chromium e WebKit, a busca mostrou duas opções em 345 px de altura útil. O fluxo passou por seleção, conferência, gravação, compartilhamento simulado, fechamento da confirmação e início de nova entrada. Houve zero chamadas de ação entre a escolha do membro e a conferência, uma para salvar e uma para preparar o link.

### Tamanho dos arquivos das rotas

`npm run analyze:routes` e a medição direcionada das rotas financeiras passaram. Comparação local em KiB com gzip, usando o mesmo ambiente e a mesma ferramenta.

| Rota | Base | Fase 12 | Variação |
| --- | ---: | ---: | ---: |
| Lançamentos | 266,3 | 267,8 | +1,5 |
| Importações | 172,6 | 172,9 | +0,3 |
| Comprovantes | 169,1 | 169,5 | +0,4 |

O número de arquivos por rota permaneceu em 14, 11 e 11, respectivamente. A medição de tamanho não estima o tempo de resposta em aparelhos reais.

### Ocorrências na validação

A primeira rodada de 100 cenários passou. Ao ampliar os casos de compartilhamento, três larguras revelaram uma nova requisição na reabertura do painel. O link passou a ser reutilizado enquanto válido.

Uma repetição sobre a mesma base encontrou cinco testes de importação que pressupunham uma conta única e um teste de identificação que não encontrou a linha de uma data anterior. A rodada foi interrompida com 27 aprovações, seis falhas, um cenário interrompido e 68 sem execução. O teste de cadastro de contas havia criado uma segunda conta na rodada anterior. A rodada final partiu de uma nova base sintética e manteve os critérios dos 102 testes. Os resultados das rodadas não foram somados.

## Homologação pendente

A Fase 12.9 ficou para depois. Não houve publicação, push, acesso ao banco compartilhado ou envio real de comprovante. A altura do teclado foi simulada e a chamada de impressão foi interceptada. A avaliação dos layouts térmicos de 58 e 80 mm ocorreu no navegador. A Fase 6 e o ensaio prolongado da Fase 7 permanecem pausados.

### Roteiro para homologação após a publicação

- [ ] No Chrome do aparelho dos prints, tocar na busca vazia, digitar um nome comum, rolar as opções e fechar o teclado. Conferir que a lista de lançamentos permanece coberta e que o foco continua no campo durante a digitação.
- [ ] Escolher uma pessoa, remover a seleção pela lixeira e escolher outra. Conferir nome, matrícula e congregação antes de avançar.
- [ ] Salvar uma entrada e uma saída fictícias. Verificar o retorno à primeira etapa, o fechamento pelo X e a ausência do cartão ao voltar à listagem.
- [ ] Abrir o compartilhamento nativo e cancelar antes do envio. Conferir a impressão em papel quando houver equipamento disponível e reimprimir pelo cartão ou pelos detalhes.
