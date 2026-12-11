# Verificação administrativa de 11 de dezembro de 2026

A referência é o commit `4b0ea73` de staging. A comparação usou uma compilação em modo de produção, um banco descartável e dados fictícios. Os números da Vercel abaixo vêm de uma janela diferente, entre 11h29 e 11h35 no horário de Brasília, antes desta atualização.

## Navegação administrativa

Na janela de staging, 46 envios ao endpoint de telemetria receberam um redirecionamento para autenticação da Vercel. Houve também 24 respostas HTTP 204 nesse endpoint, que recebe outros tipos de métrica. A versão anterior enviava as novas métricas sem cookies.

O navegador agora inclui os cookies somente em requisições de mesma origem e interrompe o envio se houver redirecionamento. O registro da navegação continua limitado ao tipo de entrada, à tela e aos milissegundos. A proteção do staging permanece ativa. No teste local de desktop, um cookie de teste HttpOnly foi exigido antes de deixar o pedido chegar ao servidor. Os testes desktop e móvel aguardaram a resposta 204 para contar cada amostra.

Para acompanhar o uso real na Vercel, filtre os logs do novo deployment por `[navigation-performance]`. `entry.ready` mede a entrada e `navigation.ready` mede a navegação pelo menu até o conteúdo. Um 204 isolado no endpoint não identifica qual dessas métricas foi recebida.

## Ficha individual em PDF

O renderizador carrega em paralelo com os dados da ficha. O texto já medido pode ser reutilizado pela mesma fonte enquanto aquele documento é gerado. A preparação de imagens e a compressão das fontes da ficha usam a biblioteca nativa do Node. Os dados da ficha continuam restritos a cada emissão, e a autorização do logotipo e a auditoria de emissão foram preservadas.

O teste usou as duas fichas sintéticas de `member-sheet.fixtures.ts`, com a mesma imagem transparente e mesma data de emissão. Cada versão gerou 13 PDFs por perfil. A primeira emissão da ficha básica também preparou a imagem. A tabela de medianas usa as 12 emissões seguintes.

| Renderização local | Antes | Depois |
| --- | ---: | ---: |
| Básica, primeira emissão | 117,9 ms | 95,6 ms |
| Básica, mediana aquecida | 40,8 ms | 36,2 ms |
| Com anexos, mediana aquecida | 134,1 ms | 57,7 ms |

A rasterização a 130 dpi coincidiu pixel a pixel em todas as páginas, uma básica e oito com anexos. Os PDFs ficaram 416 e 446 bytes maiores, respectivamente. No teste de ponta a ponta HTTP por loopback, a primeira resposta da ficha básica sem logotipo passou de 250 para 224 ms. Na janela anterior em staging houve cinco emissões, com mediana de 903 ms de duração da função. Essa medida inclui autorização, consultas, logotipo, geração e auditoria. É necessário repetir emissões em staging para comparar o fluxo completo.

## Dashboard

Em staging, as 11 invocações observadas antes desta atualização tiveram mediana de 168 ms e máximo de 727 ms. A requisição mais longa incluiu aproximadamente 149 ms na verificação da sessão, dos quais 70 ms corresponderam à leitura das chaves de assinatura. A consulta de indicadores levou 152 ms e a de aniversariantes, 60 ms. As duas consultas podem executar em paralelo. Esses tempos não devem ser somados para explicar toda a duração da função.

A autorização compartilhada pelos dois painéis agora é medida uma vez por renderização em staging, após sair da pré-renderização estática. Compare `dashboard.access`, `auth.getClaims`, `dashboard.summary` e `members.birthdays.dashboard` na mesma requisição. A idade do processo no fim da autorização, `processAgeAtEndMs`, ajuda a interpretar a amostra. O valor `cold` indica a primeira observação daquela operação no processo. O campo sozinho não comprova uma inicialização a frio da Vercel. Não houve mudança nos critérios de acesso, no cache de sessões ou no SQL.

No teste local com uma sessão e oito aberturas por versão, a primeira resposta completa de HTML levou 270 ms nas duas versões. A mediana das sete seguintes passou de 44 para 44 ms. O JavaScript compactado permaneceu em 74,4 KiB no Dashboard e 88,8 KiB em Membros. Este ensaio não mede login com senha, pintura no navegador, capacidade do plano Micro ou carga simultânea.
