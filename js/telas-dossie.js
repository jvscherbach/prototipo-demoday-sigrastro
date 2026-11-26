/*
 * Geração do dossiê (acompanhamento-dossie.service, gaveta-dossie.component, indicador-dossie.component), Dossiês
 * gerados, Auditoria de documentos e Minha conta. O servidor é simulado com atrasos curtos e fixos.
 */
(function () {
  'use strict';
  const R = window.R;
  const M = R.M;
  const h = R.h;
  const ic = R.icone;
  const PDF = 'assets/dossie-demonstracao.pdf';

  // ------------------------------------------------------------------ dossiês da sessão (pré-carregados, fixos)
  const porProc = (p) => M.lista.find((r) => r.processo === p);
  const outroDe = (n) => M.naFila[n];
  function semear() {
    const L = [];
    const add = (r, situacao, criado, docs, listados, extra = {}) => r && L.push({
      id: 'D' + (L.length + 1), rid: r.id, processo: r.processo, situacao, criadoEm: criado, expiraEm: R.isoDe(R.ms(criado) + 3600000),
      documentos: docs, listados, falhas: extra.falhas || 0, tamanho: extra.tamanho || null, geradoPor: extra.por, mensagem: extra.mensagem || null,
      temArquivo: situacao === 'CONCLUIDO', operador: !!extra.operador,
    });
    add(porProc('9101/2026'), 'CONCLUIDO', '2026-11-26T09:22', 9, 9, { tamanho: 1887436, por: 'gestor.demo' });
    add(outroDe(40), 'BAIXADO', '2026-11-26T08:51', 7, 8, { tamanho: 1320000, por: 'gestor.demo' });
    add(outroDe(75), 'PENDENTE_DECISAO', '2026-11-26T08:37', 6, 7, { falhas: 1, por: 'analista.buriti' });
    add(outroDe(120), 'FALHA', '2026-11-26T08:12', 0, 5, { por: 'analista.aurora', mensagem: 'O arquivo de origem não pôde ser lido.' });
    add(outroDe(160), 'EXPIRADO', '2026-11-25T16:10', 8, 8, { tamanho: 2200000, por: 'revisora.cagaita' });
    add(outroDe(200), 'CANCELADO', '2026-11-25T14:02', 0, 6, { por: 'gestor.demo' });
    add(porProc('9104/2026'), 'CONCLUIDO', '2026-11-26T09:05', 8, 9, { tamanho: 1540000, por: 'interessado.exemplo', operador: true });
    add(M.lista.find((r) => r.doOperador && r.ano === 2025), 'EXPIRADO', '2026-11-20T10:30', 6, 6, { tamanho: 980000, por: 'interessado.exemplo', operador: true });
    return L;
  }
  R.dossies = semear();
  let seq = 0;

  // ------------------------------------------------------------------ serviço de acompanhamento
  const ROTULO_ITEM = { AGUARDANDO: 'Aguardando', OBTENDO: 'Obtendo arquivo…', OK: 'Obtido', FALHA: 'Falhou', REMOVIDO: 'Removido' };
  const ICONE_ITEM = { AGUARDANDO: 'clock', OBTENDO: 'refresh', OK: 'check', FALHA: 'alert', REMOVIDO: 'close' };
  const CLASSE_ITEM = { AGUARDANDO: '', OBTENDO: 'run', OK: 'ok', FALHA: 'err', REMOVIDO: 'off' };
  const TITULO = { AGUARDANDO: 'Gerando dossiê', OBTENDO: 'Gerando dossiê', MONTANDO: 'Gerando dossiê', CONCLUIDO: 'Dossiê pronto', CANCELADO: 'Geração cancelada' };
  const ROTULO_STATUS = { AGUARDANDO: 'Na fila', OBTENDO: 'Obtendo documentos', MONTANDO: 'Montando o PDF', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado' };
  const S = { ativo: false, aberta: false, status: null, itens: [], r: null, registro: null, baixado: false, previa: false, gen: 0 };
  const emAndamento = () => ['AGUARDANDO', 'OBTENDO', 'MONTANDO'].includes(S.status);
  const processados = () => S.itens.filter((i) => i.situacao === 'OK').length;
  const percentual = () => (S.status === 'CONCLUIDO' ? 100 : S.status === 'MONTANDO' ? 92 : Math.round((processados() / Math.max(1, S.itens.length)) * 85));

  R.dossie = {
    encerrar() { S.gen++; Object.assign(S, { ativo: false, aberta: false, status: null, itens: [], previa: false }); desenharGaveta(); R.dossie.desenharIndicador(); },
    desenharIndicador() {
      const el = document.getElementById('indicador-dossie');
      if (!el) return;
      if (!S.ativo) { el.innerHTML = ''; return; }
      let tipo = 'andamento', texto, pct = percentual();
      if (S.status === 'CONCLUIDO') { tipo = 'pronto'; texto = 'Dossiê pronto'; }
      else if (S.status === 'CANCELADO') { tipo = 'encerrado'; texto = 'Geração cancelada'; pct = null; }
      else texto = `${S.status === 'MONTANDO' ? 'Montando o PDF…' : 'Gerando dossiê…'} ${processados()} de ${S.itens.length}`;
      el.innerHTML = `<div class="ind-dossie" data-tipo="${tipo}" role="status"><button type="button" class="ind-abrir" aria-label="Abrir a gaveta: ${h(texto)}" data-ind-abrir><span class="ind-texto">${h(texto)}</span>${pct !== null ? `<span class="ind-barra" aria-hidden="true"><i style="width:${pct}%"></i></span>` : ''}</button>${tipo !== 'andamento' ? `<button type="button" class="ind-dispensar" aria-label="Dispensar aviso do dossiê" data-ind-dispensar>${ic('close')}</button>` : ''}</div>`;
      el.querySelector('[data-ind-abrir]').onclick = () => { S.aberta = true; desenharGaveta(); };
      const d = el.querySelector('[data-ind-dispensar]');
      if (d) d.onclick = () => R.dossie.encerrar();
    },
    async gerar(r, docs) {
      if (S.ativo && emAndamento()) { R.toast.erro('Já há um dossiê em geração. Acompanhe pelo aviso na barra do topo.'); S.aberta = true; desenharGaveta(); return; }
      const gen = ++S.gen;
      seq += 1;
      const criado = R.isoDe(R.HOJE_MS + seq * 60000);
      const registro = { id: 'N' + seq, rid: r.id, processo: r.processo, situacao: 'AGUARDANDO', criadoEm: criado, expiraEm: R.isoDe(R.ms(criado) + 3600000), documentos: 0, listados: docs.length, falhas: 0, tamanho: null, geradoPor: R.perfil.login, temArquivo: false, operador: R.pode('restritoAoInteressado') };
      R.dossies.unshift(registro);
      Object.assign(S, { ativo: true, aberta: true, status: 'AGUARDANDO', r, registro, baixado: false, previa: false, itens: docs.map((d) => ({ titulo: d.nomeArquivo || d.titulo, situacao: 'AGUARDANDO' })) });
      const passo = () => { if (gen !== S.gen) throw new Error('cancelado'); registro.situacao = S.status; desenharGaveta(); R.dossie.desenharIndicador(); };
      try {
        passo();
        await R.atraso(700); S.status = 'OBTENDO'; passo();
        for (const it of S.itens) { it.situacao = 'OBTENDO'; passo(); await R.atraso(420); if (gen !== S.gen) return; it.situacao = 'OK'; registro.documentos += 1; passo(); }
        S.status = 'MONTANDO'; passo(); await R.atraso(1100);
        if (gen !== S.gen) return;
        S.status = 'CONCLUIDO'; registro.temArquivo = true; registro.tamanho = 260000 * S.itens.length + 140000; passo();
        M.registrar('DOSSIE', 'Dossiê gerado', r, { arquivo: 'dossie.pdf', detalhe: `${S.itens.length} documentos · 5 páginas` });
        if (!S.aberta) R.toast.info('Dossiê pronto.', { rotulo: 'Abrir', aoClicar: () => { S.aberta = true; desenharGaveta(); } });
      } catch (e) { /* geração cancelada */ }
    },
  };

  function fecharGaveta() { S.aberta = false; S.previa = false; desenharGaveta(); }
  function desenharGaveta() {
    const camada = document.getElementById('camada-dossie');
    if (!camada) return;
    if (!S.aberta || !S.ativo) { camada.innerHTML = ''; return; }
    const pct = percentual();
    const pronto = S.status === 'CONCLUIDO';
    const foco = document.activeElement && camada.contains(document.activeElement) ? document.activeElement.dataset.acao : null;
    camada.innerHTML = `<div class="scrim" data-fundo><section class="drawer" role="dialog" aria-modal="true" aria-labelledby="gaveta-titulo">
      <header class="d-head"><div><span class="eyebrow">Dossiê em PDF</span><h2 id="gaveta-titulo" style="margin-top: 4px">${TITULO[S.status]}</h2>
        <p>${S.itens.length} documento(s) · capa e sumário com marcadores.</p><p class="ordem-cronologica">O dossiê segue sempre a ordem cronológica.</p></div>
        <button type="button" class="icon-btn" aria-label="Fechar" title="${emAndamento() ? 'Minimizar (a geração continua)' : 'Fechar'}" data-acao="fechar">${ic('close')}</button></header>
      <div class="d-body">
        <div class="bar-lbl"><span class="estado-rotulo">${ROTULO_STATUS[S.status]} · ${processados()}/${S.itens.length}</span><b>${pct}%</b></div>
        <div class="bar${pronto ? ' done' : ''}"><i style="width:${pct}%"></i></div>
        ${pronto && S.baixado ? `<div class="note gaveta-nota gaveta-entregue" role="status" style="margin-top: 12px">${ic('download')}<span>Download enviado ao navegador. Confira o arquivo na pasta de downloads. O arquivo foi descartado do servidor: se o navegador não conseguiu salvar, gere o dossiê novamente.</span></div>`
          : pronto ? `<div class="note lime gaveta-nota" style="margin-top: 12px">${ic('clock')}<span>O arquivo fica disponível até ${R.dataHora(S.registro.expiraEm).slice(11)} (restam 60 min) e depois é descartado. 5 páginas.</span></div>` : ''}
        ${S.status === 'CANCELADO' ? `<div class="note gaveta-nota" style="margin-top: 12px">${ic('info')}<span>A geração foi cancelada. Nenhum arquivo foi gerado.</span></div>` : ''}
        <ol class="steps" aria-label="Documentos do dossiê">${S.itens.map((i) => `<li class="step ${CLASSE_ITEM[i.situacao]}"><span class="st">${ic(ICONE_ITEM[i.situacao], i.situacao === 'OBTENDO' ? 'spin' : '')}</span><span class="tx"><b>${h(i.titulo)}</b><small>${ROTULO_ITEM[i.situacao]}</small></span></li>`).join('')}</ol>
      </div>
      <footer class="d-foot">${pronto && !S.baixado
        ? `<button type="button" class="btn quiet" data-acao="fechar">Fechar</button><div class="row"><button type="button" class="btn" data-acao="previa">${ic('eye')}Pré-visualizar</button><a class="btn primary" data-acao="baixar" href="${PDF}" download="dossie-processo-${S.r.processo.replace('/', '-')}.pdf">${ic('download')}Baixar PDF</a></div>`
        : emAndamento() ? `<button type="button" class="btn quiet" data-acao="cancelar">Cancelar geração</button><button type="button" class="btn" data-acao="fechar">Fechar</button>`
        : `<button type="button" class="btn quiet" data-acao="fechar">Fechar</button>`}</footer>
    </section>
    ${S.previa ? `<div class="previa" role="dialog" aria-modal="true" aria-label="Pré-visualização do dossiê"><header><h2 style="font-size: 16px">Pré-visualização do dossiê</h2><button type="button" class="icon-btn" aria-label="Fechar pré-visualização" data-acao="fechar-previa">${ic('close')}</button></header><iframe src="${PDF}" title="Dossiê em PDF"></iframe></div>` : ''}
    </div>`;
    const alvo = (foco && camada.querySelector(`[data-acao="${foco}"]`)) || camada.querySelector('[data-acao="fechar"]');
    if (!foco || alvo) alvo && alvo.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const camada = document.getElementById('camada-dossie');
    if (!camada || !camada.contains(e.target)) return;
    if (e.target.hasAttribute('data-fundo')) return fecharGaveta();
    const a = e.target.closest('[data-acao]');
    if (!a) return;
    const acao = a.dataset.acao;
    if (acao === 'fechar') fecharGaveta();
    else if (acao === 'previa') { S.previa = true; desenharGaveta(); }
    else if (acao === 'fechar-previa') { S.previa = false; desenharGaveta(); }
    else if (acao === 'cancelar') { S.gen++; S.status = 'CANCELADO'; S.registro.situacao = 'CANCELADO'; desenharGaveta(); R.dossie.desenharIndicador(); }
    else if (acao === 'baixar') { setTimeout(() => { S.baixado = true; S.registro.situacao = 'BAIXADO'; S.registro.temArquivo = false; M.registrar('DOWNLOAD', 'Download', S.r, { arquivo: 'dossie.pdf', detalhe: 'PDF do dossiê' }); desenharGaveta(); }, 50); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (S.previa) { S.previa = false; desenharGaveta(); } else if (S.aberta) fecharGaveta();
  });

  // ================================================================== Dossiês gerados
  const ROTULO = { AGUARDANDO: 'Na fila', OBTENDO: 'Obtendo documentos', MONTANDO: 'Montando o PDF', PENDENTE_DECISAO: 'Aguardando decisão', CONCLUIDO: 'Pronto', CANCELADO: 'Cancelado', EXPIRADO: 'Expirado', BAIXADO: 'Arquivo baixado', FALHA: 'Falhou' };
  const TOM = { AGUARDANDO: 'blue', OBTENDO: 'blue', MONTANDO: 'blue', PENDENTE_DECISAO: 'amber', CONCLUIDO: 'lime', CANCELADO: 'red', EXPIRADO: 'gray', BAIXADO: 'dark', FALHA: 'red' };
  const tamanho = (b) => (b ? (b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB') : '—');
  const filtroDossie = { situacao: '', meus: false };
  R.telas.dossies = {
    mostrar(main) {
      const restrito = R.pode('restritoAoInteressado');
      main.innerHTML = `<section aria-label="Dossiês gerados">
        ${R.quadroTopo({ titulo: 'Dossiês gerados', descricao: 'Acompanhe os dossiês em geração, decida sobre documentos com problema e baixe o PDF antes que ele expire.', etiquetas: `<span class="tag gray">${ic('clock')}Histórico em memória</span>` })}
        ${R.folha(`<section aria-label="Lista de dossiês">
          <div class="dash-sec-head"><div><h2>${ic('layers')}Dossiês desta sessão do serviço</h2><p class="nota-historico">O histórico fica só na memória do serviço: some quando o serviço é reiniciado, e os pedidos encerrados saem da lista um tempo depois de vencer (24 h por padrão).</p></div>
            <button type="button" class="btn sm atualizar-lista" data-atualizar>${ic('refresh')}Atualizar</button></div>
          <div class="toolbar"><select aria-label="Situação" id="dos-situacao"><option value="">Todas as situações</option>${Object.keys(ROTULO).map((s) => `<option value="${s}"${filtroDossie.situacao === s ? ' selected' : ''}>${ROTULO[s]}</option>`).join('')}</select>
            ${restrito ? '' : `<label class="check somente-meus"><input type="checkbox" id="dos-meus" ${filtroDossie.meus ? 'checked' : ''}>Só os meus</label>`}</div>
          <div id="dos-lista"></div></section>`)}
      </section>`;
      const lista = main.querySelector('#dos-lista');
      const desenhar = () => {
        const base = R.dossies.filter((d) => (restrito ? d.operador : true));
        const itens = base.filter((d) => (!filtroDossie.situacao || d.situacao === filtroDossie.situacao) && (!filtroDossie.meus || d.geradoPor === R.perfil.login));
        if (!base.length) { lista.innerHTML = `<div class="empty dossies-vazio"><span class="tile-icon">${ic('layers')}</span><h3>Você ainda não gerou dossiês nesta sessão do serviço</h3><p>Gere um dossiê no detalhe de um requerimento.</p></div>`; return; }
        lista.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Dossiê</th><th>Situação</th><th>Criado em</th><th>Expira em</th><th>Documentos</th><th>Tamanho</th>${restrito ? '' : '<th>Gerado por</th>'}<th class="acoes"><span class="sr-only">Ações</span></th></tr></thead>
          <tbody>${itens.length ? itens.map((d) => {
            const rest = Math.round((R.ms(d.expiraEm) - R.HOJE_MS) / 60000);
            return `<tr data-situacao="${d.situacao}"><td class="nowrap"><b>Processo ${h(d.processo)}</b></td>
              <td class="nowrap"><span class="tag situacao-dossie ${TOM[d.situacao]}">${d.situacao === 'EXPIRADO' && !d.tamanho ? 'Expirado · nenhum arquivo gerado' : ROTULO[d.situacao]}</span>${d.situacao === 'FALHA' && d.mensagem ? `<span class="cell-sub motivo-falha">${h(d.mensagem)}</span>` : ''}</td>
              <td class="nowrap">${R.dataHora(d.criadoEm)}</td>
              <td class="nowrap expira">${R.dataHora(d.expiraEm)}${['CONCLUIDO', 'PENDENTE_DECISAO'].includes(d.situacao) && rest > 0 ? `<span class="cell-sub">restam ${Math.min(rest, 60)} min</span>` : ''}</td>
              <td class="nowrap">${d.documentos} de ${d.listados}${d.falhas ? `<span class="cell-sub falhas-dossie">${d.falhas} com problema</span>` : ''}</td>
              <td class="nowrap">${tamanho(d.tamanho && d.situacao !== 'CANCELADO' ? d.tamanho : null)}</td>
              ${restrito ? '' : `<td class="nowrap gerado-por">${h(d.geradoPor)}</td>`}
              <td class="acoes"><div class="row wrap acoes-dossie">
                ${d.temArquivo ? `<button type="button" class="btn sm quiet" data-previa="${d.id}">${ic('eye')}Pré-visualizar</button><a class="btn sm" href="${PDF}" download="dossie-processo-${d.processo.replace('/', '-')}.pdf" data-baixar="${d.id}">${ic('download')}Baixar PDF</a>` : ''}
                ${d.situacao === 'PENDENTE_DECISAO' ? `<button type="button" class="btn sm" data-decidir="${d.id}">${ic('alert')}Decidir</button>` : ''}
                <a class="btn sm quiet" href="#/consulta/requerimentos/${d.rid}">${ic('arrow')}Abrir requerimento</a></div>
                ${d.situacao === 'FALHA' ? `<div class="acoes-erro-dossie"><div class="acao-de-erro"><a class="btn sm" href="#/consulta/requerimentos/${d.rid}">${ic('refresh')}Gerar novamente</a><small>Abre o requerimento para gerar um dossiê novo.</small></div><div class="acao-de-erro"><button type="button" class="btn sm quiet" data-descartar="${d.id}">Descartar</button><small>Apaga este pedido do servidor.</small></div></div>` : ''}
              </td></tr>`;
          }).join('') : `<tr><td colspan="${restrito ? 7 : 8}"><div class="empty"><h3>Nenhum dossiê com essa situação nesta página</h3></div></td></tr>`}</tbody></table></div>
          <div class="table-foot"><span>Exibindo ${itens.length} de ${base.length} · mais recentes primeiro</span></div>`;
      };
      main.addEventListener('change', (e) => {
        if (e.target.id === 'dos-situacao') { filtroDossie.situacao = e.target.value; desenhar(); }
        if (e.target.id === 'dos-meus') { filtroDossie.meus = e.target.checked; desenhar(); }
      });
      main.addEventListener('click', async (e) => {
        const t = e.target.closest('button, a');
        if (!t) return;
        const d = R.dossies.find((x) => x.id === (t.dataset.previa || t.dataset.decidir || t.dataset.descartar || t.dataset.baixar));
        if (t.hasAttribute('data-atualizar')) { t.disabled = true; t.lastChild.textContent = 'Atualizando…'; await R.atraso(400); desenhar(); t.disabled = false; t.lastChild.textContent = 'Atualizar'; }
        else if (t.dataset.previa) abrirPrevia();
        else if (t.dataset.baixar) setTimeout(() => { d.situacao = 'BAIXADO'; d.temArquivo = false; desenhar(); }, 50);
        else if (t.dataset.decidir) { d.situacao = 'CONCLUIDO'; d.temArquivo = true; d.documentos = d.listados - d.falhas; d.tamanho = 1400000; R.toast.info('Decisão simulada: o documento com problema foi removido e o dossiê ficou pronto.'); desenhar(); }
        else if (t.dataset.descartar) { R.dossies.splice(R.dossies.indexOf(d), 1); R.toast.info('Pedido descartado.'); desenhar(); }
      });
      desenhar();
    },
  };
  function abrirPrevia() {
    const camada = document.getElementById('camada');
    camada.innerHTML = `<div class="vis-fundo" data-fundo></div><div class="previa" role="dialog" aria-modal="true" aria-label="Pré-visualização do dossiê"><header><h2 style="font-size: 16px">Pré-visualização do dossiê</h2><button type="button" class="icon-btn" aria-label="Fechar pré-visualização" data-fechar>${ic('close')}</button></header><iframe src="${PDF}" title="Dossiê em PDF"></iframe></div>`;
    const fechar = () => { camada.innerHTML = ''; document.removeEventListener('keydown', esc); };
    const esc = (e) => e.key === 'Escape' && fechar();
    document.addEventListener('keydown', esc);
    camada.onclick = (e) => { if (e.target.hasAttribute('data-fundo') || e.target.closest('[data-fechar]')) fechar(); };
    camada.querySelector('[data-fechar]').focus();
  }

  // ================================================================== Auditoria de documentos
  const PERIODOS = [['hoje', 'Hoje', 1], ['7d', 'Últimos 7 dias', 7], ['30d', 'Últimos 30 dias', 30], ['todo', 'Todo o período', 9999]];
  const TIPOS = [['CONSULTA', 'Consulta'], ['VISUALIZACAO', 'Visualização'], ['DOSSIE', 'Dossiê gerado'], ['FALHA', 'Falha na geração'], ['DOWNLOAD', 'Download'], ['GEOMETRIAS', 'Geometrias baixadas'], ['TRAMITACAO', 'Posição na tramitação'], ['FINANCEIRO', 'Histórico financeiro'], ['CAIXA', 'Caixa do analista']];
  const PERFIL_ROTULO = { OPERADOR: 'Interessado', OPERADOR_SIGILO: 'Gestor', ANALISTA: 'Analista', ADMIN: 'Administrador' };
  const TOM_EVENTO = { FALHA: 'red', DOSSIE: 'lime', DOWNLOAD: 'dark' };
  const fAud = { periodo: '7d', texto: '', tipo: '', usuario: '', sig: false, pagina: 0 };
  R.telas.auditoria = {
    mostrar(main) {
      const restrito = R.pode('restritoAoInteressado');
      const podeSig = R.pode('verSigilosos');
      main.innerHTML = `<section aria-label="Auditoria de documentos">
        ${R.quadroTopo({ titulo: 'Auditoria de documentos', descricao: 'Consultas, visualizações, dossiês, falhas e downloads de documentos.', etiquetas: `<span class="tag gray">${ic('clock')}Registros em memória</span>` })}
        ${R.folha(`<nav class="sub-tabs aud-abas" aria-label="Visões da auditoria"><a href="#/auditoria/documentos" aria-current="page">Documentos</a></nav>
          <div class="note amber aud-memoria" role="note">${ic('info')}<span>Neste protótipo, os registros ficam na memória e somem ao reiniciar o serviço.</span></div>
          ${restrito ? '<p class="aud-escopo">Você vê os eventos dos <b>seus</b> processos e requerimentos, feitos por qualquer usuário. Documentos sigilosos aparecem como “Documento sigiloso”.</p>' : ''}
          <section aria-label="Eventos"><div class="dash-sec-head"><div><h2>${ic('shield')}Eventos registrados</h2></div>
            <div class="aud-acoes"><div class="aud-periodos" role="group" aria-label="Período">${PERIODOS.map(([c, r]) => `<button type="button" class="btn sm" data-periodo="${c}">${r}</button>`).join('')}</div>
            <button type="button" class="btn sm aud-exportar" data-exportar>${ic('download')}Exportar CSV</button></div></div>
            <div id="aud-ind"></div>
            <div class="toolbar"><div class="search">${ic('search')}<input type="search" id="aud-texto" aria-label="Buscar por usuário, número, documento, arquivo ou código" placeholder="Usuário, número, documento, arquivo ou código…" value="${h(fAud.texto)}"></div>
              <select aria-label="Tipo de evento" id="aud-tipo"><option value="">Todos os eventos</option>${TIPOS.map(([c, r]) => `<option value="${c}"${fAud.tipo === c ? ' selected' : ''}>${r}</option>`).join('')}</select>
              <input type="text" class="aud-usuario" id="aud-usuario" aria-label="Login do usuário" placeholder="Login do usuário" value="${h(fAud.usuario)}">
              ${podeSig ? `<label class="check aud-somente-sigilosos"><input type="checkbox" id="aud-sig" ${fAud.sig ? 'checked' : ''}>Somente sigilosos</label>` : ''}
              <span id="aud-limpar"></span></div>
            <div id="aud-lista"></div></section>`)}
      </section>`;
      const filtrar = () => {
        const dias = PERIODOS.find((p) => p[0] === fAud.periodo)[2];
        const desde = fAud.periodo === 'hoje' ? '2026-11-26' : R.isoDe(R.HOJE_MS - dias * R.DIA);
        const t = R.normalizar(fAud.texto);
        return M.eventos.filter((e) => {
          const r = M.porId.get(e.idRequerimento);
          if (restrito && !(r && r.doOperador)) return false;
          if (e.dataHora < desde) return false;
          if (fAud.tipo && e.tipo !== fAud.tipo) return false;
          if (fAud.usuario && !e.usuario.login.includes(fAud.usuario.trim().toLowerCase())) return false;
          if (fAud.sig && !e.sigiloso) return false;
          const arq = e.sigiloso && !podeSig ? 'Documento sigiloso' : e.arquivo;
          return !t || [e.usuario.nome, e.usuario.login, r && r.processo, arq, e.tipo, e.rotulo].some((c) => R.normalizar(c).includes(t));
        });
      };
      const desenhar = () => {
        main.querySelectorAll('[data-periodo]').forEach((b) => { const on = b.dataset.periodo === fAud.periodo; b.classList.toggle('quiet', !on); b.setAttribute('aria-pressed', on); });
        const itens = filtrar();
        main.querySelector('#aud-ind').innerHTML = `<div class="aud-indicadores" aria-label="Indicadores do período"><div class="aud-ind"><b>${itens.filter((e) => e.tipo === 'DOSSIE').length}</b><span>Dossiês gerados</span></div><div class="aud-ind"><b>${itens.filter((e) => e.sigiloso).length}</b><span>Eventos com sigilosos</span></div><div class="aud-ind"><b>${new Set(itens.map((e) => e.usuario.login)).size}</b><span>Usuários</span></div></div>`;
        const temFiltro = fAud.texto || fAud.tipo || fAud.usuario || fAud.sig;
        main.querySelector('#aud-limpar').innerHTML = temFiltro ? '<button type="button" class="btn sm quiet" data-limpar>Limpar filtros</button>' : '';
        const POR = 20;
        const paginas = Math.max(1, Math.ceil(itens.length / POR));
        fAud.pagina = Math.min(fAud.pagina, paginas - 1);
        const fatia = itens.slice(fAud.pagina * POR, fAud.pagina * POR + POR);
        R.trocarHtml(main.querySelector('#aud-lista'), !itens.length ? `<div class="empty aud-vazio"><span class="tile-icon">${ic('shield')}</span><h3>Nenhum evento encontrado</h3><p>${temFiltro ? 'Nenhum evento corresponde aos filtros neste período.' : 'Não há eventos neste período.'} Como os registros ficam na memória, eventos de antes do último reinício do serviço não aparecem.</p></div>`
          : `<div class="table-wrap"><table class="aud-tabela"><thead><tr><th>Data e hora</th><th>Usuário</th><th>Evento</th><th>Processo / requerimento</th><th>Detalhe</th><th class="acoes"><span class="sr-only">Detalhe do evento</span></th></tr></thead><tbody>
            ${fatia.map((e) => { const r = M.porId.get(e.idRequerimento); const arq = e.sigiloso && !podeSig ? 'Documento sigiloso' : e.arquivo; return `<tr class="${e.sigiloso ? 'aud-sigiloso' : ''}"><td class="nowrap">${R.dataHora(e.dataHora)}<span class="cell-sub">${e.tipo}</span></td>
              <td><b>${h(e.usuario.nome)}</b><span class="cell-sub">${PERFIL_ROTULO[e.usuario.perfil]} · ${h(e.usuario.login)}</span></td>
              <td class="nowrap"><span class="tag ${TOM_EVENTO[e.tipo] || 'gray'}">${h(e.rotulo)}</span></td>
              <td class="nowrap">${r ? 'Processo ' + h(r.processo) : '—'}</td>
              <td class="aud-detalhe"><div class="aud-detalhe-texto">${arq ? `<span class="aud-arquivo">${h(arq)}</span>` : ''}${e.detalhe ? `<span>${h(e.detalhe)}</span>` : ''}${e.sigiloso ? '<span class="tag red">Sigiloso</span>' : ''}</div></td>
              <td class="acoes"><button type="button" class="btn sm quiet" data-evento="${e.id}" aria-label="Ver detalhe do evento ${e.id}">${ic('eye')}Detalhe</button></td></tr>`; }).join('')}</tbody></table></div>
            <div class="table-foot"><span>Exibindo ${fatia.length} de ${itens.length} · mais recentes primeiro</span>${paginas > 1 ? `<span class="row"><button type="button" class="btn sm quiet" data-pag="${fAud.pagina - 1}" ${fAud.pagina === 0 ? 'disabled' : ''}>Anterior</button><span>Página ${fAud.pagina + 1} de ${paginas}</span><button type="button" class="btn sm quiet" data-pag="${fAud.pagina + 1}" ${fAud.pagina + 1 >= paginas ? 'disabled' : ''}>Próxima</button></span>` : ''}</div>`);
        return itens;
      };
      main.addEventListener('input', (e) => { if (e.target.id === 'aud-texto') fAud.texto = e.target.value; else if (e.target.id === 'aud-usuario') fAud.usuario = e.target.value; else return; fAud.pagina = 0; desenhar(); });
      main.addEventListener('change', (e) => { if (e.target.id === 'aud-tipo') fAud.tipo = e.target.value; else if (e.target.id === 'aud-sig') fAud.sig = e.target.checked; else return; fAud.pagina = 0; desenhar(); });
      main.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.periodo) { fAud.periodo = b.dataset.periodo; fAud.pagina = 0; desenhar(); }
        else if (b.dataset.pag !== undefined) { fAud.pagina = +b.dataset.pag; desenhar(); }
        else if (b.hasAttribute('data-limpar')) { Object.assign(fAud, { texto: '', tipo: '', usuario: '', sig: false, pagina: 0 }); R.desenhar(); }
        else if (b.hasAttribute('data-exportar')) exportar(filtrar(), podeSig);
        else if (b.dataset.evento) detalheEvento(M.eventos.find((x) => String(x.id) === b.dataset.evento), podeSig);
      });
      desenhar();
    },
  };
  function exportar(itens, podeSig) {
    const linhas = [['data_hora', 'usuario', 'perfil', 'evento', 'processo', 'arquivo', 'detalhe', 'sigiloso']];
    for (const e of itens) { const r = M.porId.get(e.idRequerimento); linhas.push([R.dataHora(e.dataHora), e.usuario.login, PERFIL_ROTULO[e.usuario.perfil], e.rotulo, r ? r.processo : '', e.sigiloso && !podeSig ? 'Documento sigiloso' : e.arquivo || '', e.detalhe || '', e.sigiloso ? 'sim' : 'não']); }
    const csv = '﻿' + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'auditoria-documentos-prototipo.csv';
    document.body.appendChild(a); a.click(); a.remove();
    R.toast.info(`CSV exportado com ${itens.length} evento(s).`);
  }
  function detalheEvento(e, podeSig) {
    const camada = document.getElementById('camada');
    const r = M.porId.get(e.idRequerimento);
    camada.innerHTML = `<div class="scrim" data-fundo><section class="drawer" role="dialog" aria-modal="true" aria-labelledby="aud-det-titulo">
      <header class="d-head"><div><span class="eyebrow">Evento de auditoria</span><h2 id="aud-det-titulo" style="margin-top: 4px">${h(e.rotulo)}</h2><p>${R.dataHora(e.dataHora)} · código ${e.tipo}</p></div><button type="button" class="icon-btn" aria-label="Fechar" data-fechar>${ic('close')}</button></header>
      <div class="d-body">${e.sigiloso ? '<p class="aud-aviso-sigiloso"><span class="tag red">Sigiloso</span> Evento que envolve documento sigiloso.</p>' : ''}
        <dl class="aud-campos"><div><dt>Usuário</dt><dd>${h(e.usuario.nome)} (${h(e.usuario.login)})</dd></div><div><dt>Perfil</dt><dd>${PERFIL_ROTULO[e.usuario.perfil]}</dd></div>
        ${r ? `<div><dt>Processo</dt><dd>${h(r.processo)}</dd></div><div><dt>Requerimento</dt><dd>${h(r.requerimento)}</dd></div>` : ''}
        ${e.arquivo ? `<div><dt>Arquivo</dt><dd>${h(e.sigiloso && !podeSig ? 'Documento sigiloso' : e.arquivo)}</dd></div>` : ''}
        ${e.detalhe ? `<div><dt>Detalhe</dt><dd>${h(e.detalhe)}</dd></div>` : ''}
        <div><dt>Origem da requisição</dt><dd>Navegador (protótipo)</dd></div><div><dt>Correlação</dt><dd>demo-${String(e.id).padStart(6, '0')}</dd></div></dl></div>
      <footer class="d-foot"><button type="button" class="btn quiet" data-fechar>Fechar</button></footer></section></div>`;
    const fechar = () => { camada.innerHTML = ''; document.removeEventListener('keydown', esc); };
    const esc = (ev) => ev.key === 'Escape' && fechar();
    document.addEventListener('keydown', esc);
    camada.onclick = (ev) => { if (ev.target.hasAttribute('data-fundo') || ev.target.closest('[data-fechar]')) fechar(); };
    camada.querySelector('[data-fechar]').focus();
  }

  // ================================================================== Minha conta
  R.telas.conta = {
    mostrar(main) {
      const u = R.perfil;
      main.innerHTML = `<section aria-label="Minha conta">
        ${R.quadroTopo({ sobretitulo: 'Conta', titulo: 'Minha conta', descricao: 'Troque a sua senha de acesso.', alto: false })}
        ${R.folha(`<p class="muted mc-quem">Usuário <b>${h(u.login)}</b> · ${h(u.perfilDescricao)}</p>
          <h2 id="mc-titulo">Trocar a senha</h2>
          <div class="note" role="note">${ic('info')}<span>Regras da nova senha:<span class="mc-regra">De 12 a 200 caracteres.</span><span class="mc-regra">Não pode ser só espaços.</span><span class="mc-regra">Não pode ser igual ao seu login nem conter o login.</span><span class="mc-regra">Deve ser diferente da senha atual.</span>Ao trocar, as suas outras sessões abertas são encerradas; esta continua.</span></div>
          <div class="note amber mc-sucesso" role="note" style="margin-top: 12px">${ic('lock')}<span>No protótipo não há senha: os campos ficam desligados. Para ver o sistema por outro perfil, use “Trocar perfil”.</span></div>
          <form class="mc-form" novalidate aria-labelledby="mc-titulo">
            <div class="field"><label for="mc-senhaAtual">Senha atual</label><input id="mc-senhaAtual" type="password" disabled></div>
            <div class="field"><label for="mc-novaSenha">Nova senha</label><input id="mc-novaSenha" type="password" disabled></div>
            <div class="field"><label for="mc-confirmacao">Confirmação da nova senha</label><input id="mc-confirmacao" type="password" disabled></div>
            <div class="mc-acoes"><button type="submit" class="btn primary mc-trocar" disabled>Trocar senha</button><button type="button" class="btn" data-trocar>${ic('user')}Trocar perfil</button></div>
          </form>`)}
      </section>`;
      main.querySelector('[data-trocar]').addEventListener('click', R.trocarPerfil);
    },
  };

  R.rota(/^\/dossies$/, R.telas.dossies, { titulo: 'Dossiês gerados' });
  R.rota(/^\/auditoria\/documentos$/, R.telas.auditoria, { titulo: 'Auditoria de documentos', ocultoComPermissao: 'verCaixa' });
  R.rota(/^\/conta$/, R.telas.conta, { titulo: 'Minha conta' });
})();
