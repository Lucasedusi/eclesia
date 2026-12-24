# Impressão de comprovantes e retorno a Lançamentos

**Especificação para revisão · 24/12/2026 · Uma fase, uma entrega**

A pessoa abre um lançamento, imprime ou compartilha o comprovante e volta ao mesmo ponto da tela. O sistema mostra que recebeu o clique, preserva o que a pessoa estava lendo e consulta o servidor quando existe um motivo para conferir os dados.

A referência é a versão `9e56942` de `staging`. Este documento complementa a [impressão térmica de 58 mm](2026-12-23-finance-thermal-printing-design.md) e a [retomada do financeiro](../../finance/2026-12-13-fase-4-local.md). O [plano de implementação](../plans/2026-12-24-finance-print-and-resume.md) reúne as mudanças em uma entrega. A implementação e a publicação aguardam autorização.

## 1. Experiência de impressão

### I1 · Desktop

Ao acionar **Imprimir comprovante**, o ícone de impressora dá lugar imediatamente a um único indicador giratório no próprio botão. O texto, a largura, a posição e o foco permanecem estáveis. Desaparecem as linhas de progresso “Preparando comprovante…” e “Abrindo impressão…”. O botão volta ao estado disponível ao concluir a entrega ao navegador, cancelar, expirar ou falhar, conforme o resultado. A aplicação não confirma que o papel saiu.

- Durante a preparação e o envio, informar a ocupação a tecnologias assistivas e impedir outro disparo por clique, toque, Enter ou Espaço. Só o comprovante acionado exibe o indicador. Em uma lista com várias versões, uma segunda impressão aguarda uma nova ação intencional após a primeira.
- Aplicar o mesmo comportamento ao controle compartilhado nos detalhes, na consulta e na confirmação após salvar. Preservar os rótulos locais “Imprimir” e “Imprimir novamente”. **Salvar e imprimir** continua gravando uma única vez. Uma falha posterior oferece nova tentativa só de impressão e mantém a confirmação do lançamento.
- Manter a impressão direta em 58 mm, a área útil de 48 mm, o quadro temporário e a janela nativa do navegador. Sem nova página visível, seletor de largura ou alteração de driver. Mensagens de falha continuam visíveis junto à ação e acessíveis como alerta.

### I2 · Cartões no mobile

Nos **Detalhes do lançamento**, cada comprovante tem seu próprio grupo de ações. Até **760 px** inclusive, mostrar dois cartões de mesma largura e altura, com borda, fundo e foco visível conforme o tema. O primeiro traz o ícone de impressora acima de **Imprimir comprovante**. O segundo traz o ícone de arquivo acima de **Comprovante digital**. Toda a área é acionável por toque ou teclado.

| Situação | Apresentação e comportamento |
| --- | --- |
| Duas ações permitidas | Lado a lado, impressão à esquerda, digital à direita, texto centralizado com quebra natural. Garantir área acionável de pelo menos 44 × 44 px e leitura sem corte a partir de 320 px. |
| Uma ação permitida | Ocupar a linha inteira. Manter “Consultar comprovante” para quem só pode consultar. Sem espaço reservado para ações proibidas. |
| Vários comprovantes | Um grupo por versão, na ordem atual. Preservar “Substituído” e “Cancelado” e a elegibilidade de cada ação. Alertas ocupam a linha seguinte inteira. |
| Ação em andamento | Substituir só o ícone da ação ativa pelo indicador. Impedir disputa entre a geração do link e a impressão. Manter o nome acessível do controle e evitar mudança de altura. |
| A partir de 761 px | Manter a apresentação horizontal atual dos controles de desktop. O tamanho da tela orienta o desenho. A plataforma continua determinando como imprimir. |

O cartão digital mantém o diálogo e o fluxo de link existentes. Os cartões se aplicam ao par de ações nos detalhes. Na confirmação após salvar, “Compartilhar” conserva sua finalidade e seu layout. A consulta avulsa conserva suas ações próprias. Preservar o caminho de impressão legado do iOS e a consulta do observador.

### I3 · Android, navegador e PWA

- Em todos os pontos que usam o controle térmico, remover a orientação para escolher o RawBT, inclusive a variante após preparar o PDF, e o botão **Imprimir pelo navegador**. Esta decisão substitui a alternativa manual do requisito A6 anterior. Nenhum erro ou cancelamento dispara impressão HTML no Android.
- Manter um PDF de 58 mm por solicitação e o seletor nativo de compartilhamento de arquivo. O Android define quais aplicativos aparecem. Não forçar um aplicativo nem afirmar que o RawBT imprimiu.
- Se o sistema exigir novo gesto, o **mesmo botão** passa a **Escolher aplicativo**, sem indicador giratório ou texto adicional. Esse toque entrega o PDF já preparado, sem novo pedido ou registro de impressão. Aguardar no máximo **30 s após preparar o arquivo**. Descartá-lo ao expirar, ocultar antes da entrega, sair, trocar de contexto ou perder elegibilidade. Após o descarte, somente nova intenção pode preparar outro PDF.
- Cancelar o seletor devolve o botão ao repouso. Uma falha transitória permite **Tentar novamente**. Para compartilhamento incompatível, informar “Este dispositivo não permite compartilhar o PDF. Tente imprimir em outro dispositivo.” Para PDF longo, informar “Este comprovante é longo demais para o PDF. Imprima pelo desktop.” Não sugerir um botão removido. Manter consulta e opção digital quando autorizadas. Acesso negado ou comprovante alterado exige nova verificação antes de repetir.

## 2. Quatro otimizações em Lançamentos

O controle atual agrupa eventos próximos por 120 ms. Ao atualizar a rota, também avisa o detalhe imediatamente. A tabela volta a executar a abertura inicial, limpa os dados e exibe o carregamento enquanto a lista ainda está sendo consultada. Isso explica o desaparecimento momentâneo das informações e permite duas leituras completas mesmo sem mudança.

### Alternativas consideradas

| Abordagem | Benefício | Limite |
| --- | --- | --- |
| Manter o detalhe fixo até fechar | Elimina as leituras durante a consulta. | Uma correção ou um cancelamento pode ficar invisível até a reabertura. |
| Buscar tudo em segundo plano a cada retorno | Evita o desaparecimento do conteúdo. | Continua repetindo as consultas mesmo em trocas rápidas de aplicativo. |
| **Proposta para esta entrega — conferir por evento e por versão** | Mantém a lista atualizável, conserva o detalhe e dispensa trabalho repetido. | Uma mudança sem aviso pode demorar a aparecer. A conferência do registro aberto ainda tem custo quando a retomada é elegível. |

O intervalo e as exceções abaixo equilibram a continuidade da impressão com a necessidade de perceber correções de outras pessoas. A implementação pode escolher como organizar o estado local e os estilos dentro dos componentes existentes, respeitando os resultados observáveis e os limites de consulta.

### O1 · Atualizar o detalhe sem apagar a tela

Na primeira abertura ou ao escolher outro lançamento, continuar mostrando o carregamento inicial. Nas conferências seguintes, manter o detalhe montado, com a posição de rolagem, foco, filtros, página, histórico e estado do diálogo. Evitar bloqueio visual da lista e avisos de atualização rotineira.

Aplicar uma resposta válida de uma vez, somente ao lançamento, contexto e abertura que a solicitaram. Preservar a posição quando o conteúdo permitir. Se uma ação desaparecer, mover o foco para um elemento válido do diálogo. Fechar o detalhe, mudar de unidade ou abrir outro registro invalida respostas antigas, inclusive de arquivos e links. Um retorno tardio nunca abre uma janela fechada.

### O2 · Consultar o detalhe apenas na medida necessária

Na retomada elegível, obter primeiro a listagem atualizada. Decidir com o resultado **recebido e aplicado**, sem presumir que iniciar a atualização de rota entregou dados novos.

| Situação após a lista | Decisão |
| --- | --- |
| Nenhum detalhe aberto | Nenhuma consulta adicional do cliente para detalhes. |
| A rota com `?detalhe=` já trouxe o mesmo registro atualizado | Reutilizar a resposta autorizada do servidor uma vez. Não fazer uma segunda busca, nem reabrir um detalhe dispensado pelo usuário. |
| Mesmo ID, revisão e situação, com referência de comparação válida | Conferir apenas o registro aberto e suas dependências por uma verificação compacta autorizada. Se corresponderem, manter o detalhe e dispensar a leitura completa. |
| Revisão ou situação diferente, ausência de referência ou registro fora dos resultados | Buscar o detalhe autorizado uma vez, silenciosamente. Um lançamento pode ter mudado de mês ou saído do filtro e continuar acessível. |
| A verificação detectou mudança ou cobertura incompleta | Na mesma chamada ao servidor, entregar o detalhe completo após validar o acesso. Nunca declarar igualdade em caso de dúvida. |

A revisão da linha sozinha não cobre anexos, comprovantes de um atendimento nem os nomes exibidos no histórico. A comparação deve abranger os dados visíveis do lançamento, versão do atendimento, conjunto e situação dos comprovantes, anexos ativos, histórico e autores. Uma substituição com a mesma quantidade de anexos precisa ser detectada. A contagem de impressões, isoladamente, não altera o conteúdo dos detalhes.

**Decisão técnica proposta.** Gerar uma referência opaca a partir da leitura já autorizada, sem nova consulta na abertura. Conferi-la em memória no servidor usando as relações existentes, somente para o item selecionado. Reaproveitar a imutabilidade das revisões e a resolução restrita de autores. Validar completude das coleções e usar a leitura paginada atual se houver limite ou inconsistência. Não ampliar a consulta de cada linha da lista. A referência não concede acesso, não é persistida e não substitui a validação no servidor.

### O3 · Intervalo mínimo de 30 segundos

Aplicar o intervalo **somente à retomada passiva por foco ou visibilidade da rota de Lançamentos**, com ou sem detalhe aberto. A janela começa com a última leitura válida da lista aplicada ao contexto atual. Abrir o detalhe, imprimir, alternar aplicativos ou ignorar um evento não reinicia o relógio da lista.

| Evento | Regra |
| --- | --- |
| Foco ou visibilidade com menos de 30.000 ms | Com dados válidos e sem pendência, reutilizar a tela. Zero consultas de retomada da lista e do detalhe. |
| Foco ou visibilidade a partir de 30.000 ms | Na primeira volta elegível, atualizar a lista uma vez e aplicar O2. Manter o agrupamento de 120 ms para eventos próximos. |
| Passagem do tempo sem retorno | Nenhuma consulta agendada. O limite não é uma garantia de atualização a cada 30 s. |
| Gravação confirmada, aviso entre abas ou atualização explícita | Ignorar a janela. Usar a resposta atualizada da própria gravação quando suficiente. Um aviso entre abas continua genérico e força conferência mesmo aos 3 s. |
| Retorno da conexão, restauração da página pelo navegador ou navegação real no histórico | Conferir mesmo dentro da janela. O botão Voltar consumido pelo próprio diálogo continua sem provocar recarga indevida. |
| Troca de usuário, igreja, permissões, unidade, período, busca, filtros, página ou rota | Não herdar a validade do contexto anterior. Preservar a navegação normal e o carregamento autorizado do novo contexto. |
| Falha anterior, relógio inválido ou referência ausente | Não presumir dados atuais. Permitir nova tentativa sem aguardar 30 s. |

Aba oculta, falta de conexão, edição protegida, gravação ou transição em andamento adiam a leitura. Reter o motivo mais importante até que seja seguro prosseguir. Eventos passivos juntos geram no máximo uma rodada. Uma alteração confirmada durante a leitura precisa de uma conferência posterior se ainda não foi coberta. Não fazer várias consultas concorrentes para o mesmo contexto.

**Exemplo.** Com a lista carregada às 10h00min00s, voltar aos 3, 10 e 20 s conserva a tela. Voltar aos 30 s permite uma atualização. Se outra aba comunicar uma gravação aos 12 s, a atualização ocorre assim que possível e seu sucesso passa a ser a nova referência. Uma mudança em outro aparelho sem aviso pode ficar invisível até a próxima retomada elegível, navegação ou atualização manual.

### O4 · Voltar do RawBT, WhatsApp, PDF ou janela de impressão

Usar os eventos normais do navegador e a regra de O3. Não tentar identificar o aplicativo aberto. Em uma volta rápida, manter o mesmo lançamento, diálogo, rolagem e dados digitados. Em uma volta longa, conferir em segundo plano quando os controles de edição permitirem. Manter o diálogo digital e o telefone em edição enquanto o acesso e a versão forem válidos. Uma conferência adiada por esse diálogo ocorre após sua liberação.

Nunca repetir impressão, gravação, geração de link, envio, abertura de PDF ou seletor ao receber foco. Se a versão ou permissão mudar, descartar qualquer arquivo pendente e retirar ações e links que perderam validade. O prazo do PDF e o intervalo de retomada são independentes. A preservação da tela vale enquanto o navegador mantiver a sessão e a página em memória. Se o sistema encerrar a página, a nova abertura exige uma leitura autorizada.

## 3. Integridade e limites da entrega

- **Falha temporária.** Se o detalhe continuar autorizado e uma conferência falhar, conservar a última leitura com “Não foi possível atualizar este lançamento.” e **Tentar novamente**. Sinalizar que os dados estão pendentes, impedir ações sobre dados incertos e liberar a nova tentativa imediatamente. A falha não renova a validade. Uma falha da rota continua respeitando os limites de erro e de sessão existentes.
- **Negativa de acesso, sessão encerrada ou registro indisponível por exclusão.** Remover o conteúdo protegido e quaisquer artefatos pendentes quando o servidor indicar a restrição. Seguir o fluxo de autenticação ou a mensagem segura aplicável. O intervalo nunca adia os controles de sessão existentes. Toda consulta, mutação, impressão e geração de link repete a autorização correspondente no servidor.
- **Isolamento.** Preservar a seleção da igreja pelo servidor, escopo de congregação, permissões, RLS, exclusão lógica, auditoria e idempotência. Nenhum dado financeiro, nome, telefone, PDF, link ou identificador entra no sinal entre abas, armazenamento persistente ou telemetria da otimização.
- **Fora do escopo.** A quinta sugestão, reutilização de cadastros auxiliares, fica de fora. Manter as regras atuais de Contas a pagar, ficha financeira do membro e demais rotas. Sem consultas periódicas, Realtime, cache compartilhado, novas dependências, migrações ou mudança dos modelos de comprovante.

## 4. Aceite da entrega única

| Caso | Evidência esperada |
| --- | --- |
| A1 · Desktop | Com resposta lenta, um indicador dentro do botão, foco estável e um pedido por intenção. Sem mensagem de progresso abaixo, inclusive ao reimprimir. Erro e cancelamento permitem recuperação sem novo lançamento. |
| A2 · Mobile | Verificar 320, 360, 390, 430, 760 e 761 px, texto ampliado, teclado, itens históricos e perfil de consulta. Dois cartões quando permitidos, um quando aplicável, sem cortes ou ação indevida. |
| A3 · Android | PDF único pelo seletor, segundo toque quando exigido, cancelamento, expiração, incompatibilidade, arquivo longo e acesso revogado. Em nenhum estado aparecem orientação sobre RawBT ou botão do navegador. |
| A4 · Voltas curtas | Dez retornos distribuídos nos primeiros 25 s sem mudanças geram zero leituras de retomada da lista e do detalhe, zero repetição de ações e nenhuma perda de foco ou rolagem. |
| A5 · Volta elegível | Aos 30 s, foco e visibilidade juntos geram uma leitura da rota. Com detalhe comum inalterado, no máximo uma verificação compacta e zero leituras completas adicionais. Com detalhe já fornecido pela rota, zero consultas adicionais do cliente. |
| A6 · Mudanças | Detectar correção, cancelamento, troca de mês, anexo removido ou substituído, comprovante de atendimento alterado e mudança de autor exibido. Atualizar sem apagar a tela. Preservar o acesso correto quando o item sai do filtro. |
| A7 · Concorrência e proteção | Aviso aos 3 s, edição aberta, reconexão, falha de rede, restauração, fechamento, troca de contexto e acesso revogado. Uma pendência efetiva por vez, sem resposta obsoleta nem conteúdo indevido. |
| A8 · Fluxo físico e consumo | Validar desktop com impressora de 58 mm e Android com RawBT em navegador e PWA. Comparar antes e depois no mesmo cenário com dados fictícios. Separar evidência simulada do teste com papel. |

Contar requisições de rota, ações de detalhe, leituras da API do Supabase, bytes e duração separadamente. Manter os pedidos legítimos de impressão e verificação de sessão fora da contagem de retomadas. A meta é reduzir trabalho redundante sem piorar a correção dos dados. Uma redução de chamadas não permite afirmar uma economia específica na Vercel ou no Supabase sem medir o uso real.
