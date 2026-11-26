/*
 * Minha caixa (caixa.component, caixa-mudancas.component), Painel do Gestor (painel.component) com as mudanças pedidas
 * para o pitch (pizza só da Outorga, filtro de período, carga sem o interessado) e a nova aba "Caixas dos analistas".
 */
(function () {
  'use strict';
  const R = window.R;
  const M = R.M;
  const h = R.h;
  const ic = R.icone;
  const E = M.E;

  /** Cor de cada etapa: a mesma da fatia da pizza (ordem do fluxo, 8 cores em ciclo). */
  const corDaEtapa = (idx) => 'cor-' + (M.ETAPAS_DA_FILA.indexOf(idx) % 8);

  // ================================================================== Minha caixa (Analista)
  const caixaSt = { etapa: '', busca: '', ordem: 'MAIS_PARADO', mensagem: '' };
  R.telas.caixa = {
    mostrar(main) {
      const chave = R.perfil.responsavel;
      main.innerHTML = `<section aria-label="Minha caixa">
        ${R.quadroTopo({ titulo: 'Minha caixa', sobretitulo: 'Área de trabalho', descricao: 'Os requerimentos que estão com você na análise.', etiquetas: `<span class="tag gray">${ic('clock')}Instantâneo em memória</span>` })}
        ${R.folha('<div id="caixa-corpo"><p class="muted" role="status">Carregando a sua caixa…</p></div>')}
      </section><div id="caixa-mud"></div>`;
      const corpo = main.querySelector('#caixa-corpo');
      const desenhar = () => {
        const itens = M.caixaDe(chave).map((i) => ({ ...i, novo: i.novo && !M.vistos.has(i.id) }));
        const novos = itens.filter((i) => i.novo);
        const porEtapa = M.ETAPAS_DO_ANALISTA.map((e) => ({ id: String(e), rotulo: M.ETAPAS[e].rotulo, quantidade: itens.filter((i) => i.posse === 'COM_ANALISTA' && i.etapaIdx === e).length }));
        const comInt = itens.filter((i) => i.posse === 'COM_INTERESSADO').length;
        const t = R.normalizar(caixaSt.busca);
        let linhas = itens.filter((i) => (!caixaSt.etapa || (caixaSt.etapa === 'correcao' ? i.posse === 'COM_INTERESSADO' : i.posse === 'COM_ANALISTA' && String(i.etapaIdx) === caixaSt.etapa)) && (!t || [i.numero, i.requerimento, i.interessado].some((c) => R.normalizar(c).includes(t))));
        linhas.sort((a, b) => (caixaSt.ordem === 'MAIS_PARADO' ? b.dias - a.dias : a.dias - b.dias) || a.numero.localeCompare(b.numero));
        const temFiltro = caixaSt.busca.trim() !== '' || caixaSt.etapa !== '';
        R.trocarHtml(corpo, `<section aria-label="Situação da caixa" class="painel-cabecalho">
            <div class="dash-sec-head"><div><h2 tabindex="-1">${ic('layers')}Requerimentos na sua posse</h2><p>Atualizado às 09:30</p></div>
              <button type="button" class="btn sm" data-atualizar>${ic('refresh')}Atualizar</button></div>
            ${caixaSt.mensagem ? `<p class="painel-mensagem" role="status">${ic('info')}${h(caixaSt.mensagem)}</p>` : ''}
            <div class="caixa-aviso-regiao" role="status" aria-live="polite">${novos.length ? `<button type="button" class="caixa-aviso" aria-haspopup="dialog" data-mudancas>${ic('sparkle')}<span>${novos.length === 1 ? '1 requerimento chegou para você' : `${novos.length} requerimentos chegaram para você`}</span><small>Ver o que chegou</small></button>` : ''}</div>
          </section>
          <section aria-label="Resumo da caixa" class="caixa-resumo">
            <div class="caixa-numero" data-resumo="total"><b>${itens.length}</b><span>Total na caixa</span></div>
            ${porEtapa.map((e) => `<div class="caixa-numero"><b>${e.quantidade}</b><span>${h(e.rotulo)}</span></div>`).join('')}
            <div class="caixa-numero" data-resumo="correcao"><b>${comInt}</b><span>Com o interessado (correção)</span></div>
            <div class="caixa-numero"><b>${itens.filter((i) => i.voltou).length}</b><span>Voltaram de etapa mais à frente</span></div>
            <div class="caixa-numero"><b>${itens.filter((i) => i.posse === 'COM_ANALISTA' && i.dias > M.PARADO_DIAS).length}</b><span>Parados há mais de ${M.PARADO_DIAS} dias</span></div>
          </section>
          <section aria-label="Lista de requerimentos" class="caixa-lista-secao">
            <div class="caixa-visoes" role="group" aria-label="Visão da lista">
              <button type="button" aria-pressed="${caixaSt.etapa === ''}" data-visao="">Geral</button>
              ${porEtapa.map((e) => `<button type="button" aria-pressed="${caixaSt.etapa === e.id}" data-visao="${e.id}">${h(e.rotulo)} (${e.quantidade})</button>`).join('')}
              <button type="button" aria-pressed="${caixaSt.etapa === 'correcao'}" data-visao="correcao">Com o interessado (${comInt})</button>
            </div>
            <div class="toolbar">
              <div class="search">${ic('search')}<input type="search" id="caixa-busca" aria-label="Buscar por nome do interessado ou número" placeholder="Interessado ou número…" maxlength="100" value="${h(caixaSt.busca)}"></div>
              <select aria-label="Ordenação" id="caixa-ordem"><option value="MAIS_PARADO"${caixaSt.ordem === 'MAIS_PARADO' ? ' selected' : ''}>Mais tempo parado primeiro</option><option value="MAIS_RECENTE"${caixaSt.ordem === 'MAIS_RECENTE' ? ' selected' : ''}>Mais recente primeiro</option></select>
              ${temFiltro ? '<button type="button" class="btn sm quiet" data-limpar>Limpar filtros</button>' : ''}
            </div>
            ${linhas.length ? `<ul class="caixa-lista" aria-label="Requerimentos da caixa">${linhas.map((l) => `<li class="${l.novo ? 'novo' : ''}">
                <a class="caixa-numero-link" href="#/consulta/requerimentos/${l.id}">${h(l.numero)}</a>
                <span class="caixa-interessado">${h(l.interessado)}</span>
                <span class="caixa-meta">${h(l.tipo)} · protocolo ${R.data(l.protocolo)}${l.r.vencida ? ' · taxa vencida' : ''}</span>
                <span class="caixa-etapa">${l.posse === 'COM_INTERESSADO' ? '<span class="tag amber">Com o interessado</span> ' : ''}${h(l.etapa)}${l.voltou ? `<br><span class="tag amber" title="Origem do retorno">${ic('refresh')}Voltou: ${h(l.origem.replace(/^Devolvido na /, 'devolvido na ').replace(/^Voltou da /, 'da '))}</span>` : ''}</span>
                <span class="caixa-dias">${R.textoDosDias(l.dias)} na etapa</span>
                ${l.novo ? '<span class="tag ok caixa-novo">Novo</span>' : '<span></span>'}
              </li>`).join('')}</ul>`
              : `<p class="muted" role="status">${temFiltro ? 'Nenhum requerimento corresponde aos filtros.' : 'Nenhum requerimento na sua caixa.'}</p>`}
            <p class="muted caixa-ajuda">O que você já viu fica guardado só em memória: ao reiniciar o sistema, a marca "Novo" volta do zero e nada é avisado de novo retroativamente.</p>
          </section>`);
        return novos;
      };
      let novosAtuais = [];
      setTimeout(() => { if (main.isConnected) novosAtuais = desenhar(); }, 250);
      corpo.addEventListener('input', (e) => { if (e.target.id === 'caixa-busca') { caixaSt.busca = e.target.value; desenhar(); } });
      corpo.addEventListener('change', (e) => { if (e.target.id === 'caixa-ordem') { caixaSt.ordem = e.target.value; desenhar(); } });
      corpo.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.visao !== undefined) { caixaSt.etapa = b.dataset.visao; desenhar(); }
        else if (b.hasAttribute('data-limpar')) { caixaSt.etapa = ''; caixaSt.busca = ''; desenhar(); }
        else if (b.hasAttribute('data-atualizar')) { b.disabled = true; b.lastChild.textContent = 'Pedindo…'; await R.atraso(500); caixaSt.mensagem = 'Atualização pedida. A lista muda sozinha quando a leitura terminar.'; novosAtuais = desenhar(); }
        else if (b.hasAttribute('data-mudancas')) abrirMudancas(novosAtuais, () => (novosAtuais = desenhar()));
      });
    },
  };
  function abrirMudancas(novos, depois) {
    const camada = document.getElementById('camada');
    const lista = novos.slice();
    camada.innerHTML = `<div class="scrim" data-fundo><section class="drawer" role="dialog" aria-modal="true" aria-labelledby="caixa-mudancas-titulo">
      <header class="d-head"><div><span class="eyebrow">Minha caixa</span><h2 id="caixa-mudancas-titulo" style="margin-top: 4px">O que chegou para você</h2><p>Requerimentos que entraram na sua caixa desde a sua última visita.</p></div><button type="button" class="icon-btn" aria-label="Fechar" data-fechar>${ic('close')}</button></header>
      <div class="d-body"><ul class="caixa-mudancas" aria-label="Requerimentos que chegaram">${lista.map((a) => `<li><a href="#/consulta/requerimentos/${a.id}" data-fechar-link><b>${h(a.numero)}</b><span class="caixa-interessado">${h(a.interessado)}</span><span class="caixa-meta">${h(a.tipo)} · ${h(a.etapa)} · há ${R.textoDosDias(a.dias)}</span></a><span class="tag gray caixa-origem">${h(a.origem)}</span></li>`).join('')}</ul></div>
      <footer class="d-foot"><button type="button" class="btn quiet" data-fechar>Fechar</button></footer></section></div>`;
    lista.forEach((a) => M.vistos.add(a.id));
    M.registrar('CAIXA', 'Caixa do analista', null, { detalhe: `${lista.length} aviso(s) visto(s)` });
    const fechar = () => { camada.innerHTML = ''; document.removeEventListener('keydown', esc); depois(); };
    const esc = (e) => e.key === 'Escape' && fechar();
    document.addEventListener('keydown', esc);
    camada.onclick = (e) => { if (e.target.hasAttribute('data-fundo') || e.target.closest('[data-fechar]')) fechar(); else if (e.target.closest('[data-fechar-link]')) { camada.innerHTML = ''; document.removeEventListener('keydown', esc); } };
    camada.querySelector('[data-fechar]').focus();
  }

  // ================================================================== Painel (Gestor)
  const pst = { tabela: { serie: false, fila: false, carga: false }, modo: 'ano', ano: 2026, deMes: 0, deAno: 2025, ateMes: 10, ateAno: 2026, gerado: '2026-11-26T09:30', proxima: '2026-11-26T10:00', mensagem: '' };

  function cabecalhoComAbas(ativa) {
    return `<div class="dash-headline com-abas">
      <span class="eyebrow">Visão de conjunto</span>
      <nav class="abas-titulo" aria-label="Visões do painel">
        <a href="#/painel"${ativa === 'painel' ? ' aria-current="page"' : ''}>Painel</a>
        <a href="#/painel/caixas"${ativa === 'caixas' ? ' aria-current="page"' : ''}>Caixas dos analistas</a>
      </nav>
      <p>${ativa === 'painel' ? 'Protocolados e concluídos, fila por etapa e carga por responsável.' : 'Os processos na caixa de cada analista, por etapa, e há quantos dias cada um está parado.'}</p>
      <div class="tags"><span class="tag gray">${ic('calendar')}Ano de 2026</span><span class="tag gray">${ic('clock')}Instantâneo em memória</span></div>
    </div>`;
  }
  R.cabecalhoComAbas = cabecalhoComAbas;

  /** Meses do período escolhido: [{ano, mes, prot, conc}]. */
  function mesesDoPeriodo() {
    const lista = [];
    if (pst.modo === 'ano') {
      const s = M.serieDoAno(pst.ano);
      for (let m = 0; m < 12; m++) lista.push({ ano: pst.ano, mes: m, prot: s[m][0], conc: s[m][1] });
      return lista;
    }
    let a = pst.deAno, m = pst.deMes;
    const fim = pst.ateAno * 12 + pst.ateMes;
    while (a * 12 + m <= fim) {
      const s = M.serieDoAno(a);
      lista.push({ ano: a, mes: m, prot: s[m][0], conc: s[m][1] });
      m += 1; if (m === 12) { m = 0; a += 1; }
    }
    return lista;
  }
  const VB = { largura: 720, altura: 290, esquerda: 44, direita: 8, topo: 24, base: 32 };
  function graficoSerie() {
    const meses = mesesDoPeriodo();
    const cruza = new Set(meses.map((x) => x.ano)).size > 1;
    const nome = (x) => (cruza ? `${R.MESES[x.mes]}/${String(x.ano).slice(2)}` : R.MESES[x.mes]);
    const n = meses.length;
    const totP = meses.reduce((s, x) => s + x.prot, 0), totC = meses.reduce((s, x) => s + x.conc, 0);
    const desc = pst.modo === 'ano' ? `Requerimentos protocolados em ${pst.ano}.` : `Requerimentos protocolados de ${R.MESES[pst.deMes]}/${pst.deAno} a ${R.MESES[pst.ateMes]}/${pst.ateAno}.`;
    const opt = (v, rot, atual) => `<option value="${v}"${String(v) === String(atual) ? ' selected' : ''}>${rot}</option>`;
    const filtro = `<div class="periodo" role="group" aria-label="Período do gráfico">
      <label class="campo-rotulado"><span>Período</span><select id="per-modo">${opt('ano', 'Ano inteiro', pst.modo)}${opt('periodo', 'De um mês a outro', pst.modo)}</select></label>
      ${pst.modo === 'ano'
        ? `<label class="campo-rotulado"><span>Ano</span><select id="per-ano">${M.ANOS.map((a) => opt(a, a, pst.ano)).join('')}</select></label>`
        : `<label class="campo-rotulado"><span>Mês inicial</span><select id="per-de-mes">${R.MESES_LONGOS.map((m, i) => opt(i, m, pst.deMes)).join('')}</select></label>
           <label class="campo-rotulado"><span>Ano inicial</span><select id="per-de-ano">${M.ANOS.map((a) => opt(a, a, pst.deAno)).join('')}</select></label>
           <label class="campo-rotulado"><span>Mês final</span><select id="per-ate-mes">${R.MESES_LONGOS.map((m, i) => opt(i, m, pst.ateMes)).join('')}</select></label>
           <label class="campo-rotulado"><span>Ano final</span><select id="per-ate-ano">${M.ANOS.map((a) => opt(a, a, pst.ateAno)).join('')}</select></label>`}
      <span class="periodo-resumo" role="status">${n} ${n === 1 ? 'mês' : 'meses'} · ${totP} protocolados · ${totC} concluídos</span>
    </div>`;
    let corpo;
    if (!n) corpo = '<p class="painel-selo aviso" role="status">' + ic('alert') + '<span>O mês inicial vem depois do mês final. Ajuste o período.</span></p>';
    else if (!pst.tabela.serie) {
      const util = VB.altura - VB.topo - VB.base;
      const grupo = (VB.largura - VB.esquerda - VB.direita) / n;
      const larg = Math.max(2, Math.min(20, grupo / 2 - 3));
      const max = Math.max(1, ...meses.flatMap((x) => [x.prot, x.conc]));
      const mostraValor = n <= 18;
      const passoRotulo = n <= 18 ? 1 : n <= 30 ? 2 : 3;
      let barras = '';
      meses.forEach((x, i) => {
        [[x.prot, 'protocolados', 0], [x.conc, 'concluidos', 1]].forEach(([v, serie, lado]) => {
          const alt = (v / max) * util;
          const bx = VB.esquerda + grupo * i + grupo / 2 - larg - 1 + lado * (larg + 2);
          const by = VB.altura - VB.base - alt;
          barras += `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${larg.toFixed(2)}" height="${alt.toFixed(2)}" class="barra ${serie}"${serie === 'concluidos' ? ' fill="url(#hachura-painel)"' : ''}><title>${nome(x)}: ${v} ${serie === 'concluidos' ? 'concluídos' : 'protocolados'}</title></rect>`;
          if (mostraValor) barras += `<text class="valor" x="${(bx + larg / 2).toFixed(2)}" y="${(by - 3).toFixed(2)}" text-anchor="middle">${v}</text>`;
        });
        if (i % passoRotulo === 0) barras += `<text class="eixo-texto mes" x="${(VB.esquerda + grupo * i + grupo / 2).toFixed(2)}" y="${VB.altura - 10}" text-anchor="middle"${n > 18 ? ' style="font-size:10px"' : ''}>${nome(x)}</text>`;
      });
      corpo = `<div class="painel-legenda"><span><i class="amostra protocolados"></i>Protocolados (barra cheia, à esquerda)</span><span><i class="amostra concluidos"></i>Concluídos (mês aproximado) (barra listrada, à direita)</span></div>
        <svg class="painel-svg" viewBox="0 0 ${VB.largura} ${VB.altura}" role="img" aria-label="Protocolados e concluídos por mês, ${h(desc)} ${totP} protocolados e ${totC} concluídos (mês aproximado)." preserveAspectRatio="xMidYMid meet">
          <defs><pattern id="hachura-painel" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="hachura-fundo"/><rect width="2.5" height="6" class="hachura-traco"/></pattern></defs>
          <line class="eixo" x1="${VB.esquerda}" x2="${VB.largura - VB.direita}" y1="${VB.altura - VB.base}" y2="${VB.altura - VB.base}"/>
          <text class="eixo-texto" x="${VB.esquerda - 6}" y="${VB.altura - VB.base}" text-anchor="end">0</text>
          <text class="eixo-texto" x="${VB.esquerda - 6}" y="${VB.topo + 4}" text-anchor="end">${max}</text>
          <line class="grade" x1="${VB.esquerda}" x2="${VB.largura - VB.direita}" y1="${VB.topo}" y2="${VB.topo}"/>
          ${barras}
        </svg>`;
    } else {
      corpo = `<div class="tabela-rolavel"><table class="painel-tabela"><caption class="sr-only">Protocolados e concluídos por mês</caption>
        <thead><tr><th scope="col">Mês</th><th scope="col" class="num">Protocolados</th><th scope="col" class="num">Concluídos (mês aproximado)</th></tr></thead>
        <tbody>${meses.map((x) => `<tr><th scope="row">${cruza ? `${R.MESES_LONGOS[x.mes]} de ${x.ano}` : R.MESES[x.mes]}</th><td class="num">${x.prot}</td><td class="num">${x.conc}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Total</th><td class="num">${totP}</td><td class="num">${totC}</td></tr></tfoot></table></div>`;
    }
    return `<div class="dash-sec-head"><div><h2 id="g1-titulo">${ic('calendar')}Protocolados × concluídos por mês</h2><p>${h(desc)}</p></div>
        <button type="button" class="btn sm quiet" data-tabela="serie" aria-pressed="${pst.tabela.serie}">${pst.tabela.serie ? 'Ver como gráfico' : 'Ver como tabela'}</button></div>
      ${filtro}${corpo}
      <p class="nota-historico">Protocolados: pelo mês da data de protocolo. Concluídos: pelo mês da última alteração do requerimento, por isso o mês é aproximado (não é o instante da conclusão). Os concluídos são sempre parte dos protocolados do ano.</p>`;
  }

  const CENTRO = 100, RAIO = 90;
  const ponto = (ang) => `${(CENTRO + RAIO * Math.sin(ang)).toFixed(2)} ${(CENTRO - RAIO * Math.cos(ang)).toFixed(2)}`;
  function graficoFila() {
    const fila = M.fila();
    const soma = fila.reduce((s, f) => s + f.total, 0);
    let acc = 0;
    const fatias = fila.map((f, i) => {
      const fr = soma ? f.total / soma : 0;
      const ini = acc * 2 * Math.PI; acc += fr; const fim = acc * 2 * Math.PI;
      const caminho = f.total > 0 && fr < 1 ? `M ${CENTRO} ${CENTRO} L ${ponto(ini)} A ${RAIO} ${RAIO} 0 ${fr > 0.5 ? 1 : 0} 1 ${ponto(fim)} Z` : '';
      return { ...f, i, pct: Math.round(fr * 1000) / 10, caminho, cor: 'cor-' + (i % 8) };
    });
    const pct = (v) => v.toFixed(1).replace('.', ',') + '%';
    const maior = [...fila].sort((a, b) => b.total - a.total)[0];
    const corpo = !pst.tabela.fila
      ? `<div class="pizza"><svg class="pizza-svg" viewBox="0 0 200 200" role="img" aria-label="Fila por etapa, em pizza: ${soma} requerimentos na fila. Maior fila: ${h(maior.rotulo)}, com ${maior.total}. A legenda e a tabela trazem todos os números." preserveAspectRatio="xMidYMid meet">
          ${fatias.filter((f) => f.caminho).map((f) => `<path d="${f.caminho}" class="fatia ${f.cor}" data-fatia="${f.i}"><title>${h(f.rotulo)}: ${f.total} (${pct(f.pct)})</title></path>`).join('')}</svg>
          <ul class="pizza-legenda" aria-label="Legenda da fila por etapa: etapa, requerimentos e participação no total da fila">
          ${fatias.map((f) => `<li tabindex="0" data-fatia="${f.i}" class="${f.total === 0 ? 'zerada' : ''}"><i class="amostra-fatia ${f.cor}" aria-hidden="true"></i><span class="rotulo">${h(f.rotulo)}</span><strong class="valor">${f.total}</strong><span class="percentual">${pct(f.pct)}</span></li>`).join('')}</ul></div>`
      : `<div class="tabela-rolavel"><table class="painel-tabela"><caption class="sr-only">Fila por etapa</caption><thead><tr><th scope="col">Etapa</th><th scope="col" class="num">Requerimentos</th><th scope="col" class="num">%</th></tr></thead>
          <tbody>${fatias.map((f) => `<tr><th scope="row">${h(f.rotulo)}</th><td class="num">${f.total}</td><td class="num">${pct(f.pct)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><th scope="row">Total na fila</th><td class="num">${soma}</td><td class="num">100,0%</td></tr></tfoot></table></div>`;
    return `<div class="dash-sec-head"><div><h2 id="g2-titulo">${ic('flow')}Fila por etapa</h2><p>${soma} requerimentos da Outorga na fila agora, na ordem do fluxo.</p></div>
        <button type="button" class="btn sm quiet" data-tabela="fila" aria-pressed="${pst.tabela.fila}">${pst.tabela.fila ? 'Ver como gráfico' : 'Ver como tabela'}</button></div>
      ${corpo}
      <p class="nota-historico">Percentual = parte de cada etapa no total da fila (${soma} requerimentos em andamento). Cada requerimento conta uma vez, na etapa em que está.</p>`;
  }

  const ICONE_TIPO = { SERVIDOR: 'user', AREA: 'building', OUTROS: 'layers' };
  function graficoCarga() {
    const linhas = M.carga();
    const max = Math.max(1, ...linhas.map((l) => l.total));
    const corpo = !pst.tabela.carga
      ? `<div class="barras-h" role="img" aria-label="Carga por responsável: ${linhas.length} linhas. Maior carga: ${h(linhas[0].rotulo)}, com ${linhas[0].total}.">
          ${linhas.map((c) => `<div class="barra-h${c.chave ? ' clicavel' : ''}${c.tipo !== 'SERVIDOR' ? ' sem-nome' : ''}"${c.chave ? ` data-resp="${c.chave}" title="Abrir a caixa de ${h(c.rotulo)}"` : ''}>
            <span class="rotulo">${ic(ICONE_TIPO[c.tipo])}${h(c.rotulo)}</span><span class="trilho"><span class="enchimento" style="width:${Math.round((c.total / max) * 1000) / 10}%"></span></span><span class="valor">${c.total}</span></div>`).join('')}</div>`
      : `<div class="tabela-rolavel"><table class="painel-tabela"><caption class="sr-only">Carga por responsável</caption><thead><tr><th scope="col">Responsável</th><th scope="col">Tipo</th><th scope="col" class="num">Requerimentos</th><th scope="col">Caixa</th></tr></thead>
          <tbody>${linhas.map((c) => `<tr><th scope="row">${h(c.rotulo)}</th><td>${{ SERVIDOR: 'Servidor', AREA: 'Área', OUTROS: 'Outros' }[c.tipo]}</td><td class="num">${c.total}</td><td>${c.chave ? `<a class="btn sm quiet" href="#/painel/caixas?resp=${c.chave}" aria-label="Ver a caixa de ${h(c.rotulo)}">Ver caixa</a>` : '—'}</td></tr>`).join('')}</tbody></table></div>`;
    return `<div class="dash-sec-head"><div><h2 id="g3-titulo">${ic('user')}Carga por responsável</h2><p>Requerimentos na etapa atual de cada responsável (15 maiores e o resto agrupado). Clique num nome para abrir a caixa dele.</p></div>
        <div class="painel-acoes"><button type="button" class="btn sm quiet" data-tabela="carga" aria-pressed="${pst.tabela.carga}">${pst.tabela.carga ? 'Ver como gráfico' : 'Ver como tabela'}</button></div></div>
      ${corpo}
      <p class="nota-historico">Mostra só o nome do responsável. Os requerimentos que estão com o interessado (pagamento ou correção) não entram nesta carga.</p>`;
  }

  R.telas.painel = {
    mostrar(main) {
      main.innerHTML = `<section aria-label="Painel do Gestor">
        ${R.quadroTopo({ cabecalho: cabecalhoComAbas('painel') })}
        ${R.folha(`<section aria-label="Situação do painel" class="painel-cabecalho" id="p-cab"></section>
          <section aria-labelledby="g1-titulo" class="painel-grafico" id="p-g1"></section>
          <section aria-labelledby="g2-titulo" class="painel-grafico" id="p-g2"></section>
          <section aria-labelledby="g3-titulo" class="painel-grafico" id="p-g3"></section>`)}
      </section>`;
      const cab = () => (main.querySelector('#p-cab').innerHTML = `<div class="dash-sec-head"><div><h2>${ic('bars')}Ano de 2026 (requerimentos protocolados no ano)</h2><p>Dados de ${R.dataHora(pst.gerado)} · próxima atualização automática por volta de ${R.dataHora(pst.proxima)}</p></div>
          <button type="button" class="btn sm" data-atualizar>${ic('refresh')}Atualizar agora</button></div>${pst.mensagem ? `<p class="painel-mensagem" role="status">${ic('info')}${h(pst.mensagem)}</p>` : ''}`);
      const g1 = () => R.trocarHtml(main.querySelector('#p-g1'), graficoSerie());
      const g2 = () => (main.querySelector('#p-g2').innerHTML = graficoFila());
      const g3 = () => (main.querySelector('#p-g3').innerHTML = graficoCarga());
      cab(); g1(); g2(); g3();
      main.addEventListener('change', (e) => {
        const id = e.target.id;
        const v = e.target.value;
        if (id === 'per-modo') pst.modo = v;
        else if (id === 'per-ano') pst.ano = +v;
        else if (id === 'per-de-mes') pst.deMes = +v;
        else if (id === 'per-de-ano') pst.deAno = +v;
        else if (id === 'per-ate-mes') pst.ateMes = +v;
        else if (id === 'per-ate-ano') pst.ateAno = +v;
        else return;
        g1();
      });
      main.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-tabela], [data-atualizar], [data-resp]');
        if (!b) return;
        if (b.dataset.tabela) { pst.tabela[b.dataset.tabela] = !pst.tabela[b.dataset.tabela]; ({ serie: g1, fila: g2, carga: g3 })[b.dataset.tabela](); }
        else if (b.dataset.resp) R.ir('/painel/caixas?resp=' + b.dataset.resp);
        else if (b.hasAttribute('data-atualizar')) {
          b.disabled = true; b.lastChild.textContent = 'Pedindo…';
          await R.atraso(600);
          pst.mensagem = 'Atualização pedida. Os números mudam sozinhos quando a leitura terminar.'; cab();
          await R.atraso(1400);
          if (!main.isConnected) return;
          pst.gerado = '2026-11-26T09:41'; pst.proxima = '2026-11-26T10:11'; pst.mensagem = ''; cab(); g1(); g2(); g3();
          R.toast.info('Painel atualizado.');
        }
      });
      const destacar = (i) => main.querySelectorAll('#p-g2 [data-fatia]').forEach((el) => el.classList.toggle('destaque', el.dataset.fatia === i));
      main.addEventListener('mouseover', (e) => { const f = e.target.closest('#p-g2 [data-fatia]'); destacar(f ? f.dataset.fatia : null); });
      main.addEventListener('focusin', (e) => { const f = e.target.closest('#p-g2 [data-fatia]'); if (f) destacar(f.dataset.fatia); });
      main.addEventListener('keydown', (e) => { const b = e.target.closest('[data-resp]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.click(); } });
      main.querySelectorAll('[data-resp]').forEach((el) => { el.tabIndex = 0; el.setAttribute('role', 'link'); });
    },
  };

  // ================================================================== Caixas dos analistas (nova aba do Gestor)
  const SITUACOES = [['', 'Todas as situações'], ['novos', 'Recebidos recentemente (até 3 dias)'], ['retorno', 'Com retorno de etapa mais à frente'], ['parados', `Parados há mais de ${M.PARADO_DIAS} dias`]];
  const POR_PAGINA = 15;
  let jaCarregou = false;
  const filtrarItens = (itens, f) => {
    const t = R.normalizar(f.q);
    return itens.filter((i) => (!f.etapa || (f.etapa === 'interessado' ? i.posse === 'COM_INTERESSADO' : String(i.etapaIdx) === f.etapa && i.posse === 'COM_ANALISTA'))
      && (!f.sit || (f.sit === 'novos' ? i.novo : f.sit === 'retorno' ? i.voltou : i.posse === 'COM_ANALISTA' && i.dias > M.PARADO_DIAS))
      && (!t || [i.numero, i.requerimento, i.interessado].some((c) => R.normalizar(c).includes(t))));
  };
  const selos = (i) => `<span class="ca-selos">${i.novo ? '<span class="tag ok">Novo</span>' : ''}${i.voltou ? `<span class="tag amber" title="${h(i.origem)}">${ic('refresh')}Voltou</span>` : ''}${i.posse === 'COM_INTERESSADO' ? '<span class="tag gray">Com o interessado</span>' : ''}${i.posse === 'COM_ANALISTA' && i.dias > M.PARADO_DIAS ? `<span class="tag red">${ic('clock')}Parado</span>` : ''}</span>`;
  const rotuloEtapa = (idx) => M.ETAPAS[idx].rotulo;

  R.telas.caixas = {
    mostrar(main, args, params) {
      const f = { resp: params.resp || '', etapa: params.etapa || '', sit: params.sit || '', q: params.q || '', visao: params.visao || 'barras', ord: params.ord || 'dias', dir: params.dir || 'desc', rord: params.rord || 'comAnalista', rdir: params.rdir || 'desc', pag: +(params.pag || 0) };
      const donos = M.donosDeCaixa();
      const servidores = donos.filter((d) => d.tipo === 'SERVIDOR');
      const areas = donos.filter((d) => d.tipo === 'AREA');
      const etapasPresentes = [...new Set(donos.flatMap((d) => d.itens.filter((i) => i.posse === 'COM_ANALISTA').map((i) => i.etapaIdx)))].sort((a, b) => M.ETAPAS_DA_FILA.indexOf(a) - M.ETAPAS_DA_FILA.indexOf(b));
      main.innerHTML = `<section aria-label="Caixas dos analistas">
        ${R.quadroTopo({ cabecalho: cabecalhoComAbas('caixas') })}
        ${R.folha(`<section aria-label="Filtros das caixas">
            <div class="dash-sec-head"><div><h2>${ic('layers')}Caixas dos analistas</h2><p>Instantâneo de ${R.dataHora('2026-11-26T09:30')}. Os totais "com o analista" são os mesmos das barras da carga por responsável.</p></div></div>
            <div class="ca-filtros">
              <label class="campo-rotulado"><span>Analista</span><select id="ca-resp"><option value="">Todos os analistas e servidores</option>
                <optgroup label="Servidores">${servidores.map((d) => `<option value="${d.chave}"${f.resp === d.chave ? ' selected' : ''}>${h(d.nome)} (${d.itens.length})</option>`).join('')}</optgroup>
                <optgroup label="Áreas">${areas.map((d) => `<option value="${d.chave}"${f.resp === d.chave ? ' selected' : ''}>${h(d.nome)} (${d.itens.length})</option>`).join('')}</optgroup></select></label>
              <label class="campo-rotulado"><span>Etapa</span><select id="ca-etapa"><option value="">Todas as etapas</option>${etapasPresentes.map((e) => `<option value="${e}"${f.etapa === String(e) ? ' selected' : ''}>${h(rotuloEtapa(e))}</option>`).join('')}<option value="interessado"${f.etapa === 'interessado' ? ' selected' : ''}>Com o interessado (correção)</option></select></label>
              <label class="campo-rotulado"><span>Situação</span><select id="ca-sit">${SITUACOES.map(([v, r]) => `<option value="${v}"${f.sit === v ? ' selected' : ''}>${r}</option>`).join('')}</select></label>
              <label class="campo-rotulado"><span>Buscar</span><span class="search">${ic('search')}<input type="search" id="ca-q" aria-label="Buscar por interessado ou número" placeholder="Interessado ou número…" maxlength="100" value="${h(f.q)}"></span></label>
            </div>
          </section>
          <div id="ca-corpo"></div>`)}
      </section>`;
      const corpo = main.querySelector('#ca-corpo');
      const salvar = () => R.substituirHash('/painel/caixas', { resp: f.resp, etapa: f.etapa, sit: f.sit, q: f.q, visao: f.visao === 'barras' ? '' : f.visao, ord: f.ord === 'dias' ? '' : f.ord, dir: f.dir === 'desc' ? '' : f.dir, pag: f.pag || '' });

      function thOrd(campo, rotulo, chaveOrd, chaveDir, num) {
        const on = f[chaveOrd] === campo;
        return `<th class="ordenavel${num ? ' num' : ''}" aria-sort="${on ? (f[chaveDir] === 'asc' ? 'ascending' : 'descending') : 'none'}"><button type="button" data-${chaveOrd}="${campo}">${rotulo}</button></th>`;
      }
      const comparar = (a, b, campo, dir) => {
        const va = a[campo], vb = b[campo];
        const c = typeof va === 'number' ? va - vb : R.normalizar(String(va)).localeCompare(R.normalizar(String(vb)), 'pt-BR', { numeric: true });
        return dir === 'asc' ? c : -c;
      };

      function desenharTodos() {
        const lista = servidores.map((d) => {
          const itens = filtrarItens(d.itens, f);
          const rs = M.resumoDaCaixa(itens);
          return { ...d, itensF: itens, rs, comAnalista: rs.comAnalista, comInteressado: rs.comInteressado, novos: rs.novos, retorno: rs.retorno, parados: rs.parados, antigo: rs.maisAntigo ? rs.maisAntigo.dias : -1 };
        }).filter((d) => d.itensF.length || (!f.etapa && !f.sit && !f.q && /^a\d\d$/.test(d.chave)));
        lista.sort((a, b) => comparar(a, b, f.rord, f.rdir) || a.nome.localeCompare(b.nome, 'pt-BR'));
        const total = lista.reduce((s, d) => s + d.itensF.length, 0);
        if (!total) return `<div class="empty"><span class="tile-icon">${ic('search')}</span><h3>Nenhum processo com esses filtros</h3><p>Troque a etapa, a situação ou a busca.</p><p style="margin-top:12px"><button type="button" class="btn" data-limpar>Limpar filtros</button></p></div>`;
        const resumo = `<section aria-label="Resumo por analista"><div class="dash-sec-head"><div><h2>${ic('user')}Resumo por analista</h2><p>Os mesmos números das barras, por pessoa. Clique num nome para abrir a caixa inteira; clique num título de coluna para ordenar (vale também para a ordem das barras e dos cartões).</p></div></div>
          <div class="table-wrap ca-tabela-wrap"><table class="ca-tabela"><thead><tr>${thOrd('nome', 'Analista', 'rord', 'rdir')}${thOrd('comAnalista', 'Com o analista', 'rord', 'rdir', 1)}${thOrd('comInteressado', 'Com o interessado', 'rord', 'rdir', 1)}${thOrd('novos', 'Novos', 'rord', 'rdir', 1)}${thOrd('retorno', 'Com retorno', 'rord', 'rdir', 1)}${thOrd('parados', `Parados &gt; ${M.PARADO_DIAS} dias`, 'rord', 'rdir', 1)}${thOrd('antigo', 'Mais antigo', 'rord', 'rdir', 1)}</tr></thead>
          <tbody>${lista.map((d) => `<tr><td><button type="button" class="ca-nome-link" data-abrir="${d.chave}">${h(d.nome)}</button><span class="cell-sub">${h(d.papel)}</span></td><td class="num">${d.comAnalista}</td><td class="num">${d.comInteressado}</td><td class="num">${d.novos}</td><td class="num">${d.retorno}</td><td class="num">${d.parados}</td><td class="num">${d.rs.maisAntigo ? `<span class="dias-parado${d.antigo > M.PARADO_DIAS ? ' alto' : ''}">${R.textoDosDias(d.antigo)}</span><span class="cell-sub">${h(d.rs.maisAntigo.numero)}</span>` : '—'}</td></tr>`).join('')}</tbody></table></div></section>`;
        const alternar = `<div class="ca-barra-acoes"><div class="seg" role="group" aria-label="Forma de ver"><button type="button" data-visao="barras" aria-pressed="${f.visao === 'barras'}" class="${f.visao === 'barras' ? 'on' : ''}">${ic('bars')} Barras</button><button type="button" data-visao="caixas" aria-pressed="${f.visao === 'caixas'}" class="${f.visao === 'caixas' ? 'on' : ''}">${ic('layers')} Caixas</button></div>
          <span class="ca-contagem muted">${total} processos em ${lista.length} ${lista.length === 1 ? 'caixa' : 'caixas'} · clique numa barra ou num cartão para abrir a caixa inteira</span></div>`;
        let vis;
        if (f.visao === 'barras') {
          const etapas = [...new Set(lista.flatMap((d) => d.itensF.filter((i) => i.posse === 'COM_ANALISTA').map((i) => i.etapaIdx)))].sort((a, b) => M.ETAPAS_DA_FILA.indexOf(a) - M.ETAPAS_DA_FILA.indexOf(b));
          const temInt = lista.some((d) => d.comInteressado);
          const max = Math.max(1, ...lista.map((d) => d.itensF.length));
          vis = `<div class="painel-legenda" style="margin-bottom:10px">${etapas.map((e) => `<span><i class="amostra-fatia ${corDaEtapa(e)}"></i>${h(rotuloEtapa(e))}</span>`).join('')}${temInt ? '<span><i class="amostra-fatia com-interessado"></i>Com o interessado (correção)</span>' : ''}</div>
            <div class="empilhadas" role="list" aria-label="Processos por analista, empilhados por etapa">${lista.map((d) => {
              const partes = etapas.map((e) => [e, d.itensF.filter((i) => i.posse === 'COM_ANALISTA' && i.etapaIdx === e).length]).filter(([, n]) => n);
              const resumo = partes.map(([e, n]) => `${rotuloEtapa(e)}: ${n}`).concat(d.comInteressado ? [`com o interessado: ${d.comInteressado}`] : []).join('; ');
              return `<button type="button" class="empilhada" role="listitem" data-abrir="${d.chave}" aria-label="${h(d.nome)}: ${d.itensF.length} processos (${h(resumo)}). Abrir a caixa." title="${h(resumo)}">
                <span class="rotulo">${ic('user')}${h(d.nome)}</span>
                <span class="trilho"><span style="display:flex;width:${(d.itensF.length / max) * 100}%">${partes.map(([e, n]) => `<span class="parte ${corDaEtapa(e)}" style="flex:${n}"></span>`).join('')}${d.comInteressado ? `<span class="parte com-interessado" style="flex:${d.comInteressado}"></span>` : ''}</span></span>
                <span class="valor">${d.itensF.length}</span></button>`;
            }).join('')}</div>
            <p class="nota-historico" style="margin-top:10px">Cada barra é a caixa inteira de uma pessoa: o que está com ela, por etapa, e o que ela mandou para correção e está com o interessado (listrado).</p>`;
        } else {
          vis = `<div class="ca-cartoes">${lista.filter((d) => d.itensF.length).map((d) => cartao(d, d.itensF, 4)).join('')}</div>`;
        }
        return `<section aria-label="Visão das caixas" style="margin-bottom:26px">${alternar}${vis}</section>` + resumo;
      }

      function cartao(d, itens, limite) {
        const rs = M.resumoDaCaixa(itens);
        const grupos = [...new Set(itens.map((i) => (i.posse === 'COM_INTERESSADO' ? 'int' : i.etapaIdx)))].sort((a, b) => (a === 'int' ? 99 : M.ETAPAS_DA_FILA.indexOf(a)) - (b === 'int' ? 99 : M.ETAPAS_DA_FILA.indexOf(b)));
        return `<article class="ca-cartao" aria-label="Caixa de ${h(d.nome)}">
          <header><span class="tile-icon">${ic(d.tipo === 'AREA' ? 'building' : 'user')}</span><h3>${h(d.nome)}<span class="cell-sub">${h(d.papel)}</span></h3><span class="ca-total" title="Total na caixa">${itens.length}</span></header>
          <div class="ca-tags">${rs.novos ? `<span class="tag ok">${rs.novos} ${rs.novos === 1 ? 'novo' : 'novos'}</span>` : ''}${rs.retorno ? `<span class="tag amber">${rs.retorno} com retorno</span>` : ''}${rs.parados ? `<span class="tag red">${rs.parados} parados &gt; ${M.PARADO_DIAS} dias</span>` : ''}${rs.comInteressado ? `<span class="tag gray">${rs.comInteressado} com o interessado</span>` : ''}</div>
          ${grupos.map((g) => {
            const doGrupo = itens.filter((i) => (g === 'int' ? i.posse === 'COM_INTERESSADO' : i.posse === 'COM_ANALISTA' && i.etapaIdx === g)).sort((a, b) => b.dias - a.dias);
            const mostra = limite ? doGrupo.slice(0, limite) : doGrupo;
            return `<div class="ca-grupo"><p class="ca-grupo-titulo"><span>${g === 'int' ? 'Com o interessado (correção)' : h(rotuloEtapa(g))}</span><span>${doGrupo.length}</span></p>
              <ul class="ca-itens">${mostra.map((i) => `<li><a class="ca-num-link" href="#/consulta/requerimentos/${i.id}">${h(i.numero)}</a><span class="ca-int" title="${h(i.interessado)}">${h(i.interessado)}${i.novo ? ' · <b>novo</b>' : ''}${i.voltou ? ' · <b>voltou</b>' : ''}</span><span class="ca-dias${i.posse === 'COM_ANALISTA' && i.dias > M.PARADO_DIAS ? ' alto' : ''}">${R.textoDosDias(i.dias)}</span></li>`).join('')}</ul>
              ${limite && doGrupo.length > limite ? `<span class="muted" style="font-size:12px">e mais ${doGrupo.length - limite}</span>` : ''}</div>`;
          }).join('')}
          ${limite ? `<button type="button" class="btn sm ca-mais" data-abrir="${d.chave}">Ver a caixa inteira (${itens.length})${ic('arrow')}</button>` : ''}
        </article>`;
      }

      function desenharUm() {
        const d = donos.find((x) => x.chave === f.resp);
        if (!d) { f.resp = ''; return desenharTodos(); }
        const itens = filtrarItens(d.itens, f).map((i) => ({ ...i, etapaTxt: i.posse === 'COM_INTERESSADO' ? 'Com o interessado · ' + i.etapa : i.etapa }));
        const rs = M.resumoDaCaixa(itens);
        const campo = { numero: 'numero', interessado: 'interessado', etapa: 'etapaTxt', protocolo: 'protocolo', dias: 'dias' }[f.ord] || 'dias';
        itens.sort((a, b) => comparar(a, b, campo, f.dir) || a.numero.localeCompare(b.numero));
        const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
        f.pag = Math.min(f.pag, paginas - 1);
        const fatia = itens.slice(f.pag * POR_PAGINA, (f.pag + 1) * POR_PAGINA);
        const porEtapa = [...new Set(itens.map((i) => (i.posse === 'COM_INTERESSADO' ? 'int' : i.etapaIdx)))];
        const tile = (n, rot, extra = '') => `<div class="caixa-numero"${extra}><b>${n}</b><span>${rot}</span></div>`;
        return `<section aria-label="Caixa de ${h(d.nome)}">
          <div class="dash-sec-head"><div><h2>${ic(d.tipo === 'AREA' ? 'building' : 'user')}Caixa de ${h(d.nome)}</h2><p>${h(d.papel)} · ${d.itens.length} processos na caixa${itens.length !== d.itens.length ? ` · ${itens.length} com os filtros` : ''}</p></div>
            <button type="button" class="btn sm" data-abrir="">${ic('left')}Todos os analistas</button></div>
          <div class="caixa-resumo">${tile(rs.total, 'Total na caixa')}${tile(rs.comAnalista, 'Com o analista (total da barra)')}${tile(rs.comInteressado, 'Com o interessado (correção)')}${tile(rs.novos, 'Recebidos recentemente')}${tile(rs.retorno, 'Com retorno')}${tile(rs.parados, `Parados há mais de ${M.PARADO_DIAS} dias`)}
            ${tile(rs.maisAntigo ? R.textoDosDias(rs.maisAntigo.dias) : '—', rs.maisAntigo ? `Mais antigo na etapa: ${h(rs.maisAntigo.numero)}` : 'Mais antigo na etapa')}</div>
          ${itens.length ? `<div class="empilhada" style="cursor:default;margin-bottom:6px" aria-hidden="true"><span class="rotulo">${ic('bars')}Por etapa</span><span class="trilho">${porEtapa.map((g) => { const n = itens.filter((i) => (g === 'int' ? i.posse === 'COM_INTERESSADO' : i.posse === 'COM_ANALISTA' && i.etapaIdx === g)).length; return `<span class="parte ${g === 'int' ? 'com-interessado' : corDaEtapa(g)}" style="flex:${n}"></span>`; }).join('')}</span><span class="valor">${itens.length}</span></div>
            <div class="painel-legenda" style="margin-bottom:14px">${porEtapa.map((g) => `<span><i class="amostra-fatia ${g === 'int' ? 'com-interessado' : corDaEtapa(g)}"></i>${g === 'int' ? 'Com o interessado (correção)' : h(rotuloEtapa(g))}: ${itens.filter((i) => (g === 'int' ? i.posse === 'COM_INTERESSADO' : i.posse === 'COM_ANALISTA' && i.etapaIdx === g)).length}</span>`).join('')}</div>
            <div class="table-wrap ca-tabela-wrap"><table class="ca-tabela"><thead><tr>${thOrd('numero', 'Número', 'ord', 'dir')}${thOrd('interessado', 'Interessado', 'ord', 'dir')}${thOrd('etapa', 'Etapa atual', 'ord', 'dir')}${thOrd('protocolo', 'Protocolo', 'ord', 'dir')}${thOrd('dias', 'Dias parado na etapa', 'ord', 'dir', 1)}<th>Situação</th></tr></thead>
              <tbody>${fatia.map((i) => `<tr><td class="nowrap"><a class="ca-num-link" href="#/consulta/requerimentos/${i.id}">${h(i.numero)}</a><span class="cell-sub">req. ${h(i.requerimento)}</span></td><td class="interessado-nome">${h(i.interessado)}</td>
                <td>${h(i.etapa)}${i.voltou ? `<span class="cell-sub">Voltou: ${h(i.origem)}</span>` : i.posse === 'COM_INTERESSADO' ? '<span class="cell-sub">Com o interessado</span>' : ''}</td>
                <td class="nowrap">${R.data(i.protocolo)}</td><td class="num"><span class="dias-parado${i.posse === 'COM_ANALISTA' && i.dias > M.PARADO_DIAS ? ' alto' : ''}">${i.dias}</span><span class="cell-sub">desde ${R.data(i.desde)}</span></td><td>${selos(i)}</td></tr>`).join('')}</tbody></table></div>
            <nav class="pager" aria-label="Paginação da caixa"><span>Exibindo ${f.pag * POR_PAGINA + 1} a ${f.pag * POR_PAGINA + fatia.length} de ${itens.length} · página ${f.pag + 1} de ${paginas}</span>${paginas > 1 ? `<span class="row"><button type="button" class="btn sm" data-pag="${f.pag - 1}" ${f.pag === 0 ? 'disabled' : ''}>Anterior</button><button type="button" class="btn sm" data-pag="${f.pag + 1}" ${f.pag + 1 >= paginas ? 'disabled' : ''}>Próxima</button></span>` : ''}</nav>`
          : `<div class="empty"><span class="tile-icon">${ic('search')}</span><h3>${d.itens.length ? 'Nenhum processo desta caixa com esses filtros' : 'Caixa vazia'}</h3><p>${d.itens.length ? 'Troque a etapa, a situação ou a busca.' : 'Nada está com esta pessoa agora.'}</p>${d.itens.length ? '<p style="margin-top:12px"><button type="button" class="btn" data-limpar>Limpar filtros</button></p>' : ''}</div>`}
        </section>`;
      }

      const desenhar = () => { salvar(); R.trocarHtml(corpo, f.resp ? desenharUm() : desenharTodos()); };
      if (!jaCarregou) {
        corpo.innerHTML = `<div class="ca-esqueleto" role="status"><span class="sr-only">Carregando as caixas…</span><span class="osso grande"></span><span class="osso"></span><span class="osso curto"></span><span class="osso"></span></div>`;
        setTimeout(() => { jaCarregou = true; if (main.isConnected) desenhar(); }, 380);
      } else desenhar();

      main.addEventListener('change', (e) => {
        const mapa = { 'ca-resp': 'resp', 'ca-etapa': 'etapa', 'ca-sit': 'sit' };
        if (!mapa[e.target.id]) return;
        f[mapa[e.target.id]] = e.target.value; f.pag = 0; desenhar();
      });
      main.addEventListener('input', (e) => { if (e.target.id === 'ca-q') { f.q = e.target.value; f.pag = 0; desenhar(); } });
      main.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || !corpo.contains(b)) return;
        if (b.dataset.abrir !== undefined) { f.resp = b.dataset.abrir; f.pag = 0; main.querySelector('#ca-resp').value = f.resp; desenhar(); main.querySelector('#ca-corpo').scrollIntoView({ block: 'start', behavior: 'instant' }); }
        else if (b.dataset.visao) { f.visao = b.dataset.visao; desenhar(); }
        else if (b.dataset.ord) { f.dir = f.ord === b.dataset.ord ? (f.dir === 'asc' ? 'desc' : 'asc') : b.dataset.ord === 'dias' ? 'desc' : 'asc'; f.ord = b.dataset.ord; desenhar(); }
        else if (b.dataset.rord) { f.rdir = f.rord === b.dataset.rord ? (f.rdir === 'asc' ? 'desc' : 'asc') : b.dataset.rord === 'nome' ? 'asc' : 'desc'; f.rord = b.dataset.rord; desenhar(); }
        else if (b.dataset.pag !== undefined) { f.pag = +b.dataset.pag; desenhar(); }
        else if (b.hasAttribute('data-limpar')) { f.etapa = ''; f.sit = ''; f.q = ''; main.querySelector('#ca-etapa').value = ''; main.querySelector('#ca-sit').value = ''; main.querySelector('#ca-q').value = ''; desenhar(); }
      });
    },
  };

  R.rota(/^\/caixa$/, R.telas.caixa, { titulo: 'Minha caixa', permissao: 'verCaixa' });
  R.rota(/^\/painel$/, R.telas.painel, { titulo: 'Painel', permissao: 'verPainel' });
  R.rota(/^\/painel\/caixas$/, R.telas.caixas, { titulo: 'Caixas dos analistas · Painel', permissao: 'verPainel' });
})();
