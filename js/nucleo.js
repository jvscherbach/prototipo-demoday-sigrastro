/*
 * Núcleo do protótipo do SIGRASTRO: formatação (shared/formato.ts), ícones (sprite-icones.component.ts), toasts,
 * perfis e permissões (core/usuario.model.ts, guards.ts, layout/menu.ts), barra do topo (shell) e rotas por hash.
 * Script clássico (sem módulos), para abrir também por file://.
 */
(function () {
  'use strict';
  const R = (window.R = window.R || {});

  // ------------------------------------------------------------------ utilidades
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  R.h = (v) => (v === null || v === undefined ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]));
  R.icone = (nome, classe) => `<app-icone><svg class="icon${classe ? ' ' + classe : ''}" aria-hidden="true"><use href="#i-${nome}"></use></svg></app-icone>`;
  R.atraso = (ms) => new Promise((ok) => setTimeout(ok, ms));
  R.normalizar = (t) => (t || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  R.plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // ------------------------------------------------------------------ relógio fixo e formatação (pt-BR, Cuiabá)
  R.HOJE_ISO = '2026-11-26T09:40';
  R.HOJE_MS = Date.UTC(2026, 10, 26, 9, 40);
  const DIA = 86400000;
  R.DIA = DIA;
  const RE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;
  R.ms = (iso) => { const m = RE.exec(iso || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : NaN; };
  R.data = (iso) => { const m = RE.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'; };
  R.dataHora = (iso) => { const m = RE.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4] || '00'}:${m[5] || '00'}` : '—'; };
  R.isoDe = (ms) => new Date(ms).toISOString().slice(0, 16);
  R.diasDesde = (iso) => Math.max(0, Math.floor((R.HOJE_MS - R.ms(iso)) / DIA));
  /** "há 3 dias", "há 5 h" (tempoDesde de formato.ts, com o relógio fixo do protótipo). */
  R.tempoDesde = (iso) => {
    const min = Math.floor(Math.max(0, R.HOJE_MS - R.ms(iso)) / 60000);
    if (min < 1) return 'agora há pouco';
    if (min < 60) return `há ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'há 1 dia' : `há ${d} dias`;
  };
  /** duracaoLegivel de formato.ts. */
  R.duracao = (seg) => {
    if (seg === null || seg === undefined || seg < 0) return '';
    const mt = Math.floor(seg / 60);
    if (mt < 1) return 'menos de 1 min';
    const d = Math.floor(mt / 1440), h = Math.floor((mt % 1440) / 60), m = mt % 60;
    const u = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    if (d > 0) return h > 0 ? `${u(d, 'dia', 'dias')} e ${h} h` : u(d, 'dia', 'dias');
    if (h > 0) return m > 0 ? `${h} h e ${m} min` : `${h} h`;
    return `${m} min`;
  };
  R.reais = (v) => (v === null || v === undefined ? 'Não informado' : 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
  R.textoDosDias = (d) => (d <= 0 ? 'hoje' : d === 1 ? '1 dia' : `${d} dias`);
  R.MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  R.MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  /** Máscaras de digitação (formato.ts). */
  R.mascararNumero = (t) => { const d = t.replace(/\D/g, '').slice(0, 10); return d.length > 4 ? `${d.slice(0, -4)}/${d.slice(-4)}` : d; };
  R.mascararCpfCnpj = (t) => {
    const d = t.replace(/\D/g, '').slice(0, 14);
    if (d.length <= 11) return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d{1,2})$/, '$1.$2.$3-$4');
    return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3/$4').replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d{1,2})$/, '$1.$2.$3/$4-$5');
  };
  R.formatarDoc = (d) => R.mascararCpfCnpj(d || '');
  /** tomDaSituacao de formato.ts. */
  R.tomDaSituacao = (c) => {
    if (c === 'EM_ANALISE' || c === 'EM_REVISAO' || c === 'EM_CORRECAO') return 'lime';
    if (c === 'CONCLUIDO') return 'dark';
    if (c.startsWith('CANCELADO')) return 'red';
    if (c.startsWith('AGUARDANDO')) return 'amber';
    return 'gray';
  };
  R.tagSituacao = (s) => `<span class="tag ${R.tomDaSituacao(s.codigo)}"><span class="dot"></span>${R.h(s.descricao)}</span>`;

  // ------------------------------------------------------------------ sprite de ícones (sprite-icones.component.ts)
  R.SPRITE = `<svg class="svg-defs" aria-hidden="true"><defs>
<symbol id="i-grid" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></symbol>
<symbol id="i-plan" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></symbol>
<symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></symbol>
<symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></symbol>
<symbol id="i-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
<symbol id="i-up" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></symbol>
<symbol id="i-left" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></symbol>
<symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></symbol>
<symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/></symbol>
<symbol id="i-search" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></symbol>
<symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></symbol>
<symbol id="i-download" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></symbol>
<symbol id="i-settings" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="m12 2 2 3 3-1 1 3 3 2-1 3 1 3-3 2-1 3-3-1-2 3-2-3-3 1-1-3-3-2 1-3-1-3 3-2 1-3 3 1z"/></symbol>
<symbol id="i-license" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="m8.5 14.5 2.3 2.3 4.7-4.7"/></symbol>
<symbol id="i-leaf" viewBox="0 0 24 24"><path d="M4.5 19.5C4.5 11 9.5 5 20 4c-.8 10.5-6.5 15.5-15.5 15.5z"/><path d="M4.5 19.5 13.5 10.5"/></symbol>
<symbol id="i-drop" viewBox="0 0 24 24"><path d="M12 3s-6.5 6.8-6.5 11.2a6.5 6.5 0 0 0 13 0C18.5 9.8 12 3 12 3z"/><path d="M9 15a3 3 0 0 0 3 3"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></symbol>
<symbol id="i-bars" viewBox="0 0 24 24"><path d="M4 20h16M7 16V9M12 16V5M17 16v-4"/></symbol>
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14m-5-5 5 5-5 5"/></symbol>
<symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></symbol>
<symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></symbol>
<symbol id="i-layers" viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/></symbol>
<symbol id="i-flow" viewBox="0 0 24 24"><rect x="3" y="4" width="6" height="5" rx="1.2"/><rect x="15" y="15" width="6" height="5" rx="1.2"/><path d="M6 9v4a2 2 0 0 0 2 2h7"/><path d="m13 13 2 2-2 2"/></symbol>
<symbol id="i-alert" viewBox="0 0 24 24"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/></symbol>
<symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
<symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.6-4.5L3 9M3 4v5h5M4 13a8 8 0 0 0 14.6 4.5L21 15M21 20v-5h-5"/></symbol>
<symbol id="i-logout" viewBox="0 0 24 24"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/></symbol>
<symbol id="i-building" viewBox="0 0 24 24"><path d="M4 21V5l8-2v18M12 9h8v12M8 8h.01M8 12h.01M8 16h.01M16 13h.01M16 17h.01M2 21h20"/></symbol>
<symbol id="i-convert" viewBox="0 0 24 24"><path d="M4 7h12l-3-3M20 17H8l3 3"/></symbol>
<symbol id="i-file" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></symbol>
<symbol id="i-image" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></symbol>
<symbol id="i-package" viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/></symbol>
<symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 4.6 3.4 8.2 8 9 4.6-.8 8-4.4 8-9V6z"/><path d="m9 12 2 2 4-4"/></symbol>
<symbol id="i-export" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 18v-6m-3 3 3 3 3-3"/></symbol>
<symbol id="i-link" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></symbol>
<symbol id="i-coins" viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></symbol>
<symbol id="i-sparkle" viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></symbol>
</defs></svg>`;

  R.marca = (tamanho = 36) =>
    `<app-marca><img class="escudo" src="assets/img/sigrastro-escudo.svg" alt="" style="width:${tamanho}px;height:${tamanho}px"><span class="wm"><span class="l">SIG</span>RASTRO</span></app-marca>`;

  /** quadro-topo.component.ts */
  R.quadroTopo = ({ sobretitulo = 'Vistas do Processo', titulo, descricao = '', alto = true, etiquetas = '', conteudo = '', cabecalho = null }) => `
    <app-quadro-topo><div class="dash-hero${alto ? ' tall' : ''}">
      <img class="dash-scene" src="assets/img/cerrado.svg" alt="">
      <div class="dash-hero-inner">
        <div class="dash-hero-top">
          ${cabecalho || `<div class="dash-headline">
            <span class="eyebrow">${R.h(sobretitulo)}</span>
            <h1 style="margin-top: 6px">${R.h(titulo)}</h1>
            <p>${R.h(descricao)}</p>
            <div class="tags">${etiquetas}</div>
          </div>`}
        </div>
        ${conteudo}
      </div>
    </div></app-quadro-topo>`;
  R.folha = (html) => `<app-folha-sobreposta><div class="dash-sheet">${html}</div></app-folha-sobreposta>`;

  // ------------------------------------------------------------------ toasts (toast.service.ts)
  let idToast = 1;
  let toasts = [];
  function desenharToasts() {
    const pilha = document.getElementById('toasts');
    if (!pilha) return;
    pilha.innerHTML = toasts
      .map((t) => `<div class="toast${t.tipo === 'erro' ? ' erro' : ''}" role="${t.tipo === 'erro' ? 'alert' : 'status'}">${R.h(t.texto)}${t.acao ? `<button type="button" class="toast-acao" data-toast="${t.id}">${R.h(t.acao.rotulo)}</button>` : ''}</div>`)
      .join('');
  }
  function mostrar(texto, tipo, ms, acao) {
    const id = idToast++;
    toasts = [...toasts.slice(-2), { id, texto, tipo, acao }];
    desenharToasts();
    setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); desenharToasts(); }, ms);
  }
  R.toast = { info: (t, acao) => mostrar(t, 'info', acao ? 10000 : 3200, acao), erro: (t) => mostrar(t, 'erro', 6000) };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-toast]');
    if (!b) return;
    const t = toasts.find((x) => String(x.id) === b.dataset.toast);
    toasts = toasts.filter((x) => x !== t);
    desenharToasts();
    t && t.acao && t.acao.aoClicar();
  });

  // ------------------------------------------------------------------ perfis (api-simulada.ts) e menu (menu.ts)
  const BASE = { verSigilosos: false, verAuditoriaAcessos: false, acessarConfiguracoes: false, restritoAoInteressado: false, verResponsavelTarefa: false, verPainel: false, verCaixa: false };
  R.PERFIS = {
    operador: {
      chave: 'operador', login: 'interessado.exemplo', nome: 'Interessado Exemplo', perfil: 'OPERADOR', perfilDescricao: 'Interessado',
      frase: 'Acompanha os próprios processos: onde estão, por onde passaram, taxas e documentos.',
      permissoes: { ...BASE, restritoAoInteressado: true },
    },
    analista: {
      chave: 'analista', login: 'analista.aurora', nome: 'Analista Aurora', perfil: 'ANALISTA', perfilDescricao: 'Analista', responsavel: 'a01',
      frase: 'Trabalha a própria caixa: os processos na posse dele, por etapa, com o que chegou e o que voltou.',
      permissoes: { ...BASE, verCaixa: true },
    },
    gestor: {
      chave: 'gestor', login: 'gestor.demo', nome: 'Gestor Demonstração', perfil: 'OPERADOR_SIGILO', perfilDescricao: 'Gestor',
      frase: 'Vê tudo: consulta completa, painel com os gráficos e as caixas de cada analista.',
      permissoes: { ...BASE, verSigilosos: true, verResponsavelTarefa: true, verPainel: true },
    },
  };
  const MENU = [
    { rotulo: 'Minha caixa', icone: 'plan', rota: '/caixa', permissao: 'verCaixa' },
    { rotulo: 'Consulta', icone: 'search', rota: '/consulta' },
    { rotulo: 'Dossiês gerados', icone: 'layers', rota: '/dossies' },
    { rotulo: 'Painel', icone: 'bars', rota: '/painel', permissao: 'verPainel' },
    { rotulo: 'Auditoria', icone: 'shield', rota: '/auditoria/documentos', prefixoAtivo: '/auditoria', ocultoComPermissao: 'verCaixa' },
    { rotulo: 'Configurações', icone: 'settings', rota: '/configuracoes', permissao: 'acessarConfiguracoes' },
    { rotulo: 'Minha conta', icone: 'user', rota: '/conta', apenasIcone: true },
  ];
  R.menuDoPerfil = (p) => MENU.filter((i) => (!i.permissao || p.permissoes[i.permissao]) && !(i.ocultoComPermissao && p.permissoes[i.ocultoComPermissao]));
  R.destinoInicial = (p) => (p && p.permissoes.verCaixa ? '/caixa' : '/consulta');

  const CHAVE = 'rastro.prototipo.perfil';
  R.perfil = null;
  try { R.perfil = R.PERFIS[sessionStorage.getItem(CHAVE)] || null; } catch (e) { R.perfil = null; }
  R.entrarComo = (chave) => {
    R.perfil = R.PERFIS[chave];
    try { sessionStorage.setItem(CHAVE, chave); } catch (e) { /* sem sessionStorage, vale até recarregar */ }
    R.aoTrocarPerfil && R.aoTrocarPerfil();
    R.ir(R.destinoInicial(R.perfil));
  };
  R.trocarPerfil = () => {
    R.perfil = null;
    try { sessionStorage.removeItem(CHAVE); } catch (e) { /* nada */ }
    R.aoTrocarPerfil && R.aoTrocarPerfil();
    R.ir('/entrada');
  };
  R.pode = (permissao) => !!(R.perfil && R.perfil.permissoes[permissao]);

  // ------------------------------------------------------------------ rotas por hash
  R.rotas = [];
  R.rota = (padrao, tela, opcoes = {}) => R.rotas.push({ padrao, tela, ...opcoes });
  R.ir = (caminho) => { if (location.hash === '#' + caminho) R.desenhar(); else location.hash = caminho; };
  R.lerHash = () => {
    const bruto = decodeURIComponent((location.hash || '').replace(/^#/, '')) || '/';
    const [caminho, consulta] = bruto.split('?');
    const params = {};
    new URLSearchParams(consulta || '').forEach((v, k) => (params[k] = v));
    return { caminho: caminho || '/', params, bruto };
  };
  R.montarHash = (caminho, params) => {
    const q = Object.entries(params || {}).filter(([, v]) => v !== '' && v !== null && v !== undefined);
    return caminho + (q.length ? '?' + q.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&') : '');
  };
  /** Troca a URL sem redesenhar a tela (filtros que só atualizam um pedaço). */
  R.substituirHash = (caminho, params) => {
    const alvo = '#' + R.montarHash(caminho, params);
    if (location.hash !== alvo) history.replaceState(null, '', alvo);
    R.anteriorBruto = R.montarHash(caminho, params);
  };

  let telaAtual = null;
  R.anterior = null;
  R.desenhar = () => {
    const { caminho, params } = R.lerHash();
    const raiz = document.getElementById('app');
    if (telaAtual && telaAtual.sair) telaAtual.sair();
    telaAtual = null;
    const atalho = /^\/entrar\/(interessado|operador|analista|gestor)$/.exec(caminho);
    if (atalho) { R.entrarComo(atalho[1] === 'interessado' ? 'operador' : atalho[1]); return; }
    if (!R.perfil) {
      if (caminho !== '/entrada') { history.replaceState(null, '', '#/entrada'); }
      R.telas.entrada.mostrar(raiz);
      return;
    }
    if (caminho === '/entrada' || caminho === '/') return R.ir(R.destinoInicial(R.perfil));
    let achada = null, args = null;
    for (const r of R.rotas) {
      const m = r.padrao.exec(caminho);
      if (m) { achada = r; args = m.slice(1); break; }
    }
    if (!achada) return R.ir(R.destinoInicial(R.perfil));
    if ((achada.permissao && !R.pode(achada.permissao)) || (achada.ocultoComPermissao && R.pode(achada.ocultoComPermissao))) {
      R.toast.erro('Seu perfil não tem permissão para acessar esta área.');
      return R.ir(R.destinoInicial(R.perfil));
    }
    R.shell(raiz, caminho);
    const main = document.createElement('main');
    const velho = raiz.querySelector('main');
    velho.replaceWith(main);
    document.title = (achada.titulo ? achada.titulo + ' · ' : '') + 'SIGRASTRO';
    telaAtual = achada.tela;
    achada.tela.mostrar(main, args, params);
    if (!R.manterRolagem) window.scrollTo(0, 0);
    R.manterRolagem = false;
    R.anterior = caminho;
    R.anteriorBruto = R.lerHash().bruto;
  };
  window.addEventListener('hashchange', R.desenhar);

  // ------------------------------------------------------------------ barra do topo (shell.component.html)
  let shellDoPerfil = null;
  R.shell = (raiz, caminho) => {
    const p = R.perfil;
    if (shellDoPerfil !== p || !raiz.querySelector('.shell')) {
      shellDoPerfil = p;
      const iniciais = p.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');
      raiz.innerHTML = `
        <div class="shell">
          <header class="top">
            <a class="logo" href="#${R.destinoInicial(p)}" aria-label="SIGRASTRO, início">${R.marca(36)}</a>
            <nav class="nav" aria-label="Principal">
              ${R.menuDoPerfil(p).map((i) => `<a href="#${i.rota}" data-rota="${i.prefixoAtivo || i.rota}"${i.apenasIcone ? ` class="so-icone" title="${i.rotulo}"` : ''}>${R.icone(i.icone)}<span>${i.rotulo}</span></a>`).join('')}
            </nav>
            <div class="top-dir">
              <div id="indicador-dossie"></div>
              <div class="who">
                <span class="perfil-chip">${R.h(p.perfilDescricao)}</span>
                <span class="who-nome">${R.h(p.nome)}</span>
                <b class="avatar" aria-hidden="true">${R.h(iniciais)}</b>
                <button type="button" class="trocar" data-trocar-perfil>Trocar perfil</button>
              </div>
            </div>
          </header>
          <main></main>
        </div>
        <footer class="rodape-prototipo"><span class="selo-prototipo">${R.icone('info')}Protótipo de demonstração com dados fictícios</span></footer>`;
      raiz.querySelector('[data-trocar-perfil]').addEventListener('click', R.trocarPerfil);
      R.dossie && R.dossie.desenharIndicador();
    }
    raiz.querySelectorAll('.nav a').forEach((a) => {
      const base = a.dataset.rota;
      const ativo = caminho === base || caminho.startsWith(base + '/');
      if (ativo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  };

  R.telas = {};
})();
