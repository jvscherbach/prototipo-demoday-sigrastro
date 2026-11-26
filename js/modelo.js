/*
 * Modelo do protótipo: transforma a massa fictícia de js/dados.js nas mesmas estruturas que a API do SIGRASTRO devolve
 * (requerimento, posição, tramitação, financeiro, documentos, painel e caixa), respeitando o que cada perfil pode ver.
 * Tudo é determinístico: o que não está em dados.js sai de um gerador com semente fixa pelo id do requerimento.
 */
(function () {
  'use strict';
  const R = window.R;
  const D = window.RASTRO_DADOS;
  const M = (R.M = {});

  M.ETAPAS = D.etapas;
  const E = Object.fromEntries(D.etapas.map((e, i) => [e.id, i]));
  M.E = E;
  M.RESP = D.responsaveis;
  const RAMO_CORRECAO = new Set([E.correcao_do_requerimento, E.emissao_da_taxa_correcao, E.aguardando_pagamento_correcao]);
  M.ETAPAS_DO_ANALISTA = [E.aceite_pelo_analista, E.analise_do_processo];

  /** Gerador com semente (mulberry32) para os detalhes de cada requerimento. */
  M.semente = (n) => {
    let a = n * 2654435761;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const SITUACAO = {
    [E.cadastro_do_requerimento]: ['EM_CADASTRO', 'Em cadastro'],
    [E.conferencia_dos_documentos]: ['EM_CONFERENCIA', 'Em conferência'],
    [E.emissao_da_taxa]: ['AGUARDANDO_PAGAMENTO_DE_TAXAS', 'Aguardando pagamento de taxas'],
    [E.aguardando_pagamento]: ['AGUARDANDO_PAGAMENTO_DE_TAXAS', 'Aguardando pagamento de taxas'],
    [E.isencao_confirmada]: ['AGUARDANDO_DISTRIBUICAO', 'Aguardando distribuição'],
    [E.atribuicao_ao_analista]: ['AGUARDANDO_DISTRIBUICAO', 'Aguardando distribuição'],
    [E.aceite_pelo_analista]: ['AGUARDANDO_ACEITE', 'Aguardando aceite do analista'],
    [E.analise_do_processo]: ['EM_ANALISE', 'Em análise'],
    [E.revisao_do_parecer_tecnico]: ['EM_REVISAO', 'Em revisão'],
    [E.validacao_do_parecer_tecnico]: ['EM_VALIDACAO', 'Em validação'],
    [E.emissao_do_ato]: ['EMISSAO_DO_ATO', 'Emissão do ato'],
    [E.registro_do_comprovante_de_publicacao]: ['AGUARDANDO_PUBLICACAO', 'Aguardando publicação'],
    [E.verificacao_da_revisao_do_processo]: ['CONCLUIDO', 'Concluído'],
    [E.correcao_do_requerimento]: ['EM_CORRECAO', 'Em correção'],
    [E.emissao_da_taxa_correcao]: ['AGUARDANDO_PAGAMENTO_DE_TAXAS', 'Aguardando pagamento de taxas'],
    [E.aguardando_pagamento_correcao]: ['AGUARDANDO_PAGAMENTO_DE_TAXAS', 'Aguardando pagamento de taxas'],
  };
  const MOTIVO_TEXTO = { 'retorno da correção do requerimento': 'retorno da correção do requerimento', 'devolvido na revisão do parecer técnico': 'devolvido na revisão do parecer técnico', 'devolvido na validação do parecer técnico': 'devolvido na validação do parecer técnico' };

  // ------------------------------------------------------------------ requerimentos
  M.lista = D.requerimentos.map((x) => {
    const ps = x.ps;
    const ultima = ps[ps.length - 1];
    const ativo = ultima[2] === null;
    const etapa = ativo ? ultima[0] : null;
    const estado = x.fim ? 'ENCERRADO' : etapa === E.verificacao_da_revisao_do_processo ? 'CONCLUIDO' : 'ATIVO';
    const sit = x.fim ? ['CONCLUIDO', 'Concluído'] : SITUACAO[etapa];
    const [nome, doc] = D.interessados[x.i];
    const vencida = x.fin.taxas.some((t) => !t.pagaEm && t.venceEm < R.HOJE_ISO.slice(0, 10));
    const pendentes = ultima[7] && ultima[7].analistas ? ultima[7].analistas.filter((a) => a[1] === 'PENDENTE').map((a) => a[0]) : null;
    return {
      id: x.id, x, processo: x.pr, requerimento: x.rq, ano: +x.pr.split('/')[1],
      interessado: { nome, cpfCnpj: doc }, doOperador: x.i === 0,
      tipoProcesso: x.tp, tipoRequerimento: x.tr, prioritario: !!x.pri,
      protocolo: x.prot, abertura: ps[0][1], atualizacao: ultima[2] || ultima[1],
      situacao: { codigo: sit[0], descricao: sit[1] },
      estado, etapa, desde: ativo ? ultima[1] : null, resp: ativo ? ultima[3] : null, ciclo: ativo ? ultima[4] : null, motivo: ativo ? ultima[6] : null,
      pendentes, analista: x.an, vencida, concluidoEm: x.conc || x.fim, finalEm: x.fim,
    };
  });
  M.porId = new Map(M.lista.map((r) => [r.id, r]));
  M.porProcesso = new Map();
  for (const r of M.lista) { const l = M.porProcesso.get(r.processo) || []; l.push(r); M.porProcesso.set(r.processo, l); }
  /** Na fila: protocolados em 2026 com instância ativa (inclui a verificação da revisão, que é o arquivamento). */
  M.naFila = M.lista.filter((r) => r.ano === 2026 && r.etapa !== null);

  /** RN07: o Interessado só vê os dele. */
  M.visiveis = () => (R.pode('restritoAoInteressado') ? M.lista.filter((r) => r.doOperador) : M.lista);
  M.podeVer = (r) => !!r && (!R.pode('restritoAoInteressado') || r.doOperador);

  M.nomeResp = (k) => (M.RESP[k] && M.RESP[k].nome) || (M.RESP[k] && M.RESP[k].papel) || '—';

  // ------------------------------------------------------------------ busca (consulta)
  M.buscar = ({ tipo, numero, cpfCnpj, nome }) => {
    const termo = R.normalizar(nome);
    return M.visiveis()
      .filter((r) => !numero || (tipo === 'PROCESSO' ? r.processo === numero : r.requerimento === numero || r.processo === numero))
      .filter((r) => !cpfCnpj || r.interessado.cpfCnpj === cpfCnpj)
      .filter((r) => !termo || R.normalizar(r.interessado.nome).includes(termo))
      .sort((a, b) => b.protocolo.localeCompare(a.protocolo));
  };

  // ------------------------------------------------------------------ objeto do requerimento
  const OBJETOS = {
    'Captação superficial': { t: [['Superficial', 'Irrigação'], ['Superficial', 'Dessedentação animal']], f: [['Irrigação', 'Captação superficial'], ['Dessedentação animal', 'Captação superficial']] },
    'Captação subterrânea': { t: [['Subterrânea', 'Consumo humano'], ['Subterrânea', 'Abastecimento industrial']], f: [['Abastecimento público', 'Captação em poço tubular'], ['Uso industrial', 'Captação em poço tubular']] },
    'Lançamento de efluentes': { t: [['Superficial', 'Lançamento de efluentes tratados']], f: [['Esgotamento sanitário', 'Lançamento de efluentes']] },
    Barramento: { t: [['Barramento', 'Regularização de vazão'], ['Superficial', 'Irrigação']], f: [['Irrigação', 'Barramento em curso d’água']] },
  };
  M.objeto = (r) => {
    const o = OBJETOS[r.tipoProcesso];
    const g = M.semente(r.id);
    const n = 1 + Math.floor(g() * o.t.length);
    return { tiposObjetivo: o.t.slice(0, n), finalidades: o.f.slice(0, Math.max(1, n)) };
  };

  // ------------------------------------------------------------------ passagens e financeiro
  function marcasFinanceiras(r, p, etapa) {
    const t = r.x.fin.taxas;
    const principal = t.find((l) => l.rotulo !== 'Taxa da correção');
    const correcao = t.find((l) => l.rotulo === 'Taxa da correção');
    const m = (tipo, rotulo, data, valor = null) => ({ tipo, rotulo, data, valor });
    const lanc = RAMO_CORRECAO.has(etapa) ? correcao : principal;
    const marcas = [];
    if ((etapa === E.emissao_da_taxa || etapa === E.emissao_da_taxa_correcao) && lanc) {
      if (etapa === E.emissao_da_taxa_correcao) marcas.push(m('DA_CORRECAO', 'da correção', null));
      marcas.push(m('EMITIDA_EM', 'Emitida em', lanc.emitidaEm), m('NUMERO_DAR', 'DAR', null, lanc.dar));
    }
    if ((etapa === E.aguardando_pagamento || etapa === E.aguardando_pagamento_correcao) && lanc) {
      marcas.push(m('VENCE_EM', 'Vence em', lanc.venceEm));
      if (lanc.pagaEm) marcas.push(m('PAGA_EM', 'Paga em', lanc.pagaEm));
      else if (lanc.venceEm < R.HOJE_ISO.slice(0, 10)) marcas.push(m('TAXA_VENCIDA', 'Taxa vencida', lanc.venceEm));
    }
    if (etapa === E.isencao_confirmada && r.x.fin.isento) marcas.push(m('ISENTO_DE_TAXA', 'Isento de Taxa', r.x.fin.isento));
    return marcas;
  }

  /** Tramitação (GET /requerimentos/{id}/tramitacao). Para o Interessado, sem nomes de servidores (RN12). */
  M.tramitacao = (r) => {
    const semNomes = R.pode('restritoAoInteressado');
    const ps = r.x.ps.map((p) => {
      const [etapa, entrada, saida, resp, ciclo, ramo, motivo, extra] = p;
      const e = M.ETAPAS[etapa];
      const pessoa = (k, estado, fim) => {
        const info = M.RESP[k] || { papel: '—' };
        const papel = etapa === E.cadastro_do_requerimento && k === 'int' ? 'Interessado (cadastrante)' : info.papel;
        return { papel, nome: semNomes || info.tipo !== 'SERVIDOR' ? (info.tipo === 'AREA' ? info.nome : null) : info.nome, estado: estado || (saida ? 'CONCLUIU' : 'PENDENTE'), fim };
      };
      const participantes = extra && extra.analistas ? extra.analistas.map((a) => pessoa(a[0], a[1], a[2] || null)) : [];
      const responsaveis = participantes.length || resp === 'sis' ? [] : [pessoa(resp)];
      const atos = etapa === E.emissao_do_ato ? [{ rotulo: 'Portaria de outorga', ocorreu: !!saida, estado: saida ? 'EMITIDO' : 'EM_ANDAMENTO' }] : [];
      return {
        etapa: e, idx: etapa, ciclo, ramo: ramo ? 'CORRECAO' : 'PRINCIPAL', entrada, saida,
        duracaoSegundos: saida ? (R.ms(saida) - R.ms(entrada)) / 1000 : null,
        atual: !saida, processoConcluido: etapa === E.verificacao_da_revisao_do_processo,
        motivoDaVolta: motivo ? { texto: MOTIVO_TEXTO[motivo] || motivo } : null,
        responsaveis, participantes, atos, marcasFinanceiras: marcasFinanceiras(r, p, etapa),
      };
    });
    const avisos = [];
    if (r.vencida && r.etapa !== null) {
      const l = r.x.fin.taxas.find((t) => !t.pagaEm);
      avisos.push({ codigo: 'TAXA_VENCIDA', gravidade: 'ATENCAO', texto: `Taxa vencida em ${R.data(l.venceEm)}. O SIGA ainda não marca a taxa como vencida; o Rastro compara a data de vencimento com hoje.` });
    }
    const final = r.finalEm ? { rotulo: 'Concluído', tipo: 'FINAL', encerradoEm: r.finalEm } : r.estado === 'CONCLUIDO' ? { rotulo: 'Concluído', tipo: 'CONCLUIDO_NA_VERIFICACAO', encerradoEm: r.concluidoEm } : null;
    return { estado: r.estado, passagens: ps, final, avisos, modelo: 'Outorga de recursos hídricos' };
  };

  /** Posição atual (GET /requerimentos/{id}/posicao). */
  M.posicao = (r) => {
    const semNomes = R.pode('restritoAoInteressado');
    const base = { modelo: 'Outorga de recursos hídricos', estado: r.estado, avisos: [], situacaoLicenciamento: r.situacao };
    if (r.estado === 'ENCERRADO') return { ...base, final: { rotulo: 'Concluído', encerradoEm: r.finalEm } };
    if (r.estado === 'CONCLUIDO') return { ...base, final: { rotulo: 'Concluído', encerradoEm: r.concluidoEm }, avisos: [{ codigo: 'CONCLUIDO_ANTES_DA_VERIFICACAO', gravidade: 'INFO', texto: 'Processo concluído; a verificação da revisão é só arquivamento.' }] };
    const e = M.ETAPAS[r.etapa];
    const info = M.RESP[r.resp] || {};
    let texto = info.tipo === 'SERVIDOR' ? (semNomes ? info.papel : info.nome) : info.tipo === 'AREA' ? info.nome : info.papel;
    const ultima = r.x.ps[r.x.ps.length - 1];
    let multi = null;
    if (ultima[7] && ultima[7].analistas) {
      const a = ultima[7].analistas;
      texto = 'Analista';
      multi = { concluidos: a.filter((x) => x[1] === 'CONCLUIU').length, total: a.length, participantes: a.map((x) => ({ nome: semNomes ? null : M.nomeResp(x[0]), papel: 'Analista', concluiu: x[1] === 'CONCLUIU' })) };
    }
    const avisos = M.tramitacao(r).avisos;
    return { ...base, etapaAtual: { rotulo: e.rotulo, tipo: e.tipo, desde: r.desde, desdeUltimaEntrada: r.ciclo > 1, responsavel: texto }, multiInstancia: multi, avisos };
  };

  /** Resumo numa linha (posicao.models.ts resumirPosicao). */
  M.resumoPosicao = (r) => {
    const p = M.posicao(r);
    if (p.estado === 'ATIVO') {
      const at = p.avisos.some((a) => a.gravidade === 'ATENCAO');
      return { texto: p.etapaAtual.rotulo, comQuem: p.etapaAtual.responsavel, tipo: ROTULO_DO_TIPO[p.etapaAtual.tipo], ponto: at ? 'atencao' : 'ativo', estado: at ? 'Em andamento, com aviso' : 'Em andamento' };
    }
    return { texto: 'Concluído', comQuem: null, tipo: null, ponto: 'encerrado', estado: p.estado === 'CONCLUIDO' ? 'Concluído' : 'Encerrado' };
  };
  const ROTULO_DO_TIPO = { TAREFA_HUMANA: 'Tarefa', ESPERA: 'Espera', AUTOMATICA: 'Automática', EMISSAO: 'Emissão' };
  M.ROTULO_DO_TIPO = ROTULO_DO_TIPO;

  /** Financeiro (GET /requerimentos/{id}/financeiro). */
  M.financeiro = (r) => {
    const f = r.x.fin;
    const hoje = R.HOJE_ISO.slice(0, 10);
    const lancamentos = f.taxas.map((t, i) => {
      const vencida = !t.pagaEm && t.venceEm < hoje;
      return { ordem: i + 1, rotulo: t.rotulo, situacao: t.pagaEm ? 'PAGA' : 'AGUARDANDO_PAGAMENTO', vencida, vencidaPorData: vencida, emitidaEm: t.emitidaEm, venceEm: t.venceEm, pagaEm: t.pagaEm, numeroDar: t.dar, valor: t.valor, desconto: 0 };
    });
    let resumo = 'QUITADO';
    if (!lancamentos.length) resumo = f.isento ? 'ISENTO' : 'SEM_TAXA';
    else if (lancamentos.some((l) => l.vencida)) resumo = 'VENCIDO';
    else if (lancamentos.some((l) => l.situacao !== 'PAGA')) resumo = 'EM_ABERTO';
    const avisos = lancamentos.filter((l) => l.vencida).map((l) => ({ codigo: 'TAXA_VENCIDA', gravidade: 'ATENCAO', texto: `Taxa vencida em ${R.data(l.venceEm)}. O SIGA ainda não marca a taxa como vencida.` }));
    const isencoes = f.isento ? [{ texto: 'Isento de Taxa', data: f.isento, dataAConfirmar: false }] : [];
    return { resumo, lancamentos, isencoes, avisos, mostraValores: true };
  };

  // ------------------------------------------------------------------ documentos (determinísticos por id)
  M.documentos = (r) => {
    const g = M.semente(r.id + 7);
    const vs = R.pode('verSigilosos');
    const passou = (etapa) => r.x.ps.some((p) => p[0] === etapa && p[2]);
    const pj = r.interessado.cpfCnpj.length === 14;
    const lista = [];
    let n = 0;
    const doc = (arquivo, titulo, origem, origemDescricao, data, extra = {}) => {
      n += 1;
      const ext = arquivo.split('.').pop();
      const tipoArquivo = { pdf: 'PDF', xlsx: 'PLANILHA', docx: 'TEXTO', jpg: 'IMAGEM', dwg: 'DESCONHECIDO' }[ext];
      const sig = !!extra.sigiloso;
      let bloqueio = extra.indisponivel ? 'INDISPONIVEL' : sig && !vs ? 'SIGILOSO' : ext === 'dwg' ? 'NAO_PDF' : null;
      lista.push({
        origem, id: String(r.id * 100 + n), titulo: sig && !vs ? 'Documento sigiloso' : titulo, nomeArquivo: sig && !vs ? null : arquivo,
        origemDescricao, data, situacao: extra.substituido ? 'SUBSTITUIDO' : extra.indisponivel ? 'INDISPONIVEL' : 'VIGENTE', sigiloso: sig, acessivel: !(sig && !vs),
        extensao: ext, tipoArquivo, bloqueio, selecionavelPorPadrao: bloqueio === null && !extra.substituido,
      });
    };
    const d0 = r.abertura;
    const mais = (iso, h) => R.isoDe(R.ms(iso) + h * 3600000);
    const temCorrecao = r.x.ps.some((p) => p[0] === E.correcao_do_requerimento);
    doc('requerimento-assinado.pdf', 'Requerimento assinado', 'DOCUMENTO_REQUERIMENTO', 'Documento do requerimento', mais(d0, 0.2));
    doc('planta-de-localizacao.pdf', 'Planta de localização', 'DOCUMENTO_REQUERIMENTO', 'Documento do requerimento', mais(d0, 0.3), { substituido: temCorrecao });
    doc('memorial-descritivo.docx', 'Memorial descritivo', 'DOCUMENTO_REQUERIMENTO', 'Documento do requerimento', mais(d0, 0.4));
    doc('planilha-de-vazoes.xlsx', 'Planilha de vazões', 'DOCUMENTO_REQUERIMENTO', 'Documento do requerimento', mais(d0, 0.5));
    if (g() < 0.6) doc('fotos-do-ponto-de-captacao.jpg', 'Fotos do ponto de captação', 'IMOVEL', 'Imóvel', mais(d0, 0.6));
    doc('documento-de-identidade.pdf', 'Documento de identidade', 'SCORP', 'Pessoal · Interessado', mais(d0, -240), { sigiloso: true });
    if (pj) doc('contrato-social.pdf', 'Contrato social', 'SCORP', 'Pessoal · Representante legal', mais(d0, -480), { sigiloso: true });
    doc('art-do-responsavel-tecnico.pdf', 'ART do responsável técnico', 'RESPONSAVEL_TECNICO', 'Pessoal · Responsável técnico', mais(d0, 0.7));
    if (g() < 0.25) doc('levantamento-topografico.dwg', 'Levantamento topográfico', 'DOCUMENTO_REQUERIMENTO', 'Documento do requerimento', mais(d0, 0.8));
    const pg = r.x.ps.find((p) => p[0] === E.aguardando_pagamento && p[2]);
    if (pg) doc('comprovante-de-pagamento.pdf', 'Comprovante de pagamento da taxa', 'COMPLEMENTACAO', 'Juntada', pg[2]);
    if (temCorrecao) {
      const c = r.x.ps.find((p) => p[0] === E.correcao_do_requerimento);
      doc('planta-de-localizacao-corrigida.pdf', 'Planta de localização (corrigida)', 'COMPLEMENTACAO', 'Juntada', c[2] || mais(c[1], 30));
    }
    if (g() < 0.1) doc('foto-aerea-antiga.pdf', 'Foto aérea antiga', 'IMOVEL', 'Imóvel', mais(d0, 1), { indisponivel: true });
    const rev = r.x.ps.find((p) => p[0] === E.revisao_do_parecer_tecnico);
    if (rev) doc('parecer-tecnico.pdf', 'Parecer técnico', 'DOCUMENTO_PROCESSO', 'Documento do processo', rev[1]);
    const ato = r.x.ps.find((p) => p[0] === E.emissao_do_ato && p[2]);
    if (ato) doc('portaria-de-outorga.pdf', 'Portaria de outorga', 'DOCUMENTO_PROCESSO', 'Documento do processo', ato[2]);
    if (passou(E.registro_do_comprovante_de_publicacao)) {
      const pub = r.x.ps.find((p) => p[0] === E.registro_do_comprovante_de_publicacao);
      doc('comprovante-de-publicacao.pdf', 'Comprovante de publicação', 'DOCUMENTO_PROCESSO', 'Documento do processo', pub[2]);
    }
    const geometrias = [
      { id: String(r.id * 100 + 90), nomeArquivo: 'ponto-de-captacao.kml', titulo: 'Ponto de captação', origemDescricao: 'Imóvel', data: mais(d0, 0.9), extensao: 'kml', tamanho: 4200 + Math.floor(g() * 9000) },
      { id: String(r.id * 100 + 91), nomeArquivo: 'limite-da-propriedade.shp', titulo: 'Limite da propriedade', origemDescricao: 'Imóvel', data: mais(d0, 0.9), extensao: 'shp', tamanho: 38000 + Math.floor(g() * 90000) },
    ];
    const totais = {
      total: lista.length, vigentes: lista.filter((d) => d.situacao === 'VIGENTE').length, semEfeito: lista.filter((d) => d.situacao === 'SUBSTITUIDO').length,
      indisponiveis: lista.filter((d) => d.situacao === 'INDISPONIVEL').length, convertiveis: lista.filter((d) => d.bloqueio === null && ['PLANILHA', 'TEXTO', 'IMAGEM'].includes(d.tipoArquivo)).length,
      tipoNaoInformado: 0,
    };
    return { itens: lista, totais, geometrias };
  };

  // ------------------------------------------------------------------ painel do Gestor
  M.ANOS = [2023, 2024, 2025, 2026];
  /** [protocolados, concluídos] por mês do ano (2026 sai dos requerimentos; os anos anteriores, da série guardada). */
  M.serieDoAno = (ano) => {
    if (ano !== 2026) return D.historico[ano];
    const meses = Array.from({ length: 12 }, () => [0, 0]);
    for (const r of M.lista) {
      if (r.ano !== 2026) continue;
      meses[+r.protocolo.slice(5, 7) - 1][0] += 1;
      if (r.concluidoEm && r.concluidoEm.startsWith('2026')) meses[+r.concluidoEm.slice(5, 7) - 1][1] += 1;
    }
    return meses;
  };
  /** Fila por etapa: só as atividades da Outorga, na ordem do fluxo, sem o cadastro. */
  M.ETAPAS_DA_FILA = [
    'conferencia_dos_documentos', 'emissao_da_taxa', 'aguardando_pagamento', 'isencao_confirmada', 'atribuicao_ao_analista', 'aceite_pelo_analista',
    'analise_do_processo', 'revisao_do_parecer_tecnico', 'validacao_do_parecer_tecnico', 'emissao_do_ato', 'registro_do_comprovante_de_publicacao',
    'verificacao_da_revisao_do_processo', 'correcao_do_requerimento', 'emissao_da_taxa_correcao', 'aguardando_pagamento_correcao',
  ].map((id) => E[id]);
  M.fila = () => M.ETAPAS_DA_FILA.map((i) => ({ indice: i, rotulo: M.ETAPAS[i].rotulo, total: M.naFila.filter((r) => r.etapa === i).length }));

  /** Quem está com o requerimento agora (para a carga e as caixas). Multi-instância: cada analista pendente. */
  M.responsaveisAtuais = (r) => (r.pendentes ? r.pendentes : r.resp ? [r.resp] : []);
  M.carga = () => {
    const cont = {};
    for (const r of M.naFila) for (const k of M.responsaveisAtuais(r)) {
      const t = M.RESP[k].tipo;
      if (t === 'SERVIDOR' || t === 'AREA') cont[k] = (cont[k] || 0) + 1;
    }
    const linhas = Object.entries(cont).map(([k, total]) => ({ chave: k, rotulo: M.RESP[k].nome, tipo: M.RESP[k].tipo, total })).sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
    const maiores = linhas.slice(0, 15);
    const resto = linhas.slice(15);
    if (resto.length) {
      const soServidores = resto.every((l) => l.tipo === 'SERVIDOR');
      maiores.push({ chave: null, rotulo: `Outros (${resto.length} ${soServidores ? 'servidores' : 'responsáveis'})`, tipo: 'OUTROS', total: resto.reduce((s, l) => s + l.total, 0), resto });
    }
    return maiores;
  };

  // ------------------------------------------------------------------ caixas (Minha caixa e Caixas dos analistas)
  const ORIGEM = {
    [E.aceite_pelo_analista]: 'Atribuído pela distribuição',
    [E.analise_do_processo]: 'Aceito por você',
    [E.revisao_do_parecer_tecnico]: 'Parecer enviado pelo analista',
    [E.validacao_do_parecer_tecnico]: 'Revisão concluída',
    [E.conferencia_dos_documentos]: 'Protocolado pelo interessado',
  };
  const ORIGEM_DO_MOTIVO = {
    'retorno da correção do requerimento': 'Voltou da correção do interessado',
    'devolvido na revisão do parecer técnico': 'Devolvido na revisão do parecer técnico',
    'devolvido na validação do parecer técnico': 'Devolvido na validação do parecer técnico',
  };
  M.vistos = new Set();
  /** Itens da caixa de um responsável: os que estão com ele e, para analista, os que ele mandou para correção. */
  M.caixaDe = (k) => {
    const itens = [];
    for (const r of M.naFila) {
      const atuais = M.responsaveisAtuais(r);
      let posse = null;
      if (atuais.includes(k)) posse = 'COM_ANALISTA';
      else if (RAMO_CORRECAO.has(r.etapa) && r.analista === k && r.x.ps.some((p) => p[0] === E.analise_do_processo)) posse = 'COM_INTERESSADO';
      if (!posse) continue;
      // multi-instância: a entrada do analista pendente é a da etapa
      const dias = R.diasDesde(r.desde);
      const voltou = posse === 'COM_ANALISTA' && r.ciclo > 1 && !!r.motivo;
      itens.push({
        r, id: r.id, numero: r.processo, requerimento: r.requerimento, interessado: r.interessado.nome, tipo: r.tipoProcesso, posse,
        etapaIdx: r.etapa, etapa: M.ETAPAS[r.etapa].rotulo, protocolo: r.protocolo, desde: r.desde, dias,
        novo: posse === 'COM_ANALISTA' && R.HOJE_MS - R.ms(r.desde) <= 3 * R.DIA, voltou,
        origem: voltou ? ORIGEM_DO_MOTIVO[r.motivo] : posse === 'COM_INTERESSADO' ? 'Enviado para correção' : ORIGEM[r.etapa] || 'Recebido',
      });
    }
    return itens;
  };
  M.PARADO_DIAS = 15;
  M.resumoDaCaixa = (itens) => {
    const com = itens.filter((i) => i.posse === 'COM_ANALISTA');
    const antigo = com.reduce((m, i) => (!m || i.dias > m.dias ? i : m), null);
    return {
      total: itens.length, comAnalista: com.length, comInteressado: itens.length - com.length,
      novos: com.filter((i) => i.novo).length, retorno: com.filter((i) => i.voltou).length, parados: com.filter((i) => i.dias > M.PARADO_DIAS).length,
      maisAntigo: antigo,
    };
  };
  /** Servidores com caixa (analistas, revisores, coordenação, conferentes) e as áreas, na ordem da carga. */
  M.donosDeCaixa = () => {
    const chaves = Object.keys(M.RESP).filter((k) => ['SERVIDOR', 'AREA'].includes(M.RESP[k].tipo));
    return chaves.map((k) => ({ chave: k, nome: M.RESP[k].nome, tipo: M.RESP[k].tipo, papel: M.RESP[k].papel, itens: M.caixaDe(k) }))
      .filter((d) => d.itens.length || /^a\d\d$/.test(d.chave));
  };

  // ------------------------------------------------------------------ auditoria
  M.eventos = D.auditoria.map((a) => ({ id: a[0], dataHora: a[1], tipo: a[2], rotulo: a[3], usuario: { login: a[4], nome: a[5], perfil: a[6] }, idRequerimento: a[7], sigiloso: !!a[8], arquivo: a[9], detalhe: a[10] }));
  let proximoEvento = M.eventos.length ? M.eventos[0].id + 1 : 1;
  let minutoDoEvento = 0;
  /** Registra um evento da sessão (o relógio do protótipo anda um minuto por evento, sempre a partir de 26/11/2026 09:40). */
  M.registrar = (tipo, rotulo, r, extra = {}) => {
    if (!R.perfil) return;
    minutoDoEvento += 1;
    M.eventos.unshift({ id: proximoEvento++, dataHora: R.isoDe(R.HOJE_MS + minutoDoEvento * 60000), tipo, rotulo, usuario: { login: R.perfil.login, nome: R.perfil.nome, perfil: R.perfil.perfil }, idRequerimento: r ? r.id : null, sigiloso: !!extra.sigiloso, arquivo: extra.arquivo || null, detalhe: extra.detalhe || null });
  };
})();
