# Mudanças para o sistema real (primeira sprint depois da apresentação)

Pedidos de desenvolvimento que saem do protótipo do pitch. Cada um traz o que muda, onde e como conferir. A referência visual e de comportamento é o protótipo (`#/entrar/gestor`, `#/entrar/interessado`, `#/entrar/analista`).

## P1. Painel: fila por etapa só com a Outorga, sem prefixo

- **Onde:** API do painel (`filaPorEtapa`, `foraDoCatalogo`, `semInstancia`, `etapaNaoMapeada`) e `painel.component` (gráfico 2).
- **O que muda:**
  - O rótulo da etapa passa a ser só o nome da atividade (sem "Outorga de recursos hídricos ·").
  - A pizza e a tabela mostram só as atividades da Outorga, na ordem do fluxo, **sem** "Cadastro do requerimento" (o requerimento ainda não protocolado não está na fila).
  - Saem da pizza e da tabela: etapas de outros módulos (LAC), "Fora do catálogo", "Sem instância" e "Etapa não mapeada". Se for preciso manter esses números para diagnóstico, eles vão para Configurações, não para o painel do Gestor.
  - O total do subtítulo, a soma das fatias e a base do percentual passam a ser o mesmo número. A nota vira: "Percentual = parte de cada etapa no total da fila (N requerimentos em andamento). Cada requerimento conta uma vez, na etapa em que está." Se a soma puder passar do total (etapas paralelas), a nota antiga sobre paralelas continua só nesse caso.
  - Sai a nota "Conta requerimentos, não números de processo…".
  - Saem os avisos amarelos "Mostrando os N primeiros requerimentos do ano…" (leitura parcial) e "Os concluídos não cabem nos protocolados…" (corrigir a causa: ler o ano inteiro e conferir a regra dos concluídos).
- **Aceite:** soma da legenda = total do subtítulo; percentuais somam 100%; nenhuma das linhas removidas aparece; teste de unidade do `montarPizza` com a lista nova.

## P2. Painel: filtro de período em "Protocolados × concluídos por mês"

- **Onde:** `GET /api/painel` (ou endpoint novo da série) e gráfico 1 do `painel.component`.
- **O que muda:** seletor "Período" com "Ano inteiro" (padrão, com seletor de ano) e "De um mês a outro" (mês e ano inicial, mês e ano final). O gráfico, a legenda, o subtítulo ("Requerimentos protocolados de jan/2025 a nov/2026.") e a tabela "Ver como tabela" respondem ao filtro. Com período que cruza anos, o eixo mostra mês/ano. Acima de 18 meses os valores sobre as barras somem (ficam na dica e na tabela) e os rótulos do eixo são espaçados. Mês inicial depois do final mostra aviso e não desenha.
- **Back-end:** série mensal histórica (protocolados por mês de protocolo; concluídos pelo mês da conclusão) para pelo menos 4 anos; o instantâneo do painel continua do ano corrente.
- **Aceite:** "Ano inteiro" de 2026 igual ao gráfico atual; jan/2025 a nov/2026 mostra 23 meses; a tabela tem uma linha por mês e o total do período.

## P3. Painel: carga por responsável sem o interessado e com acesso à caixa

- **Onde:** cálculo de `cargaPorResponsavel` e gráfico 3.
- **O que muda:** sai a linha "Interessado (cadastrante)" (e qualquer carga do tipo `INTERESSADO`); o que está com o interessado (pagamento, correção) não entra na carga. Continuam as áreas (ex.: "Distribuição de requerimentos", "Publicação oficial") e o grupo "Outros (N servidores)". Clicar num servidor ou numa área abre a aba "Caixas dos analistas" filtrada nele (`/painel/caixas?resp=<chave opaca>`). Sai o botão "Processos por analista" e a gaveta `painel-analistas.component`.
- **Aceite:** nenhuma linha de interessado; clique numa barra abre a aba com o analista selecionado e o mesmo total "com o analista" da barra.

## P4. Nova aba "Caixas dos analistas" ao lado do Painel (Gestor)

- **Onde:** rota nova `/painel/caixas` (permissão `verPainel`), cabeçalho do Painel e API nova (evolução de `GET /api/painel/analistas`).
- **Cabeçalho:** no cartão do título ("VISÃO DE CONJUNTO"), duas abas no lugar do título: "Painel" e "Caixas dos analistas", com a ativa sublinhada (`aria-current="page"`). Só para quem tem `verPainel`.
- **Filtros:** analista (servidores e, à parte, áreas), etapa (as etapas presentes, mais "Com o interessado (correção)"), situação (todas, recebidos recentemente, com retorno de etapa mais à frente, parados há mais de 15 dias) e busca por interessado ou número. Os filtros ficam na URL.
- **Duas formas de ver** (botão alternando): **Barras** (uma barra por pessoa, empilhada por etapa nas mesmas cores da pizza, com a parte "com o interessado" listrada; clicar abre a caixa) e **Caixas** (um cartão por pessoa, com os processos agrupados por etapa, os 4 mais parados de cada grupo e "Ver a caixa inteira").
- **Resumo por analista** (tabela ordenável por qualquer coluna): com o analista, com o interessado, novos, com retorno, parados há mais de 15 dias e o mais antigo (dias e número).
- **Caixa de um analista** (escolhido no filtro ou vindo da carga): números no topo (total, com o analista, com o interessado, recebidos recentemente, com retorno, parados, mais antigo), barra por etapa e a lista completa com paginação, ordenável por número, interessado, etapa, protocolo e **dias parado na etapa atual**; selos "Novo" (até 3 dias), "Voltou" (com a origem: devolvido na revisão, na validação, retorno da correção) e "Parado" (mais de 15 dias). O número abre o detalhe do requerimento, e o "Voltar" do detalhe retorna à aba com os mesmos filtros.
- **Estados:** carregando (esqueleto), vazio com filtros (com "Limpar filtros"), caixa vazia, painel preparando/desatualizado (mesmos selos do Painel).
- **Back-end:** por requerimento na fila, devolver responsável atual (chave opaca), etapa, data de entrada na etapa (para os dias parado), ciclo e motivo da volta, data de protocolo e, para a correção, o analista que pediu. Nunca CPF.
- **Aceite:** total "com o analista" igual ao da barra da carga; ordenações e paginação funcionam; 360 px sem rolagem horizontal da página.

## P5. Consulta do Interessado com os processos dele já listados

- **Onde:** `consulta.component` (perfil com `restritoAoInteressado`) e `GET /api/busca` sem critério para esse perfil (RN07 continua no back-end).
- **O que muda:** abaixo da busca, sem digitar nada, a lista "Seus processos e requerimentos" com filtros de situação (em andamento, concluído, aguardando pagamento), ano, tipo de processo e texto, e a coluna "Etapa atual". A busca por número continua; "Fechar resultados" volta à lista.
- **Aceite:** o Operador vê só os dele; os filtros combinam; dados de terceiros continuam mascarados.

## P6. Detalhe para o Interessado sem o tempo por etapa

- **Onde:** `tramitacao.component`, `fluxograma-simplificado` (dica) e `onde-esta-agora.component`, quando o perfil é `restritoAoInteressado` (de preferência a API já não manda `saida`/`duracaoSegundos` para ele).
- **O que muda:** a tramitação mostra a etapa, a data de entrada e o estado ("Concluída" ou "Em andamento"), sem saída e sem duração; a dica do fluxograma idem; "Onde está agora" mostra "Desde dd/mm/aaaa" em vez de "há N dias". Gestor e Analista continuam vendo os tempos.
- **Aceite:** nenhum "Duração" nem "Saída" no detalhe aberto pelo Operador.

## P7. Minha caixa: origem do retorno e números de atenção

- **Onde:** `caixa.component` e `/api/caixa`.
- **O que muda:** na linha, data de protocolo e selo "Voltou: <origem>" quando o requerimento voltou de uma etapa mais à frente; no resumo, "Voltaram de etapa mais à frente" e "Parados há mais de 15 dias". O limite de 15 dias vira parâmetro em Configurações.
- **Aceite:** retorno da revisão, da validação e da correção aparecem com a origem certa; o número de parados bate com a lista.

## P8. Detalhe: "Voltar" para a tela de origem

- **Onde:** `detalhe.component`.
- **O que muda:** o link de volta diz e leva para onde o usuário estava (Consulta, Minha caixa, Caixas dos analistas com os filtros, Dossiês gerados).
