# Impressão de comprovantes e retomada de Lançamentos

**Validação local · 24/12/2026 · Fase única**

A [especificação](../superpowers/specs/2026-12-24-finance-print-and-resume-design.md) e o [plano](../superpowers/plans/2026-12-24-finance-print-and-resume.md) orientam esta entrega. A referência é `799e0a9`, com o mesmo código da aplicação de `9e56942`. Os resultados abaixo usam dados fictícios. A saída em papel e o encaminhamento real ao RawBT dependem da homologação com os dispositivos da equipe.

## Resultados

| Critério | Resultado local | Evidência |
| --- | --- | --- |
| A1 · Desktop | Aprovado em simulação | O botão mantém o nome, o foco e a largura enquanto mostra um único indicador. Dois acionamentos durante uma solicitação lenta geram um POST. A consulta permanece na mesma página e a área útil mede 48 mm. |
| A2 · Mobile | Aprovado | Conferência de geometria de 320 a 760 px, mudança em 761 px, texto ampliado, teclado e versões anteriores. Inspeção visual em 320, 390, 760 e 1.366 px. Uma ação permitida ocupa a linha e os cartões dividem a largura quando ambas estão disponíveis. |
| A3 · Android | Aprovado em simulação | O seletor recebe um arquivo PDF. Foram exercitados segundo toque, cancelamento, prazo do arquivo, arquivo longo, incompatibilidade e negativa de acesso. Sem instrução sobre o RawBT e sem alternativa de impressão HTML. |
| A4 · Voltas curtas | Aprovado | Dez retornos sem mudança em menos de 25 s não dispararam leitura da rota nem ação de detalhe. O teste do seletor cancelado manteve uma única solicitação. |
| A5 · Conferência seletiva | Aprovado | A leitura da lista antecede a decisão sobre o detalhe. No Supabase local, as referências das leituras compacta e completa coincidiram para um recibo individual e um atendimento agrupado. O detalhe vindo da URL dispensou a segunda consulta do cliente. |
| A6 · Mudanças | Aprovado | Playwright verificou correção retroativa com saída do filtro e cancelamento em outra sessão enquanto um PDF aguardava toque. Vitest cobriu substituição de anexo com mesmo total, alteração de nome, revisão de atendimento, situação de recibo, autor e coleção incompleta. |
| A7 · Concorrência e acesso | Aprovado | Sinal durante transição ou edição, reconexão, restauração, perda da sessão, fechamento e reabertura do mesmo lançamento durante uma resposta atrasada, falha com nova tentativa e negativa de acesso. Histórico expandido, rolagem e foco permaneceram no detalhe inalterado. O telefone digitado no diálogo digital foi preservado. |
| A8 · Dispositivos e consumo | Medição local concluída, validação física pendente | O laboratório não dispõe da impressora configurada da equipe nem de aparelho com o RawBT. O teste do navegador simula entrega, cancelamento e erro. |

## Medição das retomadas

Cada célula compara a referência com a primeira medição completa da implementação (`66f70b1`). As três primeiras colunas numéricas contam chamadas. Bytes correspondem à soma dos corpos de resposta da API de dados local, sem cabeçalhos. O tempo considera a última resposta de rota ou ação do ciclo, desde o evento de foco. O traço indica que a aplicação não disparou leitura.

| Cenário | Rota | Ações do detalhe | API de dados | Bytes | Tempo de uma volta |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lista, dez voltas curtas | 10 → 0 | 0 → 0 | 50 → 0 | 164.810 → 0 | — |
| Detalhe, dez voltas curtas | 10 → 0 | 10 → 0 | 120 → 0 | 326.510 → 0 | — |
| Lista, volta após 30 s | 1 → 1 | 0 → 0 | 5 → 5 | 16.481 → 16.481 | 189 → 199 ms |
| Detalhe individual, volta após 30 s | 1 → 1 | 1 → 1 | 12 → 9 | 32.651 → 31.127 | 206 → 227 ms |
| Detalhe individual, aviso aos 3 s | 1 → 1 | 1 → 1 | 12 → 9 | 32.651 → 31.127 | 206 → 195 ms |
| Atendimento agrupado, volta após 30 s | 1 → 1 | 1 → 1 | 13 → 9 | 33.395 → 31.880 | 187 → 233 ms |
| Detalhe aberto pela URL, volta após 30 s | 1 → 1 | 1 → 0 | 17 → 10 | 35.688 → 19.562 | 216 → 169 ms |

**Método.** Mesma base descartável, consultas filtradas pelos mesmos registros, Chromium em 1.440 × 900, compilação de produção, uma aba ativa e servidor em loopback. Na sequência curta, alternar foco e visibilidade dez vezes dentro da janela. Na volta longa, avançar o relógio em 30.001 ms. Na volta forçada, enviar o sinal genérico entre abas. Excluir a abertura inicial e prefetch. Contar GETs de componentes de servidor e POSTs de ações pelo navegador. No processo de teste do Next.js, contar respostas de `/rest/v1/` e somar comprimentos em bytes, sem armazenar os corpos. Autenticação, impressão e abertura de arquivos ficam fora dessa medição.

**Interpretação.** O ganho mais claro ocorreu nas trocas rápidas. Na volta longa, o detalhe individual inalterado consumiu três chamadas a menos e a ação de conferência continuou necessária. A conferência em sequência pode demorar mais que as duas consultas simultâneas anteriores. A tela permanece disponível durante a espera. Se a situação da linha mudar, o sistema consulta o detalhe completo. Se a mudança aparecer somente na conferência de dependências, a leitura completa ocorre dentro da mesma ação. São amostras locais pontuais, insuficientes para estimar percentis de produção ou economia de fatura na Vercel e no Supabase.

Em um ensaio separado, o cancelamento de um lançamento fictício por outra sessão foi comunicado após 3 s. A tela mostrou o cancelamento. Houve uma requisição da rota e uma ação de leitura completa, sem verificação compacta redundante. Foram 12 respostas da API de dados, 36.502 bytes e 226 ms nessa rodada.

**Repetição após a revisão.** As quantidades de chamadas de rota, ações e leituras da API se mantiveram nos sete cenários. Os dois testes de dez voltas curtas continuaram com zero bytes de retomada. A base já incluía dados fictícios das outras suítes. A volta longa da lista transferiu 16.753 bytes em 204 ms, o detalhe individual 31.399 bytes em 247 ms, o atendimento 32.152 bytes em 222 ms e o detalhe pela URL 19.834 bytes em 200 ms. O aviso aos 3 s transferiu 31.399 bytes em 234 ms.

## Casos verificados na revisão

- **Acesso revogado.** Com o PDF aguardando um toque, simular um anexo ou comprovante indisponível usando um identificador inexistente na ação autenticada. Simular também negativa de impressão. Nos três casos o painel fechou, o arquivo pendente foi descartado e o próximo foco atualizou a lista imediatamente. A confirmação após salvar permaneceu visível sem expor ações ou links. A consulta avulsa retirou o conteúdo do comprovante.
- **Resposta antiga.** Reter a resposta da rota com o lançamento confirmado, fechar o detalhe, cancelar em outra sessão, reabrir o mesmo lançamento e liberar a resposta anterior. O detalhe continuou cancelado e sem opção de comprovante digital. Os testes unitários também verificaram divergências de revisão da linha e do atendimento.

## Execução e reprodução

- Node 24.21.0 e dependências do `package-lock.json`. O ambiente local usou Next.js 16, Chromium do Playwright e Supabase descartável com as migrações vigentes e sessões fictícias. Não houve alteração de esquema, serviço externo, envio de mensagem ou publicação.
- Os volumes locais `eclesia` e `eclesiaf3` já existiam. Para preservá-los, a execução usou `printresume`, uma cópia temporária dos auxiliares de teste, API local em 56321 e servidores na interface de loopback em 3217 e 3268. Para repetir em projetos vazios, seguir os [dois ambientes do plano](../superpowers/plans/2026-12-24-finance-print-and-resume.md). Não popular uma base de trabalho existente.
- `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm test`, `npm run build`, `npm run analyze:routes -- financeiro financeiro/lancamentos financeiro/contas-a-pagar membros` e `git diff --check` passaram. A rota de Lançamentos mediu 14 partes, 288,7 kB após gzip. O Vitest passou em 1.812 testes de 250 arquivos.
- O teste de referência detectou a instrução e o botão antigos, o carregamento que substituía o detalhe, a releitura pela URL e as consultas em retornos curtos. Durante a preparação, foram corrigidos o alvo do alerta usado na automação, a medição durante a animação do modal, a disponibilidade da origem dos links digitais, a tipagem da relação de atendimento e um aviso do lint. Os testes finais usaram um trabalhador por seleção e nenhuma repetição automática.
- O Playwright somou **162 execuções aprovadas**. Foram 92 da seleção térmica e de regressão, 41 do laboratório financeiro (incluindo oito de recuperação), 27 de retomada e atualização da PWA, uma da ficha do membro e uma de carregamento inicial. Há 144 casos distintos, pois as seleções compartilham 18 cenários. Nenhum caso dessas seleções ficou ignorado. A contagem considera a execução final após as correções da revisão.

## Homologação com os equipamentos

1. Em uma origem HTTPS de teste autorizada, usar lançamentos fictícios. Registrar versões do navegador, Android, RawBT, tipo de conexão e modelo da impressora de 58 mm.
2. No desktop, salvar e imprimir uma entrada e uma saída. Reimprimir pela listagem, acionar duas vezes rapidamente e cancelar uma impressão. Verificar indicador no botão, janela única, foco, acentos, margens, itens, horário e total.
3. No Chrome Android e na PWA, testar impressão, segundo toque quando solicitado, desistência do seletor e confirmação no RawBT. Voltar também do WhatsApp e do leitor de PDF. Verificar o mesmo detalhe e a posição da tela antes e depois de 30 s.
4. Repetir após uma alteração confirmada em outra aba. Confirmar que a nova situação aparece e que a cópia anterior não é enviada automaticamente. Conferir registros, saldo e quantidade de impressões. Registrar tentativas, impressões corretas, falhas de conexão, cancelamentos voluntários e cópias extras separadamente.
5. Registrar o aceite de cada plataforma antes da liberação para produção. Em caso de regressão, reverter apenas os commits funcionais dessa entrega. Preservar os lançamentos e a auditoria.
