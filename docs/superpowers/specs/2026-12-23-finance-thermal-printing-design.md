# Impressão térmica de lançamentos em 58 mm

**Eklesias · Financeiro · 23/12/2026 · Proposta para revisão**

Desktop e Android compõem uma única fase, com um aceite conjunto. A implementação ainda depende de autorização. Ver o [plano de implementação](../plans/2026-12-23-finance-thermal-printing.md).

## 1. Resultado esperado no atendimento

Quem acaba de registrar uma entrada ou saída deve conseguir imprimir e seguir atendendo na mesma tela. Quem consulta um lançamento antigo deve conseguir reimprimir a versão escolhida sem selecionar o papel outra vez. A impressora já está configurada para bobina de **58 mm**, com **48 mm de área útil** no modelo atual.

| Ação | Desktop | Android no Chrome e no Financeiro instalado |
| --- | --- | --- |
| **Salvar e imprimir** | Confirmar o lançamento → abrir o diálogo de impressão do navegador. | Confirmar o lançamento → apresentar os aplicativos compatíveis → escolher RawBT → confirmar no RawBT. |
| **Imprimir** na confirmação ou **Imprimir comprovante** nos detalhes da listagem | Abrir o mesmo diálogo para o comprovante selecionado. | Oferecer o mesmo caminho pelo RawBT para o comprovante selecionado. |
| **Cancelar** ou voltar | Permanecer no atendimento ou nos detalhes, com nova tentativa disponível. | Retomar o Eklesias com o lançamento confirmado e a possibilidade de imprimir outra vez. |

O caminho normal dispensa nova aba, prévia do Eklesias, seleção de 58/80 mm e download manual. A preparação aparece no próprio botão ou na confirmação. Preservar os filtros, a posição da lista, o mês e a congregação. No novo lançamento, manter o reinício do formulário e o foco para o próximo atendimento. A confirmação da impressora continua sob controle do navegador ou do RawBT.

## 2. O que muda em relação ao fluxo atual

Hoje, **Salvar e imprimir** reserva uma aba vazia e, após gravar, navega para o comprovante com `imprimir=1`. Os detalhes abrem a mesma página sem essa opção. Por isso a reimpressão para no seletor de largura. Ambos os caminhos acabam em `window.print()`. A preferência de papel fica em `eclesias:finance:paper-mm` no dispositivo.

- Unificar os pontos de impressão dos lançamentos, inclusive **Imprimir novamente**, o atalho **Ctrl/⌘ + Shift + Enter** e o botão de impressão da consulta explícita. Em desktop e Android, ignorar a preferência antiga, mesmo quando for 80 mm. Não apagar preferências de outros fluxos.
- Manter **Ver comprovante**, **Consultar comprovante** e **Abrir comprovante** da importação como consultas voluntárias. Abrir, atualizar ou voltar à consulta não deve solicitar impressão nas plataformas atendidas, inclusive por um endereço antigo com `imprimir=1`. A impressão passa a depender da ação do operador.
- Preservar **Salvar**, **Salvar e continuar**, **Salvar e fechar**, correções, cancelamentos e importações. O ajuste não introduz impressão automática nessas ações. Manter o comprovante digital, o envio por link e o PDF do destinatário separados da impressão térmica.
- Preservar o fluxo atual do iPhone e iPad. Extrato de contribuinte, comprovantes de Eventos, demonstrativos e outros relatórios mantêm suas regras de papel. Ficam fora desta entrega o desenvolvimento de um aplicativo nativo, a configuração de drivers, o pareamento Bluetooth e a impressão silenciosa.

## 3. Decisões propostas para cada plataforma

### Desktop

Preparar somente o comprovante em um quadro temporário invisível da própria aplicação. Esperar o documento, as fontes e o logo disponível antes de chamar a impressão desse quadro. Assim, a lista, o formulário, os botões e a navegação ficam fora do papel. Remover o quadro ao encerrar a operação e devolver o foco ao controle apropriado. A [documentação de impressão da MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing#print_an_external_page_without_opening_it) descreve esse padrão.

Usar o tamanho de papel do driver, com escala de referência de 100%. Manter a largura máxima da bobina em 58 mm e centralizar os 48 mm úteis dentro dela. Se o driver já entregar 48 mm, usar toda essa área. Se reportar uma folha maior, posicionar a faixa de 58 mm à esquerda. O sistema não troca a impressora padrão nem confirma o diálogo pelo operador.

### Android e RawBT

As imagens de referência mostram **Abrir com → Imprimir → seleção da impressora no RawBT → Imprimir** a partir de um PDF no WhatsApp. O resultado a validar é chegar à confirmação do RawBT com o recibo correto e a impressora configurada, sem passar pela impressão do navegador. O Android decide a aparência do seletor e quais aplicativos aparecem.

| Caminho avaliado | Decisão proposta |
| --- | --- |
| Entregar o PDF ao seletor nativo de compartilhamento | Primeira opção para a versão web instalada e para o Chrome. Permite escolher um aplicativo compatível com o arquivo. É preciso comprovar no aparelho que o RawBT aparece e abre sua confirmação. |
| Abrir um PDF pelo navegador | Pode abrir o leitor do Chrome e exigir outro comando **Abrir com**. Acrescenta uma etapa ao atendimento. |
| Chamar o RawBT diretamente | Pode reduzir toques, mas elimina a escolha pedida e exige validar um contrato específico do aplicativo. Fica como alternativa de projeto caso o teste falhe, sujeita a nova decisão antes de mudar o fluxo. |

O Android distingue [abrir um arquivo e compartilhar um arquivo](https://developer.android.com/guide/components/intents-filters?hl=pt-br). O [Chrome pode exibir o PDF no próprio navegador](https://support.google.com/chrome/answer/16215622?hl=pt-BR). A [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) permite oferecer arquivos PDF em navegadores compatíveis. A [descrição do RawBT](https://play.google.com/store/apps/details?hl=pt_BR&id=ru.a402d.rawbtprinter) indica integração com outros aplicativos. Nenhuma dessas referências confirma a combinação específica do aparelho com o PDF do Eklesias.

**Critério proposto para equivalência ao exemplo.** Aceitar um seletor nativo com título diferente de “Abrir com” se ele permitir escolher o RawBT e chegar à confirmação mostrada. A opção “Uma vez / Sempre” depende do Android. O navegador não garante essa opção, a instalação do RawBT, o destino escolhido ou a impressão física. Se for indispensável reproduzir exatamente o seletor do WhatsApp, validar esse requisito separadamente antes de aprovar a solução web.

1. Identificar Android pelo dispositivo, inclusive em telas largas. A largura de tela, o modo instalado e a simples presença do compartilhamento não identificam a plataforma.
2. Preparar um arquivo privado chamado `comprovante.pdf` com tipo `application/pdf`. Exibir junto à ação a orientação “Escolha o RawBT para imprimir”. O operador escolhe o destino. Outros aplicativos também podem receber o arquivo se selecionados.
3. Em contexto seguro, verificar a capacidade de compartilhar o arquivo real e tentar abrir o seletor enquanto o toque original ainda estiver válido. Se a gravação ou preparação demorar, mostrar **Escolher aplicativo** na mesma confirmação ou nos detalhes. Esse toque continua a solicitação já preparada. A [ativação do usuário é temporária](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/User_activation).
4. Disponibilizar **Imprimir pelo navegador** como alternativa explícita no Android. Se o recurso estiver indisponível, se o RawBT não aparecer ou se houver erro, deixar o operador escolher essa saída. Fechar o seletor nunca deve abrir outro diálogo automaticamente.

## 4. Conteúdo do comprovante

Os dois formatos usam a mesma versão autorizada do comprovante e a mesma ordem de leitura. O PDF térmico terá página de 58 mm, margens laterais de 5 mm e altura calculada pelo conteúdo. A versão HTML seguirá as mesmas proporções, respeitando o driver. O PDF digital existente tem outra diagramação e permanece independente.

| Bloco | Critério |
| --- | --- |
| Identificação | Logo opcional em tons de cinza, nome de exibição da igreja, congregação do comprovante e título de contribuição ou de saída. Um logo ausente ou inválido não impede a impressão. |
| Situação | Nas versões históricas já consultáveis e imprimíveis, destacar **CANCELADO** ou **SUBSTITUÍDO** quando aplicável. Nunca trocar silenciosamente a versão selecionada. |
| Operação | Nome da pessoa ou identificação coletiva conforme o modelo atual, data da movimentação e hora original de registro da versão em `America/Sao_Paulo`. Preservar forma de pagamento. |
| Itens | Todas as categorias e valores, departamentos e classificações existentes, inclusive nos atendimentos agrupados. Valores em reais, total em destaque e sem sobrepor textos. |
| Rodapé | Preservar as mensagens de entrada ou saída, endereço da congregação, CNPJ quando disponível e assinatura atual. |

Quebrar nomes e categorias longas, inclusive palavras sem espaços. Deslocar o valor para outra linha se necessário. Medir a altura antes de gerar o PDF para evitar recortes ou sobra equivalente a uma folha A4. Se um documento ultrapassar os limites suportados, explicar a limitação e oferecer a alternativa do navegador. Nunca entregar um recibo parcial.

## 5. Integridade financeira e privacidade

- **Uma gravação.** Aguardar a resposta confirmada do servidor com o identificador do comprovante. Em resposta ambígua, recuperar a mesma operação com a chave já existente. Não imprimir rascunhos. Se não houver comprovante, manter a confirmação e orientar a consulta dos detalhes.
- **Uma solicitação por tentativa.** Bloquear cliques simultâneos. Após gerar o documento, registrar a solicitação antes de liberar o conteúdo. A continuação por **Escolher aplicativo** usa o mesmo arquivo e o mesmo registro. Reimpressão deliberada ou escolha posterior de outro canal gera nova solicitação. O contador representa pedidos, inclusive os cancelados após a entrega do arquivo. Não inferir saída de papel ou informar “Impresso com sucesso”.
- **Sem efeitos financeiros.** Falha, cancelamento ou repetição da impressão não executa novamente o comando financeiro, altera saldo, cria versão ou emite outro comprovante. Se a resposta da impressão se perder depois da auditoria, não repetir o pedido em segundo plano. A nova tentativa é explícita.
- **Autorização.** Em cada preparação, validar sessão, `finance.view`, capacidade da unidade, perfil com direito de imprimir, igreja ativa, congregação solicitada, comprovante e exclusão lógica. `VIEWER` mantém somente a consulta permitida. Preservar RLS, cliente autenticado e a função existente `record_finance_print_request`. Sem nova permissão, migração ou alteração do histórico.
- **Dados mínimos.** Não incluir CPF, dados bancários, notas internas, identificadores técnicos, telefone ou tokens. Nenhum link público, envio automático, armazenamento persistente, cache da PWA ou registro do conteúdo em logs. Após a escolha, o tratamento da cópia pelo aplicativo de destino está fora do controle do Eklesias.
- **Validade local proposta.** Se faltar o segundo toque, manter o PDF já entregue somente em memória por até 30 segundos a partir do recebimento completo. **Escolher aplicativo** consome essa cópia uma vez, sem nova consulta que possa perder o toque. Descartar ao vencer, dispensar a confirmação, iniciar outro atendimento, detectar mudança de acesso, unidade ou sessão, ocultar a tela antes do envio ou concluir a entrega. Ignorar respostas atrasadas. Após descarte, exigir nova preparação autorizada.
- **Limite dessa decisão.** O arquivo reflete a situação e a autorização verificadas na preparação. Uma alteração remota posterior que ainda não chegou ao dispositivo não revoga retroativamente os bytes recebidos. Qualquer nova preparação deve rever a permissão e a situação atual, inclusive ao mudar para o navegador.

## 6. Recuperação no próprio atendimento

| Ocorrência | Resposta esperada |
| --- | --- |
| Lançamento confirmado, sem comprovante | “Comprovante indisponível. Consulte os detalhes do lançamento.” Ocultar as ações indisponíveis. |
| Falha ao preparar, abrir ou entregar o documento | “Não foi possível abrir a impressão. O lançamento continua confirmado.” Manter **Tentar novamente** para o mesmo recibo. Nos detalhes históricos, omitir a afirmação sobre confirmação. |
| Toque expirado no Android | “Comprovante pronto. Escolha o RawBT para imprimir.” Mostrar **Escolher aplicativo**. |
| Usuário volta do seletor ou fecha o diálogo | Retornar à tela de origem, sem alerta de falha financeira, com possibilidade de nova tentativa. |
| Sessão expirada, acesso revogado ou documento fora do escopo detectado durante a preparação | Não entregar o documento. Descartar cópias pendentes. Pedir novo acesso ou orientar a atualização, sem revelar a existência de dados de outra igreja. |

Expor o progresso com estado acessível, manter as ações utilizáveis por teclado e toque, restaurar o foco ao retornar e impedir que um atendimento anterior apareça sobre o seguinte.

## 7. Aceite da fase única

| ID | Evidência esperada |
| --- | --- |
| A1 | Em entrada e saída no desktop, botão e atalho gravam uma vez e abrem um diálogo sem aba, prévia ou seletor de papel. **Salvar** sozinho não imprime. |
| A2 | Confirmação, listagem pelos detalhes e consulta explícita imprimem o comprovante correto em 58 mm mesmo com preferência anterior de 80 mm. Cancelar preserva o contexto. |
| A3 | Em Android físico, no Chrome e na PWA, imprimir e reimprimir oferecem o arquivo ao seletor, permitem escolher o RawBT e chegam à confirmação da impressora. Uma resposta lenta admite o segundo toque dentro da tela original. |
| A4 | Impressão física nos dois ambientes confirma margens, acentos, logo, textos longos, itens, total, horário original, rodapé e marcações históricas. Conferir também um recibo agrupado. |
| A5 | Duplo toque, perda de resposta, retorno, falha do aplicativo e nova tentativa preservam uma movimentação, o saldo e a versão. Conferir separadamente o número de solicitações. |
| A6 | Sem compartilhamento compatível ou após desistência, o operador consegue escolher a impressão convencional. Nenhum cancelamento abre outra saída ou gera link digital automaticamente. |
| A7 | Permissões, isolamento entre igrejas e unidades, privacidade, consulta, comprovante digital, iOS e demais impressos passam nos testes de regressão. |
| A8 | No equipamento real, comparar o fluxo atual e o proposto em dez pedidos consecutivos por fluxo, incluindo uma retomada após inatividade. Anotar desconexões, tentativas adicionais e cópias indevidas. Verificar cada pedido e investigar falhas antes do aceite. |

Os dez pedidos são uma amostra proposta para observar a instabilidade relatada. O sistema não controla o rádio Bluetooth. Simular o seletor ou concluir o envio do arquivo não comprova a confirmação no RawBT nem a estabilidade. Se o RawBT não receber o PDF ou o equipamento estiver indisponível, registrar **aceite Android pendente**. O funcionamento da alternativa convencional, sozinho, não encerra a fase.
