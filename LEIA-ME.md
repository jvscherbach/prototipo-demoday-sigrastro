# Protótipo navegável do SIGRASTRO

Protótipo estático (HTML, CSS e JavaScript simples, sem framework, sem CDN e sem build) com a interface do front atual, dados 100% fictícios e três perfis: Interessado, Analista e Gestor. Todo o protótipo é do módulo de Outorga de recursos hídricos. O "hoje" é fixo em **26/11/2026 09:40**, então as telas saem iguais em toda abertura.

## Como abrir

- **Sem servidor:** dê dois cliques em `index.html` (funciona por `file://`; as fontes estão embutidas no CSS).
- **Servidor local:** `python3 -m http.server 8000` dentro desta pasta e abra `http://localhost:8000/`.

## Como subir no Vercel (plano gratuito)

1. Em vercel.com, "Add New… > Project" e envie esta pasta (arrastar a pasta, ou um repositório só com ela). Pela linha de comando: `npx vercel deploy` dentro da pasta.
2. Framework preset: **Other**. Build command: vazio. Output directory: `.` (a raiz, onde está o `index.html`).
3. O `vercel.json` só acrescenta `X-Robots-Tag: noindex`. Nada mais é necessário.

## Como abrir cada perfil

Na entrada há três cartões (sem usuário nem senha). Dentro do sistema, o botão **"Trocar perfil"** na barra do topo (e em Minha conta) volta à entrada sem recarregar. Links diretos para o vídeo:

| Perfil | Link | Cai em | Vê no menu |
|---|---|---|---|
| Interessado (`OPERADOR`) | `#/entrar/interessado` | Consulta, já com os processos dele | Consulta, Dossiês gerados, Auditoria, Minha conta |
| Analista (`ANALISTA`, Analista Aurora) | `#/entrar/analista` | Minha caixa | Minha caixa, Consulta, Dossiês gerados, Minha conta |
| Gestor (`OPERADOR_SIGILO`, com `verPainel`) | `#/entrar/gestor` | Consulta | Consulta, Dossiês gerados, Painel (com a aba Caixas dos analistas), Auditoria, Minha conta |

Configurações não aparece: nenhum dos três perfis tem `acessarConfiguracoes` no sistema. A aba "Acessos" da Auditoria também não (nenhum tem `verAuditoriaAcessos`). Uma rota fora do perfil, digitada na URL, mostra o aviso "Seu perfil não tem permissão para acessar esta área." e volta ao destino do perfil, como os guards do front.

Processos de cena: `9101/2026` (concluído, verificação da revisão como "Processo concluído"), `9102/2026` (análise com 3 analistas, 2 concluíram e 1 pendente), `9103/2026` (taxa vencida, aviso e marcas na tramitação), `9104/2026` (o interessado é o perfil Interessado; voltou da correção). Rotas úteis: `#/painel`, `#/painel/caixas`, `#/painel/caixas?resp=a01`, `#/consulta/requerimentos/9103`.

## Como a semente dos dados funciona

- `ferramentas/gerar-dados.js` (Node) gera `js/dados.js` com um gerador pseudoaleatório de **semente fixa** (`SEMENTE = 20261127`, mulberry32). Rodar de novo produz o mesmo arquivo; trocar a semente produz outra massa coerente.
- Ele simula o fluxo da Outorga para cerca de 760 requerimentos protocolados em 2026 (mais 46 de 2025, todos concluídos), com 10 analistas de cargas diferentes, revisores, coordenação, conferentes e áreas; retornos (revisão, validação, correção), isenções, taxas pagas e vencidas; série mensal de 2023 a 2025 para o filtro de período; e 150 eventos de auditoria. Os quatro processos de cena e a caixa da Analista Aurora (chegadas recentes e retornos) são fixados à mão no mesmo script.
- Detalhes que não estão em `dados.js` (lista de documentos, objeto) saem de uma semente pelo id do requerimento (`js/modelo.js`): também são sempre iguais.
- `ferramentas/gerar-pdfs.py` (reportlab) gera `assets/dossie-demonstracao.pdf` (5 páginas: capa, sumário, texto, tabela e gráfico, com o cabeçalho "Dossiê de demonstração") e `assets/documento-demonstracao.pdf`.
- Nomes e documentos: pessoas como "Analista Aurora", "Revisora Cagaita"; interessados como "Fazenda Exemplo 07 Ltda", "Produtor Rural Exemplo 031"; CPF/CNPJ no formato `000.xxx.xxx-00` e `00.xxx.xxx/0001-00`, conferidos como inválidos pelo dígito verificador.

## O que o protótipo simula e o que não faz

Simula, com atraso curto e fixo: busca da consulta, carregamento das seções do detalhe, geração do dossiê (fila, obtenção item a item, montagem, pronto, cancelar, pré-visualizar e baixar o PDF fictício), visualização de documento (sempre o mesmo PDF fictício), download das geometrias (só a mensagem), "Atualizar agora" do painel e da caixa, decisão de dossiê com problema, exportação do CSV da auditoria (arquivo real, gerado no navegador), eventos de auditoria das ações feitas na sessão e o "visto" da caixa do analista.

Não faz: login real, troca de senha (campos desligados), chamadas a servidor, Camunda, SIGA ou SCORP, persistência (o estado fica em memória; só o perfil escolhido fica no `sessionStorage`), estados de falha da API (indisponível, preparando, plano B/histórico aproximado, SCORP parcial), Configurações e Auditoria de acessos.

## Diferenças entre o protótipo e o sistema real

1. **Entrada:** três cartões de perfil em vez da tela de login; "Trocar perfil" no lugar de "Sair". Selo fixo "Protótipo de demonstração com dados fictícios" no rodapé.
2. **Painel, fila por etapa:** rótulos sem "Outorga de recursos hídricos ·", sem "Cadastro do requerimento", sem LAC e sem as linhas "Fora do catálogo", "Sem instância" e "Etapa não mapeada"; nota nova do percentual; sem os avisos amarelos da leitura parcial e dos concluídos (mudança 6.1).
3. **Painel, protocolados × concluídos:** filtro de período (ano inteiro ou de um mês a outro, cruzando anos com eixo mês/ano), que vale para gráfico, legenda e tabela (6.2).
4. **Painel, carga por responsável:** sem "Interessado (cadastrante)"; clique no nome abre a aba Caixas dos analistas filtrada; o botão "Processos por analista" e a gaveta lateral saíram (6.3).
5. **Nova aba "Caixas dos analistas"** ao lado de "Painel", no cartão do título (6.4): filtros (analista, etapa, situação, busca), visão Barras e Caixas, resumo por analista ordenável, caixa inteira com paginação, dias parado na etapa e selos Novo/Voltou/Parado.
6. **Consulta do Interessado:** a lista "Seus processos e requerimentos" aparece sem digitar, com filtros de situação, ano, tipo e texto (6.5). No sistema real a consulta do Operador começa vazia.
7. **Detalhe para o Interessado:** a tramitação e o fluxograma mostram só a entrada e o estado de cada etapa (sem saída nem duração), e "Onde está agora" mostra a data em vez de "há N dias".
8. **Minha caixa:** cada linha traz a data de protocolo e, quando voltou, o selo "Voltou" com a origem; dois números a mais no resumo (voltaram e parados há mais de 15 dias).
9. **Documentos:** todo "Visualizar" abre o mesmo PDF fictício; conversões, SCORP e geometrias são simuladas; não há documentos de outros módulos.
10. **Dossiês gerados:** lista pré-carregada fixa (mais os gerados na sessão); a decisão sobre documento com problema é simulada num clique.
11. **Detalhe, voltar:** o link "Voltar" diz de onde se veio (consulta, Minha caixa, Caixas dos analistas, Dossiês gerados); no sistema é sempre "Voltar para a consulta".
12. **Visual:** mesmos CSS (`src/styles`), tokens, SVGs e estilos de componente do front; as fontes Bricolage Grotesque e Instrument Sans vêm embutidas em `css/fontes.css`. O sistema tem tema único (Cerrado), então não há alternância claro/escuro.

## Arquivos

- `index.html`, `vercel.json`
- `css/`: cópia dos CSS do front (`tokens`, `base`, `layout`, `quadros`, `login`, `responsivo`, `documentos`, `auditoria`, `painel`, `caixa`), `componentes.css` (estilos dos componentes Angular), `prototipo.css` (peças novas) e `fontes.css`
- `js/`: `dados.js` (gerado), `nucleo.js` (formatação, ícones, toasts, perfis, rotas, barra do topo), `modelo.js` (estruturas da API a partir da massa), `telas-consulta.js`, `telas-dossie.js`, `telas-gestao.js`, `app.js`
- `assets/`: `img/cerrado.svg`, `img/sigrastro-escudo.svg`, PDFs fictícios
- `ferramentas/`: geradores da massa e dos PDFs
- `MUDANCAS-PARA-O-SISTEMA-REAL.md`: as mudanças do item 6 como pedidos de desenvolvimento
