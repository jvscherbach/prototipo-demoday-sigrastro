/*
 * Entrada por perfil, Consulta e detalhe do requerimento (consulta.component, detalhe.component, onde-esta-agora,
 * tramitacao, fluxograma-simplificado, financeiro, requerimentos-do-processo, objeto-do-requerimento, documentos-secao,
 * visualizador-documento e geometrias-secao), com o mesmo HTML e as mesmas classes do front.
 */
(function () {
  'use strict';
  const R = window.R;
  const M = R.M;
  const h = R.h;
  const ic = R.icone;

  /** Troca o HTML de um contêiner devolvendo o foco (e o cursor) ao campo que estava ativo. */
  R.trocarHtml = (el, html) => {
    const ativo = document.activeElement;
    const id = ativo && el.contains(ativo) && ativo.id ? ativo.id : null;
    const sel = id && 'selectionStart' in ativo ? [ativo.selectionStart, ativo.selectionEnd] : null;
    el.innerHTML = html;
    if (id) {
      const novo = document.getElementById(id);
      if (novo) { novo.focus(); if (sel && novo.setSelectionRange) try { novo.setSelectionRange(sel[0], sel[1]); } catch (e) { /* select */ } }
    }
  };

  // ================================================================== entrada (visual do login, sem senha)
  R.telas.entrada = {
    mostrar(raiz) {
      document.title = 'Entrar · SIGRASTRO';
      const card = (p, icone) => `
        <button type="button" class="perfil-card" data-perfil="${p.chave}">
          <span class="tile-icon">${ic(icone)}</span>
          <span class="eyebrow">Perfil</span>
          <h2>${h(p.perfilDescricao)}</h2>
          <p>${h(p.frase)}</p>
          <span class="btn primary">${ic('arrow')}Entrar como ${h(p.perfilDescricao)}</span>
        </button>`;
      raiz.innerHTML = `
        <section class="login" aria-label="Escolha do perfil">
          <div class="marca">
            ${R.marca(120)}
            <p>Acompanhamento de processos de licenciamento ambiental</p>
          </div>
          <div class="entrada-perfis">
            ${card(R.PERFIS.operador, 'building')}${card(R.PERFIS.analista, 'plan')}${card(R.PERFIS.gestor, 'bars')}
          </div>
          <p class="entrada-nota">Escolha um perfil para ver o sistema como ele vê. Dá para trocar de perfil a qualquer momento pela barra do topo.</p>
          <span class="selo-prototipo">${ic('info')}Protótipo de demonstração com dados fictícios</span>
        </section>`;
      raiz.querySelectorAll('[data-perfil]').forEach((b) => b.addEventListener('click', () => R.entrarComo(b.dataset.perfil)));
    },
  };

  // ================================================================== consulta
  const recentes = { operador: [], analista: [], gestor: [] };
  R.registrarRecente = (r) => {
    const lista = recentes[R.perfil.chave];
    const i = lista.findIndex((x) => x.id === r.id);
    if (i >= 0) lista.splice(i, 1);
    lista.unshift({ id: r.id, titulo: `Processo ${r.processo}`, situacao: r.situacao.descricao });
    lista.splice(6);
  };
  const FORMATO = /^\d{1,6}\/\d{4}$/;
  const POR_PAGINA = 10;

  function linhaDeResultado(r, comEtapa) {
    let etapa = '';
    if (comEtapa) {
      const s = M.resumoPosicao(r);
      etapa = `<td class="etapa-atual"><app-onde-esta-agora><div class="onde-linha"><span class="ponto ${s.ponto}" role="img" aria-label="Estado: ${h(s.estado)}"></span><span class="onde-linha-texto"><b>${h(s.texto)}</b>${s.comQuem ? `<span class="muted"> · ${h(s.comQuem)}</span>` : ''}</span>${s.tipo ? `<span class="tag gray">${h(s.tipo)}</span>` : ''}</div></app-onde-esta-agora></td>`;
    }
    return `<tr>
      <td class="nowrap"><b>${h(r.processo)}</b><span class="cell-sub">Processo · req. ${h(r.requerimento)}</span></td>
      <td class="interessado-nome">${h(r.interessado.nome)}</td>
      <td>${h(r.tipoProcesso)}</td>
      <td>${R.tagSituacao(r.situacao)}</td>
      ${etapa}
      <td class="nowrap">${R.data(r.protocolo)}</td>
      <td style="text-align: right"><a class="btn sm" href="#/consulta/requerimentos/${r.id}">Abrir${ic('arrow')}</a></td>
    </tr>`;
  }
  function tabelaDeResultados(lista, pagina, comEtapa) {
    const totalPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    const p = Math.min(pagina, totalPaginas - 1);
    const fatia = lista.slice(p * POR_PAGINA, p * POR_PAGINA + POR_PAGINA);
    return `<div class="table-wrap"><table>
        <thead><tr><th>Número</th><th>Interessado</th><th>Tipo de processo</th><th>Situação</th>${comEtapa ? '<th>Etapa atual</th>' : ''}<th>Abertura</th><th></th></tr></thead>
        <tbody>${fatia.map((r) => linhaDeResultado(r, comEtapa)).join('')}</tbody>
      </table></div>
      ${totalPaginas > 1 ? `<nav class="pager" aria-label="Paginação dos resultados"><span>Página ${p + 1} de ${totalPaginas}</span><span class="row">
        <button type="button" class="btn sm" data-pagina="${p - 1}" ${p === 0 ? 'disabled' : ''}>Anterior</button>
        <button type="button" class="btn sm" data-pagina="${p + 1}" ${p + 1 >= totalPaginas ? 'disabled' : ''}>Próxima</button></span></nav>` : ''}`;
  }

  const estadoConsulta = { tipo: 'REQUERIMENTO', numero: '', cpf: '', nome: '', resultado: null, pagina: 0, etapa: false, erro: '', repetido: false, meus: { texto: '', situacao: '', ano: '', tipo: '', pagina: 0, etapa: true } };
  R.aoTrocarPerfil = () => {
    Object.assign(estadoConsulta, { numero: '', cpf: '', nome: '', resultado: null, pagina: 0, erro: '', repetido: false });
    estadoConsulta.meus = { texto: '', situacao: '', ano: '', tipo: '', pagina: 0, etapa: true };
    R.dossie && R.dossie.encerrar();
  };

  R.telas.consulta = {
    mostrar(main) {
      const st = estadoConsulta;
      const restrito = R.pode('restritoAoInteressado');
      const exemplo = () => (st.tipo === 'PROCESSO' ? '9101/2026' : '9001/2026');
      main.innerHTML = `<section aria-label="Consulta">
        ${R.quadroTopo({
          titulo: 'Consulta',
          descricao: 'Busque pelo número do processo ou do requerimento, pelo CPF/CNPJ ou pelo nome do interessado.',
          conteudo: `<form class="panel search-card" novalidate>
            <div class="panel-title"><span class="coin">${ic('search')}</span>Informe um ou mais critérios de pesquisa</div>
            <div class="field-grid">
              <div class="field full">
                <label for="consulta-numero">Pesquisar por</label>
                <div class="row wrap">
                  <div class="seg" role="group" aria-label="Tipo de pesquisa">
                    <button type="button" data-tipo="REQUERIMENTO">Requerimento</button>
                    <button type="button" data-tipo="PROCESSO">Processo</button>
                  </div>
                  <div class="input-icon" style="flex: 1; min-width: 200px">${ic('plan')}<input id="consulta-numero" inputmode="numeric" value="${h(st.numero)}"></div>
                </div>
              </div>
              <div class="field"><label for="consulta-cpf-cnpj">CPF/CNPJ do interessado</label><input id="consulta-cpf-cnpj" inputmode="numeric" placeholder="000.000.000-00 ou 00.000.000/0000-00" value="${h(st.cpf)}"></div>
              <div class="field"><label for="consulta-nome">Nome do interessado</label><input id="consulta-nome" placeholder="Parte do nome" value="${h(st.nome)}"></div>
            </div>
            <p class="hint hint-perfil">${restrito ? `${ic('info')} Seu perfil consulta apenas processos e requerimentos em que você é o interessado.` : ''}</p>
            <div class="form-actions">
              <button class="btn primary" type="submit">${ic('search')}Consultar</button>
              <button class="btn" type="button" data-limpar>Limpar</button>
            </div>
            <div class="search-feedback"></div>
          </form>`,
        })}
        ${R.folha('<div id="consulta-corpo"></div>')}
      </section>`;
      const form = main.querySelector('form');
      const num = main.querySelector('#consulta-numero');
      const tipoBtns = main.querySelectorAll('[data-tipo]');
      const marcarTipo = () => {
        tipoBtns.forEach((b) => { const on = b.dataset.tipo === st.tipo; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        num.placeholder = `Número do ${st.tipo === 'PROCESSO' ? 'processo' : 'requerimento'} (ex.: ${exemplo()})`;
      };
      marcarTipo();
      tipoBtns.forEach((b) => b.addEventListener('click', () => { st.tipo = b.dataset.tipo; marcarTipo(); }));
      num.addEventListener('input', () => { num.value = R.mascararNumero(num.value); st.numero = num.value; });
      const cpf = main.querySelector('#consulta-cpf-cnpj');
      cpf.addEventListener('input', () => { cpf.value = R.mascararCpfCnpj(cpf.value); st.cpf = cpf.value; });
      main.querySelector('#consulta-nome').addEventListener('input', (e) => (st.nome = e.target.value));
      const feedback = main.querySelector('.search-feedback');
      const corpo = main.querySelector('#consulta-corpo');
      const mostrarErro = () => { feedback.innerHTML = st.erro ? `<div class="alert" role="alert">${ic('alert')}<span title="${h(st.erro)}">${h(st.erro)}</span></div>` : ''; };
      mostrarErro();

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const numero = st.numero.trim();
        const digitos = st.cpf.replace(/\D/g, '');
        const nome = st.nome.trim();
        let erro = '';
        if (!numero && !digitos && !nome) erro = 'Informe ao menos um critério de pesquisa.';
        else if (numero && !FORMATO.test(numero)) erro = 'Informe o número no formato N/AAAA.';
        else if (digitos && digitos.length !== 11 && digitos.length !== 14) erro = 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).';
        else if (nome && nome.length < 3) erro = 'Informe ao menos 3 caracteres do nome.';
        st.erro = erro;
        if (erro) { st.resultado = null; mostrarErro(); desenharCorpo(); return; }
        const botao = form.querySelector('[type=submit]');
        botao.disabled = true;
        await R.atraso(220);
        botao.disabled = false;
        const achados = M.buscar({ tipo: st.tipo, numero, cpfCnpj: digitos, nome });
        M.registrar('CONSULTA', 'Consulta', achados.length === 1 ? achados[0] : null, { detalhe: numero ? 'Busca por número' : digitos ? 'Busca por CPF/CNPJ' : 'Busca por nome' });
        const soNumero = numero && !digitos && !nome;
        if (soNumero && achados.length === 1) { R.ir('/consulta/requerimentos/' + achados[0].id); return; }
        if (!achados.length && numero && soNumero) {
          const existe = M.lista.some((r) => r.processo === numero || r.requerimento === numero);
          st.erro = existe && restrito ? `${st.tipo === 'PROCESSO' ? 'Processo' : 'Requerimento'} ${numero} não tem você como interessado.` : `${st.tipo === 'PROCESSO' ? 'Processo' : 'Requerimento'} ${numero} não encontrado.`;
          st.resultado = null; mostrarErro(); desenharCorpo(); return;
        }
        st.repetido = soNumero && st.tipo === 'PROCESSO' && achados.length > 1;
        st.resultado = achados; st.pagina = 0; mostrarErro(); desenharCorpo();
      });
      main.querySelector('[data-limpar]').addEventListener('click', () => {
        Object.assign(st, { numero: '', cpf: '', nome: '', erro: '', resultado: null, repetido: false });
        form.querySelectorAll('input').forEach((i) => (i.value = ''));
        mostrarErro(); desenharCorpo();
      });

      function desenharCorpo() {
        if (st.resultado) {
          const lista = st.resultado;
          R.trocarHtml(corpo, `<section aria-label="Resultados da consulta">
            <div class="dash-sec-head"><div><h2>${ic('search')}Resultados da consulta</h2><p>${lista.length} resultado(s). Selecione um para abrir.</p></div>
              <span class="row">${lista.length ? `<button type="button" class="link-btn" data-etapa aria-pressed="${st.etapa}">${ic('flow')}${st.etapa ? 'Ocultar etapa atual' : 'Mostrar etapa atual'}</button>` : ''}
              <button type="button" class="link-btn" data-fechar>${ic('close')}Fechar resultados</button></span></div>
            ${st.repetido ? `<div class="note amber processo-repetido" role="status" style="margin-bottom: 12px">${ic('info')}<span>Este número de processo está associado a mais de um requerimento.</span></div>` : ''}
            ${lista.length ? tabelaDeResultados(lista, st.pagina, st.etapa) : `<div class="empty"><span class="tile-icon">${ic('search')}</span><h3>Nenhum resultado encontrado</h3><p>Revise os critérios informados.</p></div>`}
          </section>`);
          return;
        }
        if (restrito) return desenharMeus();
        const rec = recentes[R.perfil.chave];
        if (rec.length) {
          corpo.innerHTML = `<section aria-label="Consultados recentemente"><div class="dash-sec-head"><div><h2>${ic('clock')}Consultados por último</h2><p>Atalhos para o que você abriu neste navegador.</p></div></div>
            <ul class="rec-list">${rec.map((x) => `<li><a class="tile" href="#/consulta/requerimentos/${x.id}"><b>${h(x.titulo)}</b><small>${h(x.situacao)}</small></a></li>`).join('')}</ul></section>`;
          return;
        }
        corpo.innerHTML = `<div class="empty"><span class="tile-icon">${ic('search')}</span><h3>Informe um critério para começar</h3><p>Busque pelo número do requerimento ou do processo, pelo CPF/CNPJ ou pelo nome do interessado.</p></div>`;
      }

      /** Interessado: os processos dele aparecem logo abaixo, sem digitar nada. */
      function desenharMeus() {
        const f = st.meus;
        const todos = M.visiveis().sort((a, b) => b.protocolo.localeCompare(a.protocolo));
        const anos = [...new Set(todos.map((r) => r.ano))].sort((a, b) => b - a);
        const tipos = [...new Set(todos.map((r) => r.tipoProcesso))].sort();
        const termo = R.normalizar(f.texto);
        const lista = todos.filter((r) =>
          (!f.situacao || (f.situacao === 'andamento' ? r.situacao.codigo !== 'CONCLUIDO' : f.situacao === 'concluido' ? r.situacao.codigo === 'CONCLUIDO' : r.situacao.codigo === 'AGUARDANDO_PAGAMENTO_DE_TAXAS')) &&
          (!f.ano || String(r.ano) === f.ano) && (!f.tipo || r.tipoProcesso === f.tipo) &&
          (!termo || [r.processo, r.requerimento, r.tipoProcesso, r.situacao.descricao, M.resumoPosicao(r).texto].some((c) => R.normalizar(c).includes(termo))));
        const opt = (v, rot, atual) => `<option value="${h(v)}"${v === atual ? ' selected' : ''}>${h(rot)}</option>`;
        R.trocarHtml(corpo, `<section aria-label="Seus processos">
          <div class="dash-sec-head"><div><h2>${ic('layers')}Seus processos e requerimentos</h2><p>${todos.length} encontrados pelo seu CPF/CNPJ. Selecione um para ver onde está e por onde passou.</p></div>
            <button type="button" class="link-btn" data-etapa-meus aria-pressed="${f.etapa}">${ic('flow')}${f.etapa ? 'Ocultar etapa atual' : 'Mostrar etapa atual'}</button></div>
          <div class="meus-filtros">
            <div class="search toolbar" style="margin:0"><div class="search" style="min-width:0">${ic('search')}<input type="search" id="meus-texto" aria-label="Filtrar por número, tipo ou etapa" placeholder="Número, tipo ou etapa…" value="${h(f.texto)}"></div></div>
            <label class="campo-rotulado"><span>Situação</span><select id="meus-situacao">${opt('', 'Todas as situações', f.situacao)}${opt('andamento', 'Em andamento', f.situacao)}${opt('concluido', 'Concluído', f.situacao)}${opt('pagamento', 'Aguardando pagamento', f.situacao)}</select></label>
            <label class="campo-rotulado"><span>Ano</span><select id="meus-ano">${opt('', 'Todos os anos', f.ano)}${anos.map((a) => opt(String(a), String(a), f.ano)).join('')}</select></label>
            <label class="campo-rotulado"><span>Tipo de processo</span><select id="meus-tipo">${opt('', 'Todos os tipos', f.tipo)}${tipos.map((t) => opt(t, t, f.tipo)).join('')}</select></label>
          </div>
          ${lista.length ? tabelaDeResultados(lista, f.pagina, f.etapa) : `<div class="empty"><span class="tile-icon">${ic('search')}</span><h3>Nenhum processo com esses filtros</h3><p>Revise os filtros ou limpe a busca.</p></div>`}
          <div class="table-foot"><span>Exibindo ${lista.length} de ${todos.length}</span><span>Só aparecem os processos e requerimentos em que você é o interessado.</span></div>
        </section>`);
      }

      corpo.addEventListener('input', (e) => { if (e.target.id === 'meus-texto') { st.meus.texto = e.target.value; st.meus.pagina = 0; desenharMeus(); } });
      corpo.addEventListener('change', (e) => {
        const mapa = { 'meus-situacao': 'situacao', 'meus-ano': 'ano', 'meus-tipo': 'tipo' };
        if (mapa[e.target.id]) { st.meus[mapa[e.target.id]] = e.target.value; st.meus.pagina = 0; desenharMeus(); }
      });
      corpo.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-fechar')) { st.resultado = null; desenharCorpo(); }
        else if (b.hasAttribute('data-etapa')) { st.etapa = !st.etapa; desenharCorpo(); }
        else if (b.hasAttribute('data-etapa-meus')) { st.meus.etapa = !st.meus.etapa; desenharMeus(); }
        else if (b.dataset.pagina !== undefined) { if (st.resultado) st.pagina = +b.dataset.pagina; else st.meus.pagina = +b.dataset.pagina; desenharCorpo(); }
      });
      desenharCorpo();
    },
  };

  // ================================================================== detalhe do requerimento
  const carregando = (linhas = 3) => `<div class="esqueleto" role="status"><span class="sr-only">Carregando…</span><span class="osso grande" aria-hidden="true"></span>${linhas > 2 ? '<span class="osso" aria-hidden="true"></span>' : ''}<span class="osso curto" aria-hidden="true"></span></div>`;

  function ondeEstaAgora(r) {
    const p = M.posicao(r);
    const op = R.pode('restritoAoInteressado');
    let corpo = '';
    if (p.estado === 'ATIVO') {
      const e = p.etapaAtual;
      corpo = `<div class="onde-principal"><p class="onde-etapa">${h(e.rotulo)}</p><span class="tag gray">${h(M.ROTULO_DO_TIPO[e.tipo])}</span></div>
        <dl class="onde-linhas">
          <div><dt>Desde</dt><dd>${op ? `<time datetime="${e.desde}">${R.data(e.desde)}</time>` : `<time datetime="${e.desde}" title="${R.dataHora(e.desde)}">${R.tempoDesde(e.desde)}</time><span class="sr-only"> (em ${R.dataHora(e.desde)})</span>`}${e.desdeUltimaEntrada ? '<span class="muted"> · desde a última entrada nesta etapa</span>' : ''}</dd></div>
          <div><dt>Com quem</dt><dd>${h(e.responsavel || 'Equipe responsável')}</dd></div>
          ${p.multiInstancia ? `<div><dt>Andamento</dt><dd>${p.multiInstancia.concluidos} de ${p.multiInstancia.total} concluídos</dd></div>` : ''}
        </dl>
        ${p.multiInstancia ? `<ul class="onde-participantes" aria-label="Participantes da etapa">${p.multiInstancia.participantes.map((x) => `<li><span>${h(x.nome || x.papel)}<span class="sr-only">: </span></span><span class="${x.concluiu ? 'tag lime' : 'tag gray'}">${x.concluiu ? 'Concluiu' : 'Pendente'}</span></li>`).join('')}</ul>` : ''}`;
    } else if (p.estado === 'CONCLUIDO') {
      corpo = `<div class="onde-principal"><p class="onde-etapa">Concluído</p><span class="tag lime">Processo concluído</span></div><p class="muted">Concluído desde ${R.dataHora(p.final.encerradoEm)}</p>`;
    } else {
      corpo = `<div class="onde-principal"><p class="onde-etapa">Concluído</p><span class="tag dark">Final</span></div><p class="muted">Encerrado em ${R.dataHora(p.final.encerradoEm)}</p>`;
    }
    if (p.avisos.some((a) => a.codigo === 'TAXA_VENCIDA')) corpo += `<p class="onde-situacao"><span class="muted">Situação no Licenciamento: </span><b>${h(p.situacaoLicenciamento.descricao)}</b></p>`;
    if (p.avisos.length) corpo += `<ul class="onde-avisos" aria-label="Avisos sobre a posição">${p.avisos.map((a) => `<li class="${a.gravidade === 'ATENCAO' ? 'atencao' : 'info'}">${ic(a.gravidade === 'ATENCAO' ? 'alert' : 'info')}<span>${h(a.texto)}</span></li>`).join('')}</ul>`;
    return corpo;
  }

  const AUTOMATICAS_QUE_ENTRAM = new Set(['emissao_da_taxa', 'emissao_da_taxa_correcao', 'isencao_confirmada']);
  function textoDaMarca(m) {
    switch (m.tipo) {
      case 'NUMERO_DAR': return `DAR ${m.valor}`;
      case 'DA_CORRECAO': return 'da correção';
      case 'ISENTO_DE_TAXA': return `Isento de Taxa em ${R.data(m.data)}`;
      default: return `${m.rotulo} ${m.tipo === 'TAXA_VENCIDA' ? 'em ' : ''}${R.data(m.data)}`;
    }
  }
  const quem = (x) => (x.papel === 'Área' ? x.nome : x.nome ? `${x.nome} · ${x.papel}` : x.papel);

  function fluxograma(t, op) {
    const itens = [];
    for (const p of t.passagens) {
      if (p.etapa.tipo === 'AUTOMATICA' && !AUTOMATICAS_QUE_ENTRAM.has(p.etapa.id)) continue;
      const espera = p.etapa.tipo === 'ESPERA';
      const estado = p.atual ? (espera ? 'aguardando' : 'atual') : 'concluida';
      const marcas = p.marcasFinanceiras;
      const mk = (tp) => marcas.find((m) => m.tipo === tp);
      let fin = null;
      if (espera) fin = mk('PAGA_EM') ? textoDaMarca(mk('PAGA_EM')) : mk('VENCE_EM') ? textoDaMarca(mk('VENCE_EM')) : null;
      else if (mk('ISENTO_DE_TAXA')) fin = textoDaMarca(mk('ISENTO_DE_TAXA'));
      const dica = [`Entrada: ${R.dataHora(p.entrada)}`];
      if (!op) {
        if (p.saida) { dica.push(`Saída: ${R.dataHora(p.saida)}`); const d = R.duracao(p.duracaoSegundos); if (d) dica.push(`Duração: ${d}`); } else dica.push('Em andamento');
      } else dica.push(p.saida ? 'Concluída' : 'Em andamento');
      const pessoas = p.participantes.length ? p.participantes : p.responsaveis;
      if (pessoas.length) dica.push('Com quem: ' + pessoas.map(quem).join('; '));
      marcas.forEach((m) => dica.push(textoDaMarca(m)));
      let detalhe = null;
      if (p.participantes.length) { const c = p.participantes.filter((x) => x.estado === 'CONCLUIU').length; detalhe = p.atual ? `${c} de ${p.participantes.length} concluídos` : `${p.participantes.length} analistas`; }
      else if (p.atos.length) { const em = p.atos.filter((a) => a.ocorreu).map((a) => a.rotulo); detalhe = em.length ? em.join(', ') : null; }
      itens.push({ ramo: p.ramo, caixa: { rotulo: p.etapa.rotulo, detalhe, passagem: p.ciclo > 1 ? `${p.ciclo}ª passagem` : null, estado, texto: estado === 'atual' ? 'Etapa atual' : estado === 'aguardando' ? 'Aguardando' : 'Concluída', entrada: R.data(p.entrada), concluido: p.processoConcluido, fin, vencida: !!mk('TAXA_VENCIDA'), dica } });
    }
    const grupos = [];
    for (const it of itens) {
      const u = grupos[grupos.length - 1];
      if (it.ramo === 'CORRECAO') { if (u && u.faixa) u.caixas.push(it.caixa); else grupos.push({ faixa: true, caixas: [it.caixa] }); } else grupos.push({ faixa: false, caixa: it.caixa });
    }
    const final = t.final && t.final.tipo === 'FINAL' ? t.final : null;
    const seta = '<svg class="seta" viewBox="0 0 24 12" aria-hidden="true" focusable="false"><path d="M0 6h19M14 1l6 5-6 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    let uid = 0;
    const caixa = (c) => {
      uid += 1;
      const icone = c.estado === 'concluida' ? '✓' : c.estado === 'atual' ? '●' : '◷';
      return `<div class="caixa ${c.estado}" tabindex="0" aria-describedby="fx-${uid}">
        <span class="caixa-rotulo">${h(c.rotulo)}</span>${c.passagem ? `<span class="caixa-passagem">${c.passagem}</span>` : ''}${c.detalhe ? `<span class="caixa-detalhe">${h(c.detalhe)}</span>` : ''}
        <span class="caixa-data">${c.entrada}</span>${c.fin ? `<span class="caixa-fin">${h(c.fin)}</span>` : ''}
        ${c.vencida ? '<span class="caixa-vencida"><span class="icone-estado" aria-hidden="true">!</span>Taxa vencida</span>' : ''}
        <span class="caixa-estado"><span class="icone-estado" aria-hidden="true">${icone}</span>${c.texto}${c.concluido ? '<span> · Processo concluído</span>' : ''}</span>
        <span class="dica" role="tooltip" id="fx-${uid}">${c.dica.map((l) => `<span>${h(l)}</span>`).join('')}</span></div>`;
    };
    const total = itens.length;
    const atual = itens.find((i) => i.caixa.estado !== 'concluida');
    const resumo = `Fluxograma simplificado: ${total} ${total === 1 ? 'etapa percorrida' : 'etapas percorridas'}${atual ? `; etapa atual: ${atual.caixa.rotulo}` : ''}${final ? `; final: ${final.rotulo}` : ''}. A lista da seção Tramitação traz o mesmo conteúdo em texto.`;
    return `<app-fluxograma-simplificado><div class="fluxo" role="group" aria-label="${h(resumo)}"><ol class="fluxo-linha">
      ${grupos.map((g, i) => {
        const ultimo = i === grupos.length - 1;
        const s = !ultimo || final ? seta : '';
        if (!g.faixa) return `<li class="no">${caixa(g.caixa)}${s}</li>`;
        return `<li class="no faixa"><div class="faixa-quadro"><p class="faixa-rotulo">Correção do requerimento</p><ol class="faixa-linha" aria-label="Correção do requerimento">${g.caixas.map((c, j) => `<li class="no">${caixa(c)}${j < g.caixas.length - 1 ? seta : ''}</li>`).join('')}</ol></div>${s}</li>`;
      }).join('')}
      ${final ? `<li class="no final"><span class="final-rotulo">${h(final.rotulo)}</span><svg class="bola" viewBox="0 0 28 28" role="img" aria-label="Final: ${h(final.rotulo)}" focusable="false"><circle cx="14" cy="14" r="12" fill="#000"/></svg><span class="final-data muted">${R.data(final.encerradoEm)}</span></li>` : ''}
    </ol></div></app-fluxograma-simplificado>`;
  }

  function tramitacao(r, estado) {
    const t = M.tramitacao(r);
    const op = R.pode('restritoAoInteressado');
    const visiveis = estado.ocultar ? t.passagens.filter((p) => p.etapa.tipo !== 'AUTOMATICA' || p.atual || p.marcasFinanceiras.length) : t.passagens;
    const ocultas = t.passagens.length - t.passagens.filter((p) => p.etapa.tipo !== 'AUTOMATICA' || p.atual || p.marcasFinanceiras.length).length;
    const tomMarca = (m) => ({ TAXA_VENCIDA: 'red', DA_CORRECAO: 'amber', ISENTO_DE_TAXA: 'blue' }[m.tipo] || 'gray');
    const itens = visiveis.map((p) => `
      <li class="tram-item${p.ramo === 'CORRECAO' ? ' correcao' : ''}${p.atual ? ' atual' : ''}">
        <div class="tram-titulo"><b>${h(p.etapa.rotulo)}</b>${p.atual ? '<span class="tag lime">Etapa atual</span>' : ''}${p.ramo === 'CORRECAO' ? '<span class="tag amber">Ramo da correção</span>' : ''}${p.processoConcluido ? '<span class="tag dark">Processo concluído</span>' : ''}</div>
        ${p.ciclo > 1 ? `<p class="tram-volta">${p.ciclo}ª passagem${p.motivoDaVolta ? ': ' + h(p.motivoDaVolta.texto) : ''}</p>` : ''}
        <p class="tram-datas"><span>Entrada <time datetime="${p.entrada}">${R.dataHora(p.entrada)}</time></span>${op
          ? `<span>${p.saida ? 'Concluída' : 'Em andamento'}</span>`
          : p.saida ? `<span>Saída <time datetime="${p.saida}">${R.dataHora(p.saida)}</time></span>${R.duracao(p.duracaoSegundos) ? `<span>Duração ${R.duracao(p.duracaoSegundos)}</span>` : ''}` : '<span>Em andamento</span>'}</p>
        ${p.participantes.length ? `<ul class="tram-pessoas" aria-label="Participantes da etapa">${p.participantes.map((x) => `<li><span>${h(quem(x))}<span class="sr-only">: </span></span><span class="tag ${x.estado === 'CONCLUIU' ? 'lime' : 'amber'}">${x.estado === 'CONCLUIU' ? 'Concluiu' : 'Pendente'}</span></li>`).join('')}</ul>`
          : p.responsaveis.length ? `<p class="tram-quem"><span class="muted">Com quem: </span>${h(p.responsaveis.map(quem).join('; '))}</p>` : ''}
        ${p.atos.length ? `<ul class="tram-atos" aria-label="Atos da emissão">${p.atos.map((a) => `<li><span>${h(a.rotulo)}<span class="sr-only">: </span></span><span class="tag ${a.ocorreu ? 'lime' : 'gray'}">${a.estado === 'EMITIDO' ? 'Emitido' : 'Em andamento'}</span></li>`).join('')}</ul>` : ''}
        ${p.marcasFinanceiras.length ? `<ul class="tram-marcas-fin" aria-label="Marcas financeiras da etapa">${p.marcasFinanceiras.map((m) => `<li class="tag ${tomMarca(m)}">${m.tipo === 'TAXA_VENCIDA' ? ic('alert') : ''}${h(textoDaMarca(m))}</li>`).join('')}</ul>` : ''}
      </li>`).join('');
    return `<section class="tram panel" aria-labelledby="tram-titulo">
      <div class="tram-head"><h2 id="tram-titulo">${ic('flow')}Tramitação</h2>
        <div class="tram-acoes">${estado.aberta ? '<button type="button" class="btn sm" data-imprimir>Imprimir tramitação</button>' : ''}<button type="button" class="btn sm" data-alternar="tram" aria-expanded="${estado.aberta}">${estado.aberta ? 'Recolher' : 'Expandir'}</button></div></div>
      ${estado.aberta ? `<div class="tram-corpo">${estado.carregando ? carregando() : `
        ${t.estado === 'ATIVO' || t.estado === 'ENCERRADO' ? fluxograma(t, op) : ''}
        <div class="tram-filtro"><label><input type="checkbox" data-ocultar ${estado.ocultar ? 'checked' : ''}> Ocultar etapas automáticas</label>${estado.ocultar && ocultas > 0 ? `<span class="muted">${ocultas} ${ocultas === 1 ? 'etapa automática oculta' : 'etapas automáticas ocultas'}</span>` : ''}</div>
        <ol class="tram-lista" aria-label="Etapas percorridas, da mais antiga para a mais recente">${itens}</ol>
        ${t.final ? `<p class="tram-final">${ic('check')}<b>${h(t.final.rotulo)}</b> em <time datetime="${t.final.encerradoEm}">${R.data(t.final.encerradoEm)}</time>${t.final.tipo === 'FINAL' ? '<span class="tag dark">Final</span>' : ''}</p>` : ''}
        ${t.avisos.length ? `<ul class="tram-avisos" aria-label="Avisos sobre a tramitação">${t.avisos.map((a) => `<li class="${a.gravidade === 'ATENCAO' ? 'atencao' : 'info'}">${ic(a.gravidade === 'ATENCAO' ? 'alert' : 'info')}<span>${h(a.texto)}</span></li>`).join('')}</ul>` : ''}`}</div>` : ''}
    </section>`;
  }

  const SELO = { SEM_TAXA: ['Sem taxa', 'info', 'gray'], ISENTO: ['Isento de taxa', 'check', 'blue'], EM_ABERTO: ['Em aberto', 'clock', 'amber'], QUITADO: ['Quitado', 'check', 'lime'], VENCIDO: ['Vencido', 'alert', 'red'] };
  function financeiro(r, estado) {
    const f = M.financeiro(r);
    const [txt, icn, tom] = SELO[f.resumo];
    return `<section class="fin panel" aria-labelledby="fin-titulo">
      <div class="fin-head"><h2 id="fin-titulo">${ic('coins')}Taxas e pagamentos</h2><button type="button" class="btn sm" data-alternar="fin" aria-expanded="${estado.aberta}">${estado.aberta ? 'Recolher' : 'Expandir'}</button></div>
      ${estado.aberta ? `<div class="fin-corpo">${estado.carregando ? carregando(2) : `
        <p class="fin-resumo"><span class="muted">Situação financeira: </span><span class="tag ${tom}">${ic(icn)}${txt}</span></p>
        ${f.avisos.length ? `<ul class="fin-avisos" aria-label="Avisos sobre as taxas">${f.avisos.map((a) => `<li class="atencao">${ic('alert')}<span>${h(a.texto)}</span></li>`).join('')}</ul>` : ''}
        ${f.isencoes.length ? `<ul class="fin-isencoes" aria-label="Isenções">${f.isencoes.map((i) => `<li>${ic('check')}<span><b>${h(i.texto)}</b> em <time datetime="${i.data}">${R.data(i.data)}</time></span></li>`).join('')}</ul>` : ''}
        ${f.lancamentos.length ? `<table class="fin-tabela"><caption class="sr-only">Lançamentos de taxa, da emissão mais antiga para a mais recente</caption>
          <thead><tr><th scope="col">Taxa</th><th scope="col">Situação</th><th scope="col">Emitida em</th><th scope="col">Vence em</th><th scope="col">Paga em</th><th scope="col">Nº do DAR</th><th scope="col" class="num">Valor</th><th scope="col" class="num">Desconto</th></tr></thead>
          <tbody>${f.lancamentos.map((l) => `<tr${l.vencida ? ' class="vencida"' : ''}><th scope="row" class="fin-nome">${h(l.rotulo)}</th>
            <td data-label="Situação"><span class="tag ${l.situacao === 'PAGA' ? 'lime' : 'amber'}">${l.situacao === 'PAGA' ? 'Paga' : 'Aguardando pagamento'}</span>${l.vencidaPorData ? `<span class="tag red">${ic('alert')}Taxa vencida</span>` : ''}</td>
            <td data-label="Emitida em">${R.data(l.emitidaEm)}</td><td data-label="Vence em">${R.data(l.venceEm)}</td><td data-label="Paga em">${l.pagaEm ? R.data(l.pagaEm) : '—'}</td>
            <td data-label="Nº do DAR" class="num-dar">${h(l.numeroDar)}</td><td data-label="Valor" class="num">${R.reais(l.valor)}</td><td data-label="Desconto" class="num">${R.reais(l.desconto)}</td></tr>`).join('')}</tbody></table>`
          : f.resumo === 'SEM_TAXA' ? '<p class="fin-texto">Este requerimento não tem taxa registrada.</p>' : ''}`}</div>` : ''}
    </section>`;
  }

  function outrosDoProcesso(r) {
    const outros = (M.porProcesso.get(r.processo) || []).filter((x) => x.id !== r.id && M.podeVer(x));
    if (!outros.length) return '';
    return `<app-requerimentos-do-processo><section class="rdp panel" aria-labelledby="rdp-titulo">
      <div class="rdp-head"><h2 id="rdp-titulo">${ic('layers')}Outros requerimentos deste processo</h2><span class="muted">${R.plural(outros.length, 'requerimento', 'requerimentos')}</span></div>
      <ul class="rdp-lista">${outros.map((o) => { const s = M.resumoPosicao(o); return `<li><a class="rdp-numero" href="#/consulta/requerimentos/${o.id}">Requerimento ${h(o.requerimento)}</a>
        <app-onde-esta-agora><div class="onde-linha"><span class="ponto ${s.ponto}" role="img" aria-label="Estado: ${h(s.estado)}"></span><span class="onde-linha-texto"><b>${h(s.texto)}</b>${s.comQuem ? `<span class="muted"> · ${h(s.comQuem)}</span>` : ''}</span>${s.tipo ? `<span class="tag gray">${h(s.tipo)}</span>` : ''}</div></app-onde-esta-agora></li>`; }).join('')}</ul>
    </section></app-requerimentos-do-processo>`;
  }

  function objeto(r) {
    const o = M.objeto(r);
    return `<section aria-label="Objeto do requerimento"><div class="dash-sec-head"><h2>${ic('leaf')}Objeto do requerimento</h2></div>
      <div class="objeto-grid">
        <section class="objeto-card" aria-label="Objetivos"><header><span class="tile-icon">${ic('drop')}</span><h3>Objetivos</h3>${o.tiposObjetivo.length > 1 ? `<span class="contador" aria-label="${o.tiposObjetivo.length} objetivos">${o.tiposObjetivo.length}</span>` : ''}</header>
          <ul class="objeto-linhas">${o.tiposObjetivo.map(([t, x]) => `<li><span class="obj-tipo">${h(t)}</span><span class="obj-texto">${h(x)}</span></li>`).join('')}</ul></section>
        <section class="objeto-card" aria-label="Finalidade e atividade"><header><span class="tile-icon">${ic('bars')}</span><h3>Finalidade e atividade</h3></header>
          ${o.finalidades.map(([f, a]) => `<div class="obj-grupo"><p class="obj-finalidade">${h(f)}</p><ul class="obj-atividades"><li>${h(a)}</li></ul></div>`).join('')}</section>
      </div></section>`;
  }

  // ------------------------------------------------------------------ seção Documentos
  const CLASSE_EXT = { PDF: 'pdf', PLANILHA: 'xls', TEXTO: 'doc', IMAGEM: 'img', GEOMETRIA: 'geo', DESCONHECIDO: 'off' };
  const ORDEM_ORIGENS = ['DOCUMENTO_PROCESSO', 'DOCUMENTO_REQUERIMENTO', 'COMPLEMENTACAO', 'IMOVEL', 'REPRESENTANTE_LEGAL', 'RESPONSAVEL_TECNICO', 'SCORP'];
  const nomeDoc = (d) => d.nomeArquivo || d.titulo || `Documento ${d.id}`;
  const rotuloBloqueio = (d) => ({ INDISPONIVEL: 'arquivo indisponível', SIGILOSO: 'documento sigiloso', NAO_PDF: 'conversão indisponível' }[d.bloqueio] || null);
  const seraConvertido = (d) => d.bloqueio === null && ['PLANILHA', 'TEXTO', 'IMAGEM'].includes(d.tipoArquivo);

  function documentosSecao(r, el) {
    const resp = M.documentos(r);
    const st = { busca: '', origem: '', ordem: { campo: 'data', dir: 1 }, sel: new Set(resp.itens.filter((d) => d.selecionavelPorPadrao).map((d) => d.id)), geo: 'pronto' };
    const origens = [...new Map(resp.itens.map((d) => [d.origem, d.origem === 'SCORP' ? 'Pessoal' : d.origemDescricao]))].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    function listados() {
      const t = R.normalizar(st.busca);
      const l = resp.itens.filter((d) => (!st.origem || d.origem === st.origem) && (!t || [d.titulo, d.id, d.nomeArquivo].some((c) => R.normalizar(c).includes(t))));
      const { campo, dir } = st.ordem;
      return l.sort((a, b) => {
        let c;
        if (campo === 'data') c = a.data.localeCompare(b.data);
        else if (campo === 'origem') c = R.normalizar(a.origemDescricao).localeCompare(R.normalizar(b.origemDescricao), 'pt-BR');
        else c = R.normalizar(nomeDoc(a)).localeCompare(R.normalizar(nomeDoc(b)), 'pt-BR');
        return c * dir || ORDEM_ORIGENS.indexOf(a.origem) - ORDEM_ORIGENS.indexOf(b.origem) || a.id.localeCompare(b.id);
      });
    }
    const th = (campo, rotulo) => {
      const on = st.ordem.campo === campo;
      return `<th class="ordenavel" aria-sort="${on ? (st.ordem.dir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-ordem="${campo}">${rotulo} ${on ? ic(st.ordem.dir === 1 ? 'up' : 'down') : ''}</button></th>`;
    };
    function desenhar() {
      const l = listados();
      const selecionaveis = l.filter((d) => d.bloqueio === null);
      const todos = selecionaveis.length > 0 && selecionaveis.every((d) => st.sel.has(d.id));
      const t = resp.totais;
      const semConv = resp.itens.filter((d) => d.bloqueio === 'NAO_PDF').length;
      R.trocarHtml(el, `<section class="panel" aria-label="Documentos">
        <div class="dash-sec-head"><div><h2>${ic('plan')}Documentos</h2><p>${t.total} documento(s) · ${t.vigentes} vigente(s) · ${t.semEfeito} sem efeito · ${t.indisponiveis} indisponível(is)</p></div>
          <div class="row wrap"><button type="button" class="btn sm" data-padrao>${ic('refresh')}Seleção padrão</button><button type="button" class="btn sm quiet" data-limpar-sel>Limpar seleção</button></div></div>
        ${t.convertiveis > 0 ? `<div class="note amber docs-aviso convertiveis" role="status">${ic('convert')}<span>${t.convertiveis} documento(s) serão convertidos para PDF e identificados como convertidos no dossiê.</span></div>` : ''}
        ${semConv > 0 ? `<div class="note amber docs-aviso nao-pdf" role="status">${ic('info')}<span>${semConv} documento(s) não são PDF e não têm conversão disponível: ficam fora do dossiê.</span></div>` : ''}
        <div class="toolbar">
          <div class="search">${ic('search')}<input type="search" id="docs-busca" placeholder="Buscar por nome, arquivo ou ID" aria-label="Buscar documentos" value="${h(st.busca)}"></div>
          <select aria-label="Origem" id="docs-origem"><option value="">Todas as origens</option>${origens.map(([c, d]) => `<option value="${c}"${st.origem === c ? ' selected' : ''}>${h(d)}</option>`).join('')}</select>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th class="chk"><input type="checkbox" data-todos aria-label="Selecionar todos os documentos listados" ${todos ? 'checked' : ''} ${selecionaveis.length ? '' : 'disabled'}></th>${th('titulo', 'Documento')}${th('origem', 'Origem')}${th('data', 'Data')}<th>Sigilo</th><th class="acoes"><span class="sr-only">Ações</span></th></tr></thead>
          <tbody>${l.length ? l.map((d) => `<tr class="${st.sel.has(d.id) ? 'sel' : ''}${d.bloqueio ? ' bloqueado' : ''}${d.bloqueio === 'INDISPONIVEL' ? ' off' : ''}">
            <td class="chk"><input type="checkbox" data-doc="${d.id}" aria-label="Selecionar ${h(nomeDoc(d))}" ${st.sel.has(d.id) ? 'checked' : ''} ${d.bloqueio ? 'disabled' : ''}></td>
            <td><div class="doc-cell"><span class="ext ${CLASSE_EXT[d.tipoArquivo] || 'off'}">${h((d.extensao || '—').toUpperCase())}</span><span><b>${h(nomeDoc(d))}</b><small>ID ${d.id}${d.nomeArquivo && d.titulo ? ' · ' + h(d.titulo) : ''}${rotuloBloqueio(d) ? ` · <span class="doc-aviso-linha">${rotuloBloqueio(d)}</span>` : ''}${d.situacao === 'SUBSTITUIDO' ? ' · <span class="doc-aviso-linha">versão substituída</span>' : ''}${seraConvertido(d) ? ' · <span class="doc-aviso-linha etiqueta-conversao">será convertido para PDF</span>' : ''}</small></span></div></td>
            <td class="nowrap">${h(d.origemDescricao)}</td><td class="nowrap">${R.data(d.data)}</td>
            <td>${d.sigiloso ? `<span class="lock">${ic('lock')}Sigiloso</span>${!d.acessivel ? '<span class="cell-sub">Requer perfil autorizado</span>' : ''}` : '<span class="muted">Não</span>'}</td>
            <td class="nowrap acoes">${d.bloqueio !== 'INDISPONIVEL' ? `<button type="button" class="btn sm quiet visualizar" data-ver="${d.id}" aria-label="Visualizar ${h(nomeDoc(d))}">${ic('eye')}Visualizar</button>` : ''}</td></tr>`).join('')
          : `<tr><td colspan="6"><div class="empty"><h3>Nenhum documento com esses filtros</h3></div></td></tr>`}</tbody></table></div>
        <div class="table-foot"><span>Exibindo ${l.length} de ${resp.itens.length}</span><span>Ordem cronológica pela data da própria origem; sem data, ao final. O dossiê segue sempre essa ordem.</span></div>
        <div class="selbar"><div class="facts"><span><b>${st.sel.size}</b> selecionado(s)</span></div>
          <div class="row"><button type="button" class="btn lime" data-gerar ${st.sel.size ? '' : 'disabled'}>${ic('layers')}Gerar dossiê</button></div></div>
      </section>
      <section class="panel geometrias" aria-label="Geometrias">
        <div class="dash-sec-head"><div><h2>${ic('pin')}Geometrias</h2><p>SHP, KML e KMZ do requerimento. Não entram no dossiê: são baixadas à parte, num arquivo ZIP.</p></div>
          <button type="button" class="btn sm baixar-geometrias" data-geo ${st.geo === 'baixando' ? 'disabled' : ''}>${ic('download')}${st.geo === 'baixando' ? 'Preparando o ZIP…' : 'Baixar geometrias'}</button></div>
        ${st.geo === 'baixando' ? '<p class="muted geometrias-status" role="status">Obtendo os arquivos e montando o ZIP. Pode levar alguns instantes.</p>' : st.geo === 'baixado' ? `<p class="muted geometrias-status" role="status">${ic('check')} Download simulado: geometrias-${r.processo.replace('/', '-')}.zip</p>` : ''}
        <div class="table-wrap"><table><thead><tr><th>Arquivo</th><th>Origem</th><th>Data</th><th>Tamanho</th></tr></thead><tbody>
          ${resp.geometrias.map((g) => `<tr><td><div class="doc-cell"><span class="ext geo">${g.extensao.toUpperCase()}</span><span><b>${h(g.nomeArquivo)}</b><small>ID ${g.id} · ${h(g.titulo)}</small></span></div></td><td class="nowrap">${h(g.origemDescricao)}</td><td class="nowrap">${R.data(g.data)}</td><td class="nowrap">${Math.max(1, Math.round(g.tamanho / 1024))} KB</td></tr>`).join('')}
        </tbody></table></div>
      </section>`);
    }
    el.addEventListener('input', (e) => { if (e.target.id === 'docs-busca') { st.busca = e.target.value; desenhar(); } });
    el.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'docs-origem') { st.origem = t.value; desenhar(); }
      else if (t.dataset.doc) { if (t.checked) st.sel.add(t.dataset.doc); else st.sel.delete(t.dataset.doc); desenhar(); }
      else if (t.hasAttribute('data-todos')) { listados().filter((d) => d.bloqueio === null).forEach((d) => (t.checked ? st.sel.add(d.id) : st.sel.delete(d.id))); desenhar(); }
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ordem) { const c = b.dataset.ordem; st.ordem = { campo: c, dir: st.ordem.campo === c ? -st.ordem.dir : 1 }; desenhar(); }
      else if (b.hasAttribute('data-padrao')) { st.sel = new Set(resp.itens.filter((d) => d.selecionavelPorPadrao).map((d) => d.id)); desenhar(); }
      else if (b.hasAttribute('data-limpar-sel')) { st.sel.clear(); desenhar(); }
      else if (b.dataset.ver) { const d = resp.itens.find((x) => x.id === b.dataset.ver); visualizar(r, d, st, desenhar); }
      else if (b.hasAttribute('data-gerar')) { const docs = listadosTodos().filter((d) => st.sel.has(d.id)); R.dossie.gerar(r, docs); }
      else if (b.hasAttribute('data-geo')) { st.geo = 'baixando'; desenhar(); await R.atraso(900); st.geo = 'baixado'; M.registrar('GEOMETRIAS', 'Geometrias baixadas', r, { detalhe: 'ZIP com 2 arquivos' }); desenhar(); }
    });
    function listadosTodos() { const s = st.ordem; st.ordem = { campo: 'data', dir: 1 }; const b = st.busca, o = st.origem; st.busca = ''; st.origem = ''; const l = listados(); st.ordem = s; st.busca = b; st.origem = o; return l; }
    desenhar();
  }

  /** visualizador-documento.component: o protótipo abre sempre o mesmo PDF fictício. */
  function visualizar(r, d, st, redesenhar) {
    const camada = document.getElementById('camada');
    const anterior = document.activeElement;
    const tipo = (d.extensao || '').toUpperCase();
    const sigiloso = d.bloqueio === 'SIGILOSO';
    const semConversao = d.bloqueio === 'NAO_PDF';
    const fechar = () => { camada.innerHTML = ''; document.removeEventListener('keydown', esc); anterior && anterior.focus && anterior.focus(); };
    const esc = (e) => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', esc);
    const pode = d.bloqueio === null;
    const corpo = () => sigiloso ? `<div class="vis-estado"><div class="alert vis-sigiloso" role="alert">${ic('lock')}<span>Este documento é sigiloso e não está disponível para o seu perfil.</span></div></div>`
      : semConversao ? `<div class="vis-estado"><div class="note amber vis-sem-conversao" role="status">${ic('info')}<span>Este tipo de arquivo (${tipo}) não tem conversão para PDF: baixe o original para abri-lo.</span></div><dl class="vis-ficha"><div><dt>Arquivo</dt><dd>${h(d.nomeArquivo)}</dd></div><div><dt>Tipo</dt><dd>${tipo}</dd></div></dl><button type="button" class="btn sm" disabled>${ic('download')}Baixar original</button></div>`
      : `<iframe src="assets/documento-demonstracao.pdf" title="Visualização de ${h(nomeDoc(d))}"></iframe>`;
    const desenhar = () => {
      camada.innerHTML = `<div class="vis-fundo" data-fundo><section class="previa visualizador" role="dialog" aria-modal="true" aria-labelledby="vis-titulo" tabindex="-1">
        <header><div class="vis-titulo"><span class="ext ${CLASSE_EXT[d.tipoArquivo] || 'off'}">${tipo}</span><div><h2 id="vis-titulo" style="font-size: 16px">${h(nomeDoc(d))}</h2><small class="muted">ID ${d.id} · ${h(d.origemDescricao)}</small></div></div>
          <div class="row">${pode ? `<button type="button" class="btn sm vis-selecao" data-sel aria-pressed="${st.sel.has(d.id)}">${ic(st.sel.has(d.id) ? 'close' : 'check')}${st.sel.has(d.id) ? 'Tirar do dossiê' : 'Incluir no dossiê'}</button>` : ''}<button type="button" class="icon-btn" aria-label="Fechar" data-fechar>${ic('close')}</button></div></header>
        ${seraConvertido(d) ? `<div class="note amber vis-faixa" role="status">${ic('convert')}<span>Versão convertida para PDF a partir de ${tipo}. O arquivo original não foi alterado.</span></div>` : ''}
        ${corpo()}</section></div>`;
      camada.querySelector('[data-fechar]').focus();
    };
    camada.onclick = (e) => {
      if (e.target.hasAttribute('data-fundo') || e.target.closest('[data-fechar]')) fechar();
      else if (e.target.closest('[data-sel]')) { if (st.sel.has(d.id)) st.sel.delete(d.id); else st.sel.add(d.id); redesenhar(); desenhar(); }
    };
    desenhar();
    M.registrar('VISUALIZACAO', 'Visualização', r, { arquivo: d.nomeArquivo || 'Documento sigiloso', sigiloso: d.sigiloso });
  }

  R.telas.detalhe = {
    mostrar(main, [idTexto]) {
      const r = M.porId.get(+idTexto);
      const ant = R.anterior || '';
      if (!ant.startsWith('/consulta/requerimentos')) {
        R.voltarPara = ant.startsWith('/painel/caixas') ? { rota: R.anteriorBruto, rotulo: 'Voltar para as caixas dos analistas' }
          : ant === '/caixa' ? { rota: '/caixa', rotulo: 'Voltar para a minha caixa' }
          : ant === '/dossies' ? { rota: '/dossies', rotulo: 'Voltar para os dossiês gerados' }
          : { rota: '/consulta', rotulo: 'Voltar para a consulta' };
      }
      const voltar = R.voltarPara;
      if (!r || !M.podeVer(r)) {
        main.innerHTML = `<a class="backlink" href="#${voltar.rota}">${ic('left')}${voltar.rotulo}</a><section class="panel" aria-label="Requerimento indisponível"><div class="empty"><span class="tile-icon">${ic('alert')}</span><h3>Não foi possível abrir o requerimento</h3><p role="alert">${r ? 'Este processo não tem você como interessado.' : 'Requerimento não encontrado.'}</p><p style="margin-top: 14px"><a class="btn" href="#/consulta">Voltar para a consulta</a></p></div></section>`;
        return;
      }
      document.title = `Processo ${r.processo} · Consulta · SIGRASTRO`;
      R.registrarRecente(r);
      M.registrar('TRAMITACAO', 'Posição na tramitação', r, { detalhe: 'Tramitação completa' });
      const gestor = R.pode('verResponsavelTarefa');
      const doc = R.formatarDoc(r.interessado.cpfCnpj);
      const p = M.posicao(r);
      let tarefa;
      if (p.estado === 'ATIVO') {
        tarefa = `<div class="kv-grid"><div class="kv" style="grid-column: 1 / -1"><span>Tarefa</span><b>${h(p.etapaAtual.rotulo)}</b></div><div class="kv"><span>Desde</span><b>${R.dataHora(r.desde)}</b></div>${gestor ? `<div class="kv responsavel"><span>Responsável</span><b>${h(p.multiInstancia ? p.multiInstancia.participantes.filter((x) => !x.concluiu).map((x) => x.nome).join(', ') : p.etapaAtual.responsavel)}</b></div>` : ''}</div>`;
      } else tarefa = '<p class="muted glass-text">Sem tarefa ativa. A instância pode estar encerrada ou o requerimento ainda não foi enviado ao fluxo.</p>';
      if (p.estado === 'CONCLUIDO') tarefa = `<div class="kv-grid"><div class="kv" style="grid-column: 1 / -1"><span>Tarefa</span><b>Verificação da revisão do processo</b></div><div class="kv"><span>Desde</span><b>${R.dataHora(r.desde)}</b></div>${gestor ? `<div class="kv responsavel"><span>Responsável</span><b>${h(M.nomeResp(r.resp))}</b></div>` : ''}</div>`;
      main.innerHTML = `<a class="backlink" href="#${voltar.rota}">${ic('left')}${h(voltar.rotulo)}</a>
        <section aria-label="Processo ${h(r.processo)}">
        ${R.quadroTopo({
          alto: false, sobretitulo: `Processo · ${r.tipoRequerimento}`, titulo: r.processo, descricao: `${r.interessado.nome} · ${r.tipoProcesso}`,
          etiquetas: `${R.tagSituacao(r.situacao)}${r.prioritario ? `<span class="tag blue prioridade" title="Pessoa idosa">${ic('check')}Atendimento prioritário</span>` : '<span class="tag gray prioridade">Atendimento normal</span>'}`,
          conteudo: `<div class="glass-row">
            <div class="glass"><div class="glass-title"><span class="coin">${ic('building')}</span>Interessado</div><div class="kv-grid"><div class="kv" style="grid-column: 1 / -1"><span>Nome</span><b>${h(r.interessado.nome)}</b></div><div class="kv"><span>CPF/CNPJ</span><b class="num">${h(doc)}</b></div></div></div>
            <div class="glass"><div class="glass-title"><span class="coin">${ic('calendar')}</span>Datas e identificação</div><div class="kv-grid"><div class="kv"><span>Abertura</span><b>${R.data(r.protocolo)}</b></div><div class="kv"><span>Última atualização</span><b>${R.data(r.atualizacao)}</b></div><div class="kv"><span>Nº do requerimento</span><b class="num">${h(r.requerimento)}</b></div><div class="kv"><span>Tipo do requerimento</span><b>${h(r.tipoRequerimento)}</b></div></div></div>
            <div class="glass"><div class="glass-title"><span class="coin">${ic('flow')}</span>Tarefa atual</div>${tarefa}</div>
          </div>`,
        })}
        ${R.folha(`<app-onde-esta-agora class="completo"><section class="onde panel" aria-labelledby="onde-titulo"><div class="onde-head"><h2 id="onde-titulo">${ic('flow')}Onde está agora</h2><span class="muted onde-modelo">Outorga de recursos hídricos</span></div><div id="onde-corpo">${carregando()}</div></section></app-onde-esta-agora>
          <app-tramitacao id="sec-tram"></app-tramitacao>
          <app-financeiro id="sec-fin"></app-financeiro>
          ${outrosDoProcesso(r)}
          ${objeto(r)}
          <app-documentos-secao id="sec-docs"></app-documentos-secao>`)}
        </section>`;
      const tram = { aberta: true, ocultar: true, carregando: true };
      const fin = { aberta: true, carregando: true };
      const elT = main.querySelector('#sec-tram');
      const elF = main.querySelector('#sec-fin');
      const desT = () => (elT.innerHTML = tramitacao(r, tram));
      const desF = () => (elF.innerHTML = financeiro(r, fin));
      desT(); desF();
      documentosSecao(r, main.querySelector('#sec-docs'));
      setTimeout(() => {
        if (!main.isConnected) return;
        main.querySelector('#onde-corpo').innerHTML = ondeEstaAgora(r);
        tram.carregando = false; fin.carregando = false; desT(); desF();
      }, 260);
      elT.addEventListener('click', (e) => {
        if (e.target.closest('[data-alternar]')) { tram.aberta = !tram.aberta; desT(); }
        else if (e.target.closest('[data-imprimir]')) { document.body.classList.add('imprimindo-tramitacao'); window.addEventListener('afterprint', () => document.body.classList.remove('imprimindo-tramitacao'), { once: true }); window.print(); }
      });
      elT.addEventListener('change', (e) => { if (e.target.hasAttribute('data-ocultar')) { tram.ocultar = e.target.checked; desT(); } });
      elF.addEventListener('click', (e) => { if (e.target.closest('[data-alternar]')) { fin.aberta = !fin.aberta; desF(); } });
    },
  };

  R.rota(/^\/consulta$/, R.telas.consulta, { titulo: 'Consulta' });
  R.rota(/^\/consulta\/requerimentos\/(\d+)$/, R.telas.detalhe, { titulo: 'Requerimento' });
})();
