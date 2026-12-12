# Financeiro · Fase 5 · Relatórios e exportações

A maior redução de tempo no ensaio isolado ocorreu no PDF analítico de 501 lançamentos. A mediana passou de 1.243,5 para 391,5 ms. Os arquivos preservaram a ordem dos textos, a posição de cada trecho na página e os valores exportados para o Excel.

## Geração com dados fictícios

Comparação entre `f9254e8` e `104be1f`. Cada formato foi gerado dez vezes por versão, depois de uma emissão de aquecimento em cada rodada. Os tempos de CPU referem-se ao processo Node.js. Os números excluem autenticação, acesso à rede, consultas ao banco, auditoria e download.

| Documento | Tamanho conferido | Mediana antes (ms) | Mediana depois (ms) | Redução | CPU mediana (ms) |
|---|---:|---:|---:|---:|---:|
| Analítico mensal | 501 lançamentos, 32 páginas | 1.243,5 | 391,5 | 68,5% | 1.306,5 → 459 |
| Fluxo diário detalhado | 76 lançamentos, 5 páginas | 211,5 | 100,5 | 52,5% | 221 → 115 |
| Extrato individual em PDF | 501 lançamentos, 39 páginas | 804,5 | 283,5 | 64,8% | 850,5 → 318 |
| Extrato em Excel | 501 linhas de dados | 52,5 | 33,5 | 36,2% | 70,5 → 53 |

Os [tempos individuais](./2026-12-12-desempenho-fase-5-amostras.json) são medições de geração em ambiente isolado. A experiência da tesouraria também depende da consulta, da entrega do documento e do dispositivo.

## O que mudou

- A rota de PDF usa o contexto autenticado da própria requisição e continua consultando as permissões da unidade selecionada. Os dados permanecem sujeitos às verificações de acesso e conciliação.
- O gerador agrupa os lançamentos por caixa, direção ou categoria antes de percorrer as seções. O processamento de fonte reutiliza trechos curtos dentro de cada documento e a compressão dos recursos usa DEFLATE sem perdas.
- O extrato busca o cabeçalho em paralelo com a leitura financeira. A consulta de categoria é feita apenas quando o filtro exige o nome. A tela conserva o catálogo. A planilha dispensa a logomarca e mantém valores numéricos e descrições literais.
- A geração do arquivo individual continua condicionada ao acesso ao membro e às permissões de exportação. O arquivo só é entregue após a confirmação da auditoria.
- O botão de PDF bloqueia uma segunda ativação antes da atualização visual. A mudança de filtro cancela a solicitação em curso e libera outra emissão. O fluxo diário e a ficha anunciam a preparação do arquivo. O estado de sucesso depende da resposta do servidor.

## Procedimento de comparação

1. Usar a mesma máquina isolada, com 2 vCPUs, Node.js 24.21.0 e as dependências do projeto. Alternar as versões na ordem nova, anterior, anterior e nova, sem outros testes em paralelo.
2. Usar os dados de teste do PDF mensal com 501 linhas analíticas e do diário com 75 entradas e uma saída. Criar um extrato de 501 entradas confirmadas de 1 a 501 centavos, totalizando 125.751 centavos. A descrição de cada linha começa por um sinal de igualdade. Usar uma imagem PNG fictícia de 280 × 140 pixels com transparência nos PDFs.
3. Na emissão de aquecimento, calcular o resumo SHA-256 da sequência de textos, coordenadas e tamanhos usados em `drawText`. Abrir o PDF e conferir as páginas. Reabrir a planilha com ExcelJS, comparar todas as células e verificar individualmente os 501 valores e descrições. A conferência dos textos não equivale a uma comparação visual pixel a pixel.
4. Retirar a instrumentação de desenho. Medir cinco emissões sequenciais por formato e rodada com `performance.now()` e `process.cpuUsage()`. Calcular a mediana das dez emissões por versão. Manter esses dados separados das medições de staging e de qualquer teste de concorrência.

Para a validação ponta a ponta com Playwright, os cenários de PDF e Excel requerem o Supabase local, as sessões de teste e as massas fictícias dos roteiros financeiros e de membros. Usar `E2E_STORAGE_STATE`, `E2E_FINANCE_FIXTURE` e `E2E_MEMBER_REPORT_FIXTURE` em ambiente isolado.
