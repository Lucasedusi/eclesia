# Entradas e saídas · Usabilidade no computador e no celular

14 de dezembro de 2026 · Eclésia · Avaliação local sobre a versão `3b6d34a`

**Prioridade** — Ajudar a tesouraria a escolher a pessoa certa e a conferir essa escolha antes de confirmar o valor. Em seguida, resolver o foco entre lançamentos e tornar explícito o que ocorreu com a impressão.

## Ajuste local já realizado

Nos modais de nova entrada e nova saída manual, a busca oferece Nome, CPF e Matrícula. Foram retirados o botão de câmera, a opção de QR da credencial, Observações e Referência do pagamento. O campo de pesquisa passou de 341 para 391 px no computador e de 308 para 358 px no celular emulado. Isso oferece 50 px adicionais para nomes compostos em cada largura testada.

Permanecem Descrição, Número do documento, Anexos e Mês de referência. A descrição da contribuição coletiva continua no bloco de identificação, sem duplicação. As correções e a importação bancária reutilizam o formulário e mantêm os controles anteriores. Os valores históricos permanecem consultáveis. A mudança não altera a emissão de credenciais, as permissões, o formato dos comandos, o banco ou a política de confirmação.

Os resultados a seguir descrevem o comportamento observado. As mudanças propostas para busca, foco e impressão aguardam decisão.

## 1. Encontrar a pessoa certa

**Experimento.** No laboratório da igreja fictícia de referência, 3.500 cadastros distribuídos em 38 unidades, incluindo a sede. Oitenta nomes continham Maria. Usamos Chromium com janela de 1.440 × 900 e WebKit com emulação de iPhone 13. A pessoa procurada era Maria de Souza Silva.

| Texto digitado | Resultado observado nos dois navegadores |
|---|---|
| Maria | 20 resultados em uma lista de 1.312 px. A pessoa procurada não apareceu. |
| Maria Silva | Nenhum resultado, pois os dois trechos estão separados por outras palavras. |
| Maria de Souza Silva | Um resultado. Após a escolha, a identificação selecionada exibia só o nome. |

A [consulta](../../supabase/migrations/20261012162621_finance_usability_search_and_rules.sql) pesquisa o trecho contínuo sem diferenciar maiúsculas ou acentos e limita a 20 por nome e identificador. O [seletor](../../src/modules/finance/components/finance-contributor-picker.tsx) exige ação de busca por botão ou Enter, mostra a congregação e a matrícula na lista e conserva apenas o nome visível depois da escolha. A matrícula e o CPF usam correspondência exata. A [validação](../../src/modules/finance/utils/finance-contributor.ts) exige três caracteres para nome ou matrícula.

**Proposta para o uso diário**

1. Manter o nome como busca inicial. A partir de três caracteres, pesquisar após cerca de 300 ms sem digitação. Enter e a lupa antecipam a busca. Invalidar respostas antigas ao editar o termo e indicar carregamento sem bloquear o formulário inteiro. A espera sugerida precisa ser testada com operadores.
2. Pesquisar palavras do nome em qualquer posição, com normalização de acentos e espaços. Priorizar correspondência exata e começo do nome. Usar a congregação do lançamento como critério de desempate, mantendo disponíveis as demais congregações autorizadas da mesma igreja. A congregação do membro nunca deve trocar a unidade do lançamento.
3. Mostrar cerca de cinco pessoas por vez, com próximas páginas, mais um filtro opcional por congregação do membro. Aplicar os termos, o filtro e a ordenação no servidor antes de limitar resultados. Para saber se há próxima página, buscar um registro extra e usar uma ordem estável com desempate por identificador. Não calcular um total completo a cada tecla se não for necessário.
4. Mostrar nome, congregação e matrícula na opção, na seleção e na conferência. Oferecer **Trocar pessoa**. Não selecionar automaticamente nem o primeiro nem o único resultado. Se os dados não distinguirem dois homônimos, orientar conferência por matrícula ou pela busca exata de CPF já autorizada, sem expor CPF na lista ou nos registros de uso.
5. Manter a autorização da [ação](../../src/modules/finance/actions/finance-contributor.actions.ts) e da função do banco, a restrição à igreja ativa, a identificação entre unidades com permissão específica e apenas os dados mínimos. Não carregar todos os membros no navegador. Se a consulta mudar, criar nova migração imutável e validar com sessões de perfis diferentes antes de publicar.

No computador, a lista pode abrir abaixo do campo, com setas para navegar, Enter para escolher uma opção explicitamente destacada, Esc para fechar a lista antes do modal e Tab para avançar. No celular, usar um painel de busca com o campo e o filtro acessíveis acima das opções, linhas inteiras tocáveis e sem rolagem horizontal. Preservar a pesquisa ao trocar de página e permitir limpar a seleção sem reiniciar o formulário.

## 2. Foco e continuidade

| Momento | Como se comportou | Recomendação |
|---|---|---|
| Abertura | O foco foi para Fechar modal nos dois navegadores. | No desktop, abrir a entrada na identificação e a saída no primeiro dado necessário. No celular, evitar teclado automático que esconda o contexto. |
| Escolha do membro | O campo saiu da tela. O foco ficou no corpo da página ou na seção do modal. | Depois da escolha, ir ao primeiro campo obrigatório ainda vazio. Se as escolhas anteriores já estiverem completas, ir ao valor. |
| Salvar e continuar na entrada | Foco na busca, com pessoa e valor limpos. | Manter. Preservar data, caixa, forma, categoria e departamento. Exibir a confirmação anterior sem cobrir o próximo campo. |
| Salvar e continuar na saída | Voltou a Sem identificação e focou o valor, inclusive após pagamento a uma empresa. | Se a saída anterior era identificada, reter somente o tipo de identificação e começar pelo novo favorecido. Se era anônima, manter o valor como destino quando os demais campos estiverem completos. Nunca repetir automaticamente a pessoa. |
| Salvar e fechar | No Chromium o foco voltou ao botão inicial. O WebKit emulado ficou no corpo da página. | Restabelecer o botão disparador quando houver, manter a posição da lista e anunciar a confirmação. Prever alternativa quando o modal tiver sido aberto por link. |

O [modal compartilhado](../../src/components/ui/modal.tsx) procura elementos na ordem do documento. O primeiro botão é Fechar. O [formulário](../../src/modules/finance/components/finance-entry-form.tsx) procura identificação ou valor após reiniciar, e os [padrões de continuidade](../../src/modules/finance/utils/finance-entry-session.ts) definem o tipo posterior. Restringir uma futura mudança ao fluxo financeiro para evitar regressões em outros modais. Preservar o comportamento de erro, o preenchimento e a trava contra envio repetido. Nunca avançar para outro lançamento antes da confirmação.

## 3. Salvar e imprimir

O fluxo atual reserva uma janela antes da gravação, encaminha o comprovante só depois da confirmação com identificador e reinicia o formulário. A [tela do recibo](../../src/modules/finance/components/finance-receipt.tsx) começa em 58 mm e registra o pedido de impressão antes de solicitar o diálogo do sistema. Ao simular o bloqueio de abertura, o lançamento foi confirmado e o link Comprovante apareceu nos dois navegadores. Não houve aviso específico de bloqueio. O operador pode interpretar a ausência do papel como falha ao salvar.

Na prova com nova aba permitida, cada entrada e saída de teste solicitou a impressão uma vez, em 58 mm. Depois de fechar a aba, o foco voltou à identificação na entrada e ao valor na saída em ambos os navegadores. O teste interceptou `window.print`. Ele verifica a solicitação do navegador e não comprova impressão física ou aceitação do trabalho pela impressora.

**Computador.** Manter Salvar, Salvar e continuar e Salvar e imprimir. Para o caixa que atende em sequência, facilitar Salvar e continuar sem transformar o Enter da pesquisa em gravação. Salvar e imprimir deve realizar uma gravação e oferecer **Imprimir novamente** sobre o mesmo comprovante caso a janela seja bloqueada ou a impressão seja cancelada. Uma preferência de largura de 58 ou 80 mm pode ficar no dispositivo, sem armazenar dados do recibo.

**Celular.** Deixar Salvar e Salvar e continuar facilmente alcançáveis. Após a confirmação, mostrar Ver comprovante, Imprimir e, quando autorizado, Compartilhar. Evitar depender de uma nova aba automática. Se o comprovante não estiver disponível, dizer que a gravação foi confirmada e orientar a consulta posterior. Se a gravação estiver incerta, verificar a mesma operação antes de permitir uma nova.

**Mensagem sugerida para bloqueio** — “Lançamento salvo. A janela de impressão não abriu.” A ação oferecida deve ser “Abrir comprovante”. Não informar que o papel foi impresso apenas porque o diálogo do navegador abriu.

## 4. Critérios para a próxima rodada

- Encontrar uma pessoa fora dos 20 primeiros resultados, incluindo nome com palavras intermediárias, homônimos em congregações distintas e matrícula ausente.
- Conferir que a seleção permanece inequívoca até a confirmação e que o filtro de membro não altera o caixa do lançamento.
- Testar o ciclo por teclado no desktop e por toque em larguras de 320 a 430 px. Confirmar o comportamento do teclado virtual em aparelho físico.
- Comparar tempo por lançamento correto, quantidade de interações, necessidade de rolagem e seleções erradas com a mesma sequência fictícia. A avaliação atual não mede produtividade humana.
- Conferir cancelamento de impressão, janela bloqueada, perda de conexão e reimpressão sem nova movimentação. A prova em papel requer impressora disponível.

## Validação da entrega local

- Node 24.21.0, Next 16.3.5, duas bases locais independentes, sem arquivos de ambiente reais e com endereços de loopback. Dados sintetizados para este exercício. Os testes não simularam um culto, digitação humana, rede celular ou abertura efetiva do teclado do iPhone.
- Três verificações novas falharam antes da alteração. Depois, 13 testes focados em quatro arquivos passaram. Lint com tolerância zero, verificação de tipos, 1.469 testes em 212 arquivos e build local de produção concluídos. Analisadas as rotas de lançamentos, revisão de importação e comprovante.
- Na primeira seleção de navegador, 38/41 passaram. Três testes dependiam de encontrar registros de outubro na primeira página depois de outras gravações no mesmo mês. Os fluxos de medição inseriram movimentos adicionais. A repetição integral em uma segunda base com os mesmos 3.500 cadastros, sem as gravações exploratórias anteriores, passou nos 41 casos dos dez arquivos selecionados, com um trabalhador e zero tentativas automáticas. O código e os testes versionados nas duas execuções eram idênticos.
- Conferência antes e depois das remoções com Chromium e WebKit, em quatro combinações de direção e dispositivo. Não houve transbordamento horizontal do modal nas larguras medidas. A medição de largura é do controle de busca na tela, sem estimar quantos caracteres adicionais cabem.
- Os 12 controles de conciliação ficaram zerados no encerramento das provas. Nenhuma migração, alteração remota ou publicação foi realizada.
