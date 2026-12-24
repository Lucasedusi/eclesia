# Validação da impressão térmica de 58 mm

24/12/2026 · Financeiro · Desktop e Android

A versão de referência é `2a9f4c8`, que já inclui Patrimônio em staging. O ajuste de impressão foi verificado em um ambiente local isolado. **O aceite físico conjunto continua pendente.** O seletor de compartilhamento do Android pode diferir de “Abrir com”. É preciso confirmar que o RawBT recebe o PDF nessa modalidade no aparelho de uso diário.

[Especificação e critérios A1 a A8](../superpowers/specs/2026-12-23-finance-thermal-printing-design.md) · [Plano da fase única](../superpowers/plans/2026-12-23-finance-thermal-printing.md)

## Evidências

| Critério | Situação | Verificação |
| --- | --- | --- |
| A1 · Gravação e impressão direta | Aprovado em simulação | Entrada, saída e atalho no Chromium. Uma chamada de impressão no quadro, uma página no contexto, foco devolvido. Salvar sem imprimir não solicitou o documento. |
| A2 · Reimpressão | Aprovado em simulação | Confirmação, detalhes com versões substituída e cancelada, consulta com endereço antigo e preferência de 80 mm. A consulta aguardou o clique. O quadro mediu 48 mm úteis e foi removido após a chamada. Ao ocultar a página durante a carga do quadro, nenhuma chamada foi feita. |
| A3 · RawBT | Pendente no aparelho | Android simulado em telas estreitas e largas. O seletor recebeu apenas `comprovante.pdf`, como `application/pdf`. Com o toque expirado, a continuação reaproveitou o arquivo. A cópia pendente expirou após 30 segundos ou foi descartada ao sair, ao mudar de atendimento ou ao receber uma negativa de acesso. |
| A4 · Papel | Pendente na impressora | O PDF de duas contribuições gerado pela rota teve uma página de 164,409 × 259 pontos, cerca de 58 × 91 mm. A renderização a 203 dpi mostrou acentos, quebra do nome, dois itens, rodapé e total de R$ 250,00. Testes verificaram hora de registro, logo opcional, recibos longos e históricos. |
| A5 · Integridade | Aprovado no laboratório | Após perder a resposta, a verificação reaproveitou a chave. A consulta ao banco local mostrou uma operação, um lançamento de R$ 150,00 sem estorno e uma revisão. O mesmo ID de comprovante teve contagem 0 antes da impressão, 1 depois da continuação e 2 após a reimpressão. |
| A6 · Alternativa | Aprovado em simulação | Cancelamento, arquivo recusado e ativação expirada. Apenas o comando explícito de impressão pelo navegador gerou uma nova tentativa em HTML. O envio por link continuou separado. |
| A7 · Acesso e regressão | Aprovado nos testes automatizados | Sem sessão, o POST retornou 401 sem redirecionar. O observador pôde consultar, mas recebeu 403 no POST. Outra unidade também recebeu 403. As respostas foram privadas e sem armazenamento. Passaram as verificações de escopo, duplicidade, PWA, link digital, identificação, importação e comportamento legado de iOS simulado. |
| A8 · Conexão | Pendente nos equipamentos | A estabilidade do Bluetooth e o número de cópias em papel só podem ser medidos na impressora real. |

## Ambiente e execução

- Node 24.21.0, dependências do lockfile, Next.js 16.3.5, Playwright 1.62.1 e Chromium. Supabase local descartável com as migrações vigentes e dados fictícios. Integrações externas em modo de teste.
- Foi usada uma cópia temporária de `scripts/finance-local.mjs` ajustada para o projeto isolado `eclesiathermal`. Aplicação em loopback nas portas 3217 e 3268, API em 56321. O teste de recuperação usou o mesmo banco descartável com a porta de aplicação própria. As bases locais preexistentes foram preservadas.
- `npm run lint -- --max-warnings=0`, `npm run typecheck`, `npm run build` e `git diff --check` passaram. `npm test` passou com 1.794 testes em 246 arquivos. A seleção de 12 suítes do plano passou com 81 cenários. Os 8 cenários de `finance-recovery.spec.ts` também passaram. As execuções finais usaram um trabalhador, sem repetição automática e sem testes ignorados.
- Na primeira execução faltavam pessoas fictícias para paginar. Foram adicionados 24 cadastros ao laboratório. Corrigimos também a captura de carregamento do quadro, o localizador da consulta visível, a comparação das diretivas de cache e o alinhamento dos botões. Uma importação ociosa no auxiliar temporário foi removida antes da execução final do lint.
- Sem mudanças de esquema, dependências ou serviço de cache. Nenhum comando remoto de banco ou publicação. A suíte automatizada intercepta a chamada ao navegador e simula o compartilhamento. Não havia aparelho Android com RawBT nem impressora térmica acessível para a referência física ou o teste final.

## Verificações complementares

Em uma execução separada do Chromium sem interface, a função nativa de impressão permaneceu intacta. Observamos um evento de início e um de término, uma aba e o foco de volta ao botão. Na mesma execução, variamos a largura do quadro e medimos o conteúdo sem transbordamento.

| Espaço disponível | Largura do conteúdo | Distância da borda esquerda |
| --- | --- | --- |
| 48 mm | 48 mm | 0 mm |
| 58 mm | 48 mm | 5 mm |
| 210 mm | 48 mm | 5 mm |

A medição das três larguras foi pontual. A suíte permanente mede a de 58 mm. A saída no papel depende das margens e da escala do driver.

Na revisão, os testes reproduziram a permanência de uma impressão ao iniciar outra saída sem alterar campos, a impressão após ocultar a página, o redirecionamento de pedidos sem sessão e a inclusão indevida de texto livre no rodapé. Todos passaram após as correções. A impressão térmica aceita o campo de documento da igreja apenas no formato numérico de CNPJ, com ou sem máscara.

O serviço também compara o estado do comprovante com a segunda leitura antes de registrar o pedido. Se identificar um cancelamento ou uma substituição durante a geração, responde com HTTP 409 e orienta a atualizar a tela. A comparação e o registro são operações separadas. Uma alteração posterior à última leitura pode não aparecer na cópia já preparada.

## Roteiro de aceite no equipamento

1. Registrar modelo da impressora, versões do Android, Chrome e RawBT, data e conexão. Usar dados fictícios e uma origem segura de teste. Comparar a referência `2a9f4c8` e a candidata nas mesmas condições.
2. No desktop, salvar e imprimir uma entrada e uma saída. Reimprimir pelos detalhes. Conferir um único diálogo, escala de 100%, bobina de 58 mm, conteúdo centralizado, margens e foco ao voltar.
3. No Chrome Android e na PWA instalada, repetir os fluxos. Confirmar que o RawBT aparece, abre a seleção da impressora e recebe o documento correto. Testar segundo toque, cancelamento, retomada, nova tentativa e a alternativa pelo navegador. Se o RawBT não aparecer, registrar a incompatibilidade antes de aprovar a solução.
4. Incluir texto extenso, acentuação, logo, identificação, hora original, itens agrupados e marcas de cancelamento e substituição. Comparar o papel com a consulta da versão selecionada.
5. Para cada linha, fazer dez pedidos consecutivos, incluindo uma retomada após inatividade. Anotar cancelamentos voluntários separadamente e conferir saldo e histórico. O contador representa pedidos de impressão, inclusive os cancelados depois da entrega do documento.

| Ambiente | Versão | Pedidos | Chegaram ao RawBT | Cópias corretas | Desconexões | Cópias extras | Repetições manuais |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop | Referência | — | N/A | — | — | — | — |
| Desktop | Candidata | — | N/A | — | — | — | — |
| Android Chrome | Referência | — | — | — | — | — | — |
| Android Chrome | Candidata | — | — | — | — | — | — |
| Android PWA | Referência | — | — | — | — | — | — |
| Android PWA | Candidata | — | — | — | — | — | — |

Em caso de regressão, reverter apenas os commits da impressão, preservando os lançamentos e a auditoria já registrada.
