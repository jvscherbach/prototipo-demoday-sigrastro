#!/usr/bin/env node
/*
 * Gerador da massa fictícia do protótipo do SIGRASTRO.
 *
 * Uso: node ferramentas/gerar-dados.js   (grava js/dados.js)
 *
 * Tudo sai de um gerador pseudoaleatório com SEMENTE FIXA (mulberry32): rodar de novo produz exatamente o mesmo arquivo.
 * Para outra massa, troque SEMENTE. O "hoje" do protótipo é fixo em 26/11/2026.
 * Nenhum nome, número ou documento vem do sistema real: todos são inventados aqui.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const SEMENTE = 20261127;
const HOJE = Date.UTC(2026, 10, 26, 9, 40); // 26/11/2026 09:40 (relógio de Cuiabá, sem fuso)
const DIA = 86400000;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(SEMENTE);
const entre = (a, b) => a + rnd() * (b - a);
const inteiro = (a, b) => Math.floor(entre(a, b + 1));
const chance = (p) => rnd() < p;
const escolher = (lista) => lista[Math.floor(rnd() * lista.length)];
function escolherPeso(lista, pesos) {
  const soma = pesos.reduce((s, p) => s + p, 0);
  let r = rnd() * soma;
  for (let i = 0; i < lista.length; i++) { r -= pesos[i]; if (r <= 0) return lista[i]; }
  return lista[lista.length - 1];
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 16);
/** Avança `dias` e cai num horário de expediente (8h às 17h59). */
function depois(ms, dias) {
  let d = new Date(ms + dias * DIA);
  d.setUTCHours(inteiro(8, 17), inteiro(0, 59), 0, 0);
  let r = d.getTime();
  if (r <= ms) r = ms + inteiro(20, 240) * 60000;
  return r;
}

// ---------------------------------------------------------------- catálogo da Outorga (ordem do fluxo)
const ETAPAS = [
  ['cadastro_do_requerimento', 'Cadastro do requerimento', 'TAREFA_HUMANA'],
  ['conferencia_dos_documentos', 'Conferência dos documentos', 'TAREFA_HUMANA'],
  ['emissao_da_taxa', 'Emissão da taxa', 'AUTOMATICA'],
  ['aguardando_pagamento', 'Aguardando pagamento', 'ESPERA'],
  ['isencao_confirmada', 'Isenção confirmada', 'AUTOMATICA'],
  ['atribuicao_ao_analista', 'Atribuição ao analista', 'TAREFA_HUMANA'],
  ['aceite_pelo_analista', 'Aceite pelo analista', 'TAREFA_HUMANA'],
  ['analise_do_processo', 'Análise do processo', 'TAREFA_HUMANA'],
  ['revisao_do_parecer_tecnico', 'Revisão do parecer técnico', 'TAREFA_HUMANA'],
  ['validacao_do_parecer_tecnico', 'Validação do parecer técnico', 'TAREFA_HUMANA'],
  ['emissao_do_ato', 'Emissão do ato', 'EMISSAO'],
  ['registro_do_comprovante_de_publicacao', 'Registro do comprovante de publicação', 'TAREFA_HUMANA'],
  ['verificacao_da_revisao_do_processo', 'Verificação da revisão do processo', 'TAREFA_HUMANA'],
  ['correcao_do_requerimento', 'Correção do requerimento', 'TAREFA_HUMANA'],
  ['emissao_da_taxa_correcao', 'Emissão da taxa (correção)', 'AUTOMATICA'],
  ['aguardando_pagamento_correcao', 'Aguardando pagamento (correção)', 'ESPERA'],
].map(([id, rotulo, tipo]) => ({ id, rotulo, tipo }));
const E = Object.fromEntries(ETAPAS.map((e, i) => [e.id, i]));

// ---------------------------------------------------------------- responsáveis fictícios
const ANALISTAS = ['Aurora', 'Buriti', 'Cajuí', 'Jatobá', 'Pequi', 'Baru', 'Ipê', 'Murici', 'Aroeira', 'Sucupira'];
const PESO_ANALISTA = [1.0, 0.86, 0.77, 0.7, 0.62, 0.53, 0.44, 0.36, 0.27, 0.17];
const RESP = {};
ANALISTAS.forEach((n, i) => (RESP['a' + String(i + 1).padStart(2, '0')] = { nome: 'Analista ' + n, tipo: 'SERVIDOR', papel: 'Analista', login: 'analista.' + n.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase() }));
RESP.r01 = { nome: 'Revisora Cagaita', tipo: 'SERVIDOR', papel: 'Revisor', login: 'revisora.cagaita' };
RESP.r02 = { nome: 'Revisor Lobeira', tipo: 'SERVIDOR', papel: 'Revisor', login: 'revisor.lobeira' };
RESP.c01 = { nome: 'Coordenadora Gameleira', tipo: 'SERVIDOR', papel: 'Coordenação técnica', login: 'coordenadora.gameleira' };
['Seriema', 'Carcará', 'Tuiuiú', 'Arara', 'Ema', 'Juriti'].forEach((n, i) => (RESP['f0' + (i + 1)] = { nome: 'Conferente ' + n, tipo: 'SERVIDOR', papel: 'Conferente', login: 'conferente.' + n.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase() }));
RESP.dist = { nome: 'Distribuição de requerimentos', tipo: 'AREA', papel: 'Área' };
RESP.atos = { nome: 'Emissão de atos', tipo: 'AREA', papel: 'Área' };
RESP.publ = { nome: 'Publicação oficial', tipo: 'AREA', papel: 'Área' };
RESP.arq = { nome: 'Arquivo técnico', tipo: 'AREA', papel: 'Área' };
RESP.int = { nome: null, tipo: 'INTERESSADO', papel: 'Interessado' };
RESP.sis = { nome: null, tipo: 'SISTEMA', papel: 'Sistema' };
const CHAVES_ANALISTAS = Object.keys(RESP).filter((k) => /^a\d\d$/.test(k));
const CONFERENTES = ['f01', 'f02', 'f03', 'f04', 'f05', 'f06'];
const PESO_CONF = [1, 0.8, 0.7, 0.5, 0.35, 0.2];

const MOTIVOS = [
  'retorno da correção do requerimento',
  'devolvido na revisão do parecer técnico',
  'devolvido na validação do parecer técnico',
];

// ---------------------------------------------------------------- interessados fictícios
/** CPF/CNPJ evidentemente fictícios (000.xxx.xxx-00 e 00.xxx.xxx/0001-00), conferidos como inválidos abaixo. */
function cpfValido(d) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(9) === +d[9] && dv(10) === +d[10];
}
function cnpjValido(d) {
  if (!/^\d{14}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  const dv = (n, pesos) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * pesos[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === +d[12] && dv(13, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === +d[13];
}
function docFicticio(pj) {
  for (;;) {
    const meio = String(inteiro(100000, 999999));
    const d = pj ? '00' + meio + '000100' : '000' + meio + '00';
    if (!(pj ? cnpjValido(d) : cpfValido(d))) return d;
  }
}
const PJ = [
  ['Fazenda Exemplo', 'Ltda'], ['Sítio Modelo', ''], ['Chácara Ilustrativa', ''], ['Loteamento Modelo', 'Ltda'],
  ['Cooperativa Demonstração', ''], ['Associação Fictícia de Irrigantes', ''], ['Indústria Exemplo', 'S.A.'],
  ['Granja Modelo', 'Ltda'], ['Pousada Ilustrativa', 'Ltda'], ['Condomínio Exemplo', ''], ['Laticínio Demonstração', 'Ltda'],
  ['Agropecuária Fictícia', 'Ltda'], ['Piscicultura Modelo', 'Ltda'], ['Frigorífico Exemplo', 'S.A.'], ['Hotel Fazenda Ilustrativo', 'Ltda'],
  ['Usina Demonstração', 'S.A.'], ['Saneamento Modelo', 'S.A.'], ['Mineradora Fictícia', 'Ltda'],
];
const interessados = [];
const usados = new Set();
while (interessados.length < 200) {
  if (chance(0.32)) {
    const nome = `Produtor Rural Exemplo ${String(inteiro(1, 499)).padStart(3, '0')}`;
    if (usados.has(nome)) continue;
    usados.add(nome);
    interessados.push({ nome, doc: docFicticio(false), pj: false });
  } else {
    const [base, suf] = escolher(PJ);
    const nome = `${base} ${String(inteiro(1, 99)).padStart(2, '0')}${suf ? ' ' + suf : ''}`;
    if (usados.has(nome)) continue;
    usados.add(nome);
    interessados.push({ nome, doc: docFicticio(true), pj: true });
  }
}
// O interessado do perfil Operador (sempre o índice 0)
interessados.unshift({ nome: 'Interessado Exemplo', doc: docFicticio(false), pj: false, operador: true });
// Interessados dos processos de cena (índices 1 a 3)
interessados.splice(1, 0, { nome: 'Fazenda Exemplo Ltda', doc: docFicticio(true), pj: true },
  { nome: 'Associação Residencial Modelo', doc: docFicticio(true), pj: true }, { nome: 'Cooperativa Exemplo', doc: docFicticio(true), pj: true });

const TIPOS_PROCESSO = ['Captação superficial', 'Captação subterrânea', 'Lançamento de efluentes', 'Barramento'];
const PESO_TIPO = [0.42, 0.36, 0.14, 0.08];

// ---------------------------------------------------------------- simulação do fluxo
/** Uma passagem compacta: [etapa, entrada, saida|null, responsavel, ciclo, ramo(0 principal|1 correção), motivo|null, extra]. */
function simular(protocolo, opcoes = {}) {
  const ps = [];
  let t = protocolo - entre(0.2, 3) * DIA;
  let fim = false;
  const ciclos = {};
  const analista = opcoes.analista ?? escolherPeso(CHAVES_ANALISTAS, PESO_ANALISTA);
  const fin = { taxas: [], isento: null };
  const rapido = chance(0.2); // trâmite simples: análise curta
  const f = (a, b, ra, rb) => (rapido ? entre(ra, rb) : entre(a, b));
  let concluidoEm = null;
  let finalEm = null;
  function passa(etapa, resp, dias, extra = {}) {
    if (fim) return false;
    const ent = t;
    const sai = etapa === E.cadastro_do_requerimento ? protocolo : dias === 0 ? ent + inteiro(1, 9) * 60000 : depois(ent, dias);
    ciclos[etapa] = (ciclos[etapa] || 0) + 1;
    const p = [etapa, iso(ent), sai > HOJE ? null : iso(sai), resp, ciclos[etapa], extra.ramo ? 1 : 0, extra.motivo ?? null];
    ps.push(p);
    if (sai > HOJE) { fim = true; return false; }
    t = sai;
    return true;
  }
  function taxa(rotulo, correcao) {
    const etEm = correcao ? E.emissao_da_taxa_correcao : E.emissao_da_taxa;
    const etPg = correcao ? E.aguardando_pagamento_correcao : E.aguardando_pagamento;
    const emitida = t;
    if (!passa(etEm, 'sis', 0, { ramo: correcao })) return;
    const l = { rotulo, emitidaEm: iso(emitida).slice(0, 10), venceEm: iso(emitida + 10 * DIA).slice(0, 10), pagaEm: null, dar: null, valor: correcao ? 412.3 : escolher([845.6, 1210.4, 1648.9, 2380.15]) };
    fin.taxas.push(l);
    const longo = chance(opcoes.naoPaga ? 1 : 0.035);
    const ok = passa(etPg, 'int', longo ? entre(40, 260) : entre(0.4, 8.5), { ramo: correcao });
    if (ok) l.pagaEm = ps[ps.length - 1][2].slice(0, 10);
  }
  function correcao(voltaPara) {
    if (!passa(E.correcao_do_requerimento, 'int', entre(3, 26), { ramo: true })) return false;
    if (chance(0.22)) { taxa('Taxa da correção', true); if (fim) return false; }
    return true;
  }
  // cadastro e conferência
  passa(E.cadastro_do_requerimento, 'int', 0);
  const conf = escolherPeso(CONFERENTES, PESO_CONF);
  if (!passa(E.conferencia_dos_documentos, conf, entre(0.6, 6))) return fechar();
  if (chance(0.1)) {
    if (!correcao()) return fechar();
    if (!passa(E.conferencia_dos_documentos, conf, entre(0.5, 4), { motivo: MOTIVOS[0] })) return fechar();
  }
  if (chance(opcoes.isento ? 1 : 0.09)) {
    if (!passa(E.isencao_confirmada, 'sis', 0)) return fechar();
    fin.isento = ps[ps.length - 1][1].slice(0, 10);
  } else {
    taxa('1ª taxa', false);
    if (fim) return fechar();
  }
  if (!passa(E.atribuicao_ao_analista, 'dist', f(1, 24, 0.4, 4))) return fechar();
  if (!passa(E.aceite_pelo_analista, analista, entre(0.3, 5.5))) return fechar();
  let motivoAnalise = null;
  if (chance(0.17)) {
    if (!passa(E.analise_do_processo, analista, entre(10, 42))) return fechar();
    if (!correcao()) return fechar();
    motivoAnalise = MOTIVOS[0];
  }
  if (!passa(E.analise_do_processo, analista, motivoAnalise ? entre(6, 38) : f(18, 96, 4, 15), { motivo: motivoAnalise })) return fechar();
  const revisor = chance(0.55) ? 'r01' : 'r02';
  if (!passa(E.revisao_do_parecer_tecnico, revisor, f(2, 14, 0.8, 4))) return fechar();
  if (chance(0.15)) {
    if (!passa(E.analise_do_processo, analista, entre(4, 20), { motivo: MOTIVOS[1] })) return fechar();
    if (!passa(E.revisao_do_parecer_tecnico, revisor, entre(1, 8))) return fechar();
  }
  if (!passa(E.validacao_do_parecer_tecnico, 'c01', f(1.5, 9, 0.6, 3))) return fechar();
  if (chance(0.07)) {
    if (!passa(E.analise_do_processo, analista, entre(3, 15), { motivo: MOTIVOS[2] })) return fechar();
    if (!passa(E.revisao_do_parecer_tecnico, revisor, entre(1, 6))) return fechar();
    if (!passa(E.validacao_do_parecer_tecnico, 'c01', entre(1, 5))) return fechar();
  }
  if (!passa(E.emissao_do_ato, 'atos', entre(1, 7))) return fechar();
  if (!passa(E.registro_do_comprovante_de_publicacao, 'publ', f(2.5, 14, 1, 5))) return fechar();
  concluidoEm = t;
  if (!passa(E.verificacao_da_revisao_do_processo, 'arq', entre(1, 6))) return fechar();
  finalEm = t;
  return fechar();

  function fechar() {
    for (const l of fin.taxas) if (!l.dar) l.dar = 'FICT-' + String(inteiro(100000, 999999));
    return { passagens: ps, analista, fin, concluidoEm: concluidoEm ? iso(concluidoEm) : null, finalEm: finalEm ? iso(finalEm) : null };
  }
}

// ---------------------------------------------------------------- massa de 2026
const POR_MES_2026 = [58, 55, 67, 63, 70, 66, 74, 76, 69, 75, 64];
const reqs = [];
for (let m = 0; m < 11; m++) {
  const n = POR_MES_2026[m] + inteiro(-3, 3);
  const ultimoDia = m === 10 ? 26 : new Date(Date.UTC(2026, m + 1, 0)).getUTCDate();
  for (let i = 0; i < n; i++) {
    let d = Date.UTC(2026, m, inteiro(1, ultimoDia), inteiro(8, 17), inteiro(0, 59));
    if (d > HOJE - 3600000) d = HOJE - inteiro(2, 30) * 3600000;
    reqs.push({ protocolo: d });
  }
}
reqs.sort((a, b) => a.protocolo - b.protocolo);

// Os números dos processos de cena ficam reservados. (Colisão com números reais é conferida fora daqui, por varredura.)
const PROIBIDOS = new Set([9101, 9102, 9103, 9104, 9001, 9002, 9003, 9004]);
let numProc = 4120;
let numReq = 5310;
const proximo = (n, a, b) => { do { n += inteiro(a, b); } while (PROIBIDOS.has(n)); return n; };
let id = 100;
for (const r of reqs) {
  numProc = proximo(numProc, 1, 6);
  numReq = proximo(numReq, 1, 7);
  r.id = ++id;
  r.processo = `${numProc}/2026`;
  r.requerimento = `${numReq}/2026`;
  r.interessado = inteiro(4, interessados.length - 1);
  r.tipoProcesso = escolherPeso(TIPOS_PROCESSO, PESO_TIPO);
  r.tipoRequerimento = chance(0.82) ? 'Requerimento de Outorga' : 'Renovação de Outorga';
  r.prioritario = chance(0.06);
  Object.assign(r, simular(r.protocolo));
}

// Requerimentos a mais no mesmo processo (retificação): o número de processo passa a ter dois requerimentos.
const irmaos = [];
for (const r of reqs.filter(() => chance(0.022))) {
  const prot = r.protocolo + entre(15, 110) * DIA;
  if (prot > HOJE - 2 * DIA) continue;
  numReq = proximo(numReq, 1, 7);
  irmaos.push({ protocolo: prot, id: 0, processo: r.processo, requerimento: `${numReq}/2026`, interessado: r.interessado, tipoProcesso: r.tipoProcesso, tipoRequerimento: 'Retificação de Outorga', prioritario: false, ...simular(prot) });
}
for (const r of irmaos) { r.id = ++id; reqs.push(r); }

// ---------------------------------------------------------------- processos de cena (números reproduzíveis)
const d = (dia, mes, hora = 9, min = 0) => iso(Date.UTC(2026, mes - 1, dia, hora, min));
const P = (etapa, ent, sai, resp, extra = {}) => [E[etapa], ent, sai, resp, extra.ciclo ?? 1, extra.ramo ? 1 : 0, extra.motivo ?? null, extra.x ?? null];
const cena = [];
// 9101/2026: concluído, parado na verificação da revisão (arquivamento) com "Processo concluído"
cena.push({
  id: 9101, processo: '9101/2026', requerimento: '9001/2026', interessado: 1, tipoProcesso: 'Captação superficial', tipoRequerimento: 'Requerimento de Outorga', prioritario: false,
  protocolo: Date.UTC(2026, 7, 4, 10, 12), analista: 'a02',
  passagens: [
    P('cadastro_do_requerimento', d(3, 8, 16, 20), d(4, 8, 10, 12), 'int'),
    P('conferencia_dos_documentos', d(4, 8, 10, 12), d(6, 8, 14, 5), 'f01'),
    P('emissao_da_taxa', d(6, 8, 14, 5), d(6, 8, 14, 8), 'sis'),
    P('aguardando_pagamento', d(6, 8, 14, 8), d(9, 8, 11, 30), 'int'),
    P('atribuicao_ao_analista', d(9, 8, 11, 30), d(18, 8, 9, 15), 'dist'),
    P('aceite_pelo_analista', d(18, 8, 9, 15), d(19, 8, 8, 40), 'a02'),
    P('analise_do_processo', d(19, 8, 8, 40), d(30, 9, 17, 10), 'a02', { x: { analistas: [['a02', 'CONCLUIU'], ['a05', 'CONCLUIU'], ['a07', 'CONCLUIU']] } }),
    P('revisao_do_parecer_tecnico', d(30, 9, 17, 10), d(9, 10, 15, 0), 'r01'),
    P('validacao_do_parecer_tecnico', d(9, 10, 15, 0), d(15, 10, 10, 20), 'c01'),
    P('emissao_do_ato', d(15, 10, 10, 20), d(20, 10, 16, 45), 'atos', { x: { atos: [['Portaria de outorga', 'EMITIDO']] } }),
    P('registro_do_comprovante_de_publicacao', d(20, 10, 16, 45), d(3, 11, 11, 0), 'publ'),
    P('verificacao_da_revisao_do_processo', d(3, 11, 11, 0), null, 'arq'),
  ],
  fin: { taxas: [{ rotulo: '1ª taxa', emitidaEm: '2026-08-06', venceEm: '2026-08-16', pagaEm: '2026-08-09', dar: 'FICT-910100', valor: 1210.4 }], isento: null },
  concluidoEm: d(3, 11, 11, 0), finalEm: null,
});
// 9102/2026: análise com três analistas (dois concluíram, um pendente)
cena.push({
  id: 9102, processo: '9102/2026', requerimento: '9002/2026', interessado: 2, tipoProcesso: 'Captação subterrânea', tipoRequerimento: 'Requerimento de Outorga', prioritario: true,
  protocolo: Date.UTC(2026, 8, 1, 10, 30), analista: 'a01',
  passagens: [
    P('cadastro_do_requerimento', d(31, 8, 15, 0), d(1, 9, 10, 30), 'int'),
    P('conferencia_dos_documentos', d(1, 9, 10, 30), d(3, 9, 9, 50), 'f02'),
    P('emissao_da_taxa', d(3, 9, 9, 50), d(3, 9, 9, 52), 'sis'),
    P('aguardando_pagamento', d(3, 9, 9, 52), d(8, 9, 14, 0), 'int'),
    P('atribuicao_ao_analista', d(8, 9, 14, 0), d(22, 9, 10, 0), 'dist'),
    P('aceite_pelo_analista', d(22, 9, 10, 0), d(23, 9, 9, 30), 'a01'),
    P('analise_do_processo', d(23, 9, 9, 30), null, 'a01', { x: { analistas: [['a03', 'CONCLUIU', d(28, 10, 16, 0)], ['a06', 'CONCLUIU', d(12, 11, 11, 20)], ['a01', 'PENDENTE']] } }),
  ],
  fin: { taxas: [{ rotulo: '1ª taxa', emitidaEm: '2026-09-03', venceEm: '2026-09-13', pagaEm: '2026-09-08', dar: 'FICT-910200', valor: 1648.9 }], isento: null },
  concluidoEm: null, finalEm: null,
});
// 9103/2026: taxa vencida (aguardando pagamento além do vencimento)
cena.push({
  id: 9103, processo: '9103/2026', requerimento: '9003/2026', interessado: 3, tipoProcesso: 'Lançamento de efluentes', tipoRequerimento: 'Requerimento de Outorga', prioritario: false,
  protocolo: Date.UTC(2026, 9, 21, 11, 0), analista: null,
  passagens: [
    P('cadastro_do_requerimento', d(20, 10, 17, 0), d(21, 10, 11, 0), 'int'),
    P('conferencia_dos_documentos', d(21, 10, 11, 0), d(26, 10, 15, 40), 'f03'),
    P('emissao_da_taxa', d(26, 10, 15, 40), d(26, 10, 15, 43), 'sis'),
    P('aguardando_pagamento', d(26, 10, 15, 43), null, 'int'),
  ],
  fin: { taxas: [{ rotulo: '1ª taxa', emitidaEm: '2026-10-26', venceEm: '2026-11-05', pagaEm: null, dar: 'FICT-910300', valor: 845.6 }], isento: null },
  concluidoEm: null, finalEm: null,
});
// 9104/2026: o interessado é o perfil Operador; em análise, voltou da correção
cena.push({
  id: 9104, processo: '9104/2026', requerimento: '9004/2026', interessado: 0, tipoProcesso: 'Captação subterrânea', tipoRequerimento: 'Requerimento de Outorga', prioritario: false,
  protocolo: Date.UTC(2026, 6, 14, 9, 20), analista: 'a04',
  passagens: [
    P('cadastro_do_requerimento', d(13, 7, 18, 10), d(14, 7, 9, 20), 'int'),
    P('conferencia_dos_documentos', d(14, 7, 9, 20), d(16, 7, 10, 0), 'f01'),
    P('emissao_da_taxa', d(16, 7, 10, 0), d(16, 7, 10, 2), 'sis'),
    P('aguardando_pagamento', d(16, 7, 10, 2), d(20, 7, 15, 30), 'int'),
    P('atribuicao_ao_analista', d(20, 7, 15, 30), d(4, 8, 9, 0), 'dist'),
    P('aceite_pelo_analista', d(4, 8, 9, 0), d(5, 8, 11, 10), 'a04'),
    P('analise_do_processo', d(5, 8, 11, 10), d(16, 9, 16, 0), 'a04'),
    P('correcao_do_requerimento', d(16, 9, 16, 0), d(13, 10, 10, 30), 'int', { ramo: true }),
    P('emissao_da_taxa_correcao', d(13, 10, 10, 30), d(13, 10, 10, 33), 'sis', { ramo: true }),
    P('aguardando_pagamento_correcao', d(13, 10, 10, 33), d(17, 10, 9, 0), 'int', { ramo: true }),
    P('analise_do_processo', d(17, 10, 9, 0), null, 'a04', { ciclo: 2, motivo: MOTIVOS[0] }),
  ],
  fin: { taxas: [
    { rotulo: '1ª taxa', emitidaEm: '2026-07-16', venceEm: '2026-07-26', pagaEm: '2026-07-20', dar: 'FICT-910400', valor: 1210.4 },
    { rotulo: 'Taxa da correção', emitidaEm: '2026-10-13', venceEm: '2026-10-23', pagaEm: '2026-10-17', dar: 'FICT-910401', valor: 412.3 },
  ], isento: null },
  concluidoEm: null, finalEm: null,
});
reqs.push(...cena);

// Mais processos do perfil Operador, em estágios diferentes (para os filtros dele fazerem sentido).
function etapaAtual(r) { const u = r.passagens[r.passagens.length - 1]; return u[2] === null ? u[0] : -1; }
const doOperador = [];
const pegar = (cond) => { const r = reqs.find((x) => x.id < 9000 && x.interessado !== 0 && !doOperador.includes(x) && cond(x)); if (r) { r.interessado = 0; doOperador.push(r); } };
pegar((r) => etapaAtual(r) === E.aguardando_pagamento && r.fin.taxas.some((t) => t.venceEm >= '2026-11-26'));
pegar((r) => etapaAtual(r) === -1 && r.protocolo > Date.UTC(2026, 2, 1));
pegar((r) => etapaAtual(r) === E.conferencia_dos_documentos);
pegar((r) => etapaAtual(r) === E.atribuicao_ao_analista);

// ---------------------------------------------------------------- caixa viva para a Analista Aurora (perfil Analista)
// Chegadas recentes, retornos de etapa mais à frente e um requerimento com o interessado, sempre os mesmos.
{
  const livres = (cond) => reqs.filter((r) => r.id < 9000 && r.interessado !== 0 && cond(r));
  const ult = (r) => r.passagens[r.passagens.length - 1];
  const paraAurora = (r) => { r.analista = 'a01'; for (const p of r.passagens) if (CHAVES_ANALISTAS.includes(p[3])) p[3] = 'a01'; };
  const fechaEm = (r, ms) => { const u = ult(r); u[2] = iso(Math.max(ms, Date.parse(u[1] + ':00Z') + 3600000)); return Date.parse(u[2] + ':00Z'); };
  const ciclo = (r, et) => r.passagens.filter((p) => p[0] === et).length + 1;
  // três atribuições recentes (aceite pendente)
  livres((r) => etapaAtual(r) === E.atribuicao_ao_analista).slice(0, 3).forEach((r, k) => {
    const t = fechaEm(r, HOJE - [0.3, 1.2, 2.2][k] * DIA);
    r.analista = 'a01';
    r.passagens.push([E.aceite_pelo_analista, iso(t), null, 'a01', 1, 0, null]);
  });
  // dois devolvidos na revisão do parecer e um na validação
  const devolve = (r, dias, motivo) => {
    paraAurora(r);
    const t = fechaEm(r, HOJE - dias * DIA);
    r.passagens.push([E.analise_do_processo, iso(t), null, 'a01', ciclo(r, E.analise_do_processo), 0, motivo]);
  };
  const emRevisao = livres((r) => etapaAtual(r) === E.revisao_do_parecer_tecnico && r.passagens.some((p) => p[0] === E.analise_do_processo));
  devolve(emRevisao[0], 1.4, MOTIVOS[1]);
  devolve(emRevisao[1], 5.6, MOTIVOS[1]);
  const emValid = livres((r) => etapaAtual(r) === E.validacao_do_parecer_tecnico);
  devolve(emValid[0], 9.2, MOTIVOS[2]);
  // um que voltou da correção e um que segue com o interessado
  const emCorr = livres((r) => etapaAtual(r) === E.correcao_do_requerimento && r.passagens.some((p) => p[0] === E.analise_do_processo));
  devolve(emCorr[0], 0.6, MOTIVOS[0]);
  if (emCorr[1]) paraAurora(emCorr[1]);
}

// ---------------------------------------------------------------- 2025: poucos requerimentos individuais (todos concluídos) para a consulta
const antigos = [];
let n25 = 1210;
for (let i = 0; i < 46; i++) {
  const prot = Date.UTC(2025, inteiro(0, 10), inteiro(1, 28), inteiro(8, 17), inteiro(0, 59));
  n25 = proximo(n25, 40, 140);
  const r = { id: 0, protocolo: prot, processo: `${n25}/2025`, requerimento: `${n25 + inteiro(300, 900)}/2025`, interessado: i < 2 ? 0 : inteiro(4, interessados.length - 1), tipoProcesso: escolherPeso(TIPOS_PROCESSO, PESO_TIPO), tipoRequerimento: 'Requerimento de Outorga', prioritario: false };
  let s;
  do { s = simular(prot); } while (!s.finalEm);
  Object.assign(r, s);
  antigos.push(r);
}
antigos.sort((a, b) => a.protocolo - b.protocolo);
for (const r of antigos) { r.id = ++id; reqs.push(r); }

// ---------------------------------------------------------------- série mensal de 2023 a 2025 (só contagens)
const historico = {};
for (const ano of [2023, 2024, 2025]) {
  historico[ano] = [];
  const base = { 2023: 44, 2024: 52, 2025: 59 }[ano];
  for (let m = 0; m < 12; m++) {
    const sazonal = Math.round(6 * Math.sin(((m - 2) / 12) * 2 * Math.PI));
    const prot = base + sazonal + inteiro(-6, 8);
    const conc = Math.max(0, Math.round(prot * entre(0.78, 0.97)));
    historico[ano].push([prot, conc]);
  }
}

// ---------------------------------------------------------------- auditoria (últimos 30 dias)
const USUARIOS = [
  ['gestor.demo', 'Gestor Demonstração', 'OPERADOR_SIGILO'],
  ['interessado.exemplo', 'Interessado Exemplo', 'OPERADOR'],
  ['analista.aurora', 'Analista Aurora', 'ANALISTA'],
  ['analista.buriti', 'Analista Buriti', 'ANALISTA'],
  ['analista.jatoba', 'Analista Jatobá', 'ANALISTA'],
  ['revisora.cagaita', 'Revisora Cagaita', 'ANALISTA'],
];
const TIPOS_EVENTO = [['CONSULTA', 'Consulta', 0.34], ['VISUALIZACAO', 'Visualização', 0.24], ['DOSSIE', 'Dossiê gerado', 0.12], ['DOWNLOAD', 'Download', 0.1], ['TRAMITACAO', 'Posição na tramitação', 0.1], ['FINANCEIRO', 'Histórico financeiro', 0.06], ['FALHA', 'Falha na geração', 0.02], ['GEOMETRIAS', 'Geometrias baixadas', 0.02]];
const eventos = [];
const ativos2026 = reqs.filter((r) => r.processo.endsWith('/2026'));
for (let i = 0; i < 150; i++) {
  const quando = HOJE - entre(0.02, 30) * DIA;
  const dh = new Date(quando);
  if (dh.getUTCHours() < 8 || dh.getUTCHours() > 18) dh.setUTCHours(inteiro(8, 18));
  const u = chance(0.18) ? USUARIOS[1] : escolher([USUARIOS[0], USUARIOS[0], USUARIOS[2], USUARIOS[3], USUARIOS[4], USUARIOS[5]]);
  const tipo = escolherPeso(TIPOS_EVENTO, TIPOS_EVENTO.map((t) => t[2]));
  const r = u[2] === 'OPERADOR' || chance(0.12) ? escolher(reqs.filter((x) => x.interessado === 0)) : escolher(ativos2026);
  eventos.push({ quando: dh.getTime(), u, tipo, r: r.id, sig: (tipo[0] === 'VISUALIZACAO' || tipo[0] === 'DOSSIE') && u[2] === 'OPERADOR_SIGILO' && chance(0.3) });
}
eventos.sort((a, b) => b.quando - a.quando);
const auditoria = eventos.map((e, i) => {
  const arq = e.tipo[0] === 'VISUALIZACAO' ? escolher(['requerimento-assinado.pdf', 'planta-de-localizacao.pdf', 'memorial-descritivo.docx', 'planilha-de-vazoes.xlsx', 'parecer-tecnico.pdf']) : e.tipo[0] === 'DOWNLOAD' || e.tipo[0] === 'DOSSIE' ? 'dossie.pdf' : null;
  const detalhe = { CONSULTA: 'Busca por número', VISUALIZACAO: null, DOSSIE: `${inteiro(3, 9)} documentos · ${inteiro(6, 40)} páginas`, DOWNLOAD: 'PDF do dossiê', TRAMITACAO: 'Tramitação completa', FINANCEIRO: 'Taxas e pagamentos', FALHA: 'Arquivo de origem indisponível', GEOMETRIAS: 'ZIP com 2 arquivos' }[e.tipo[0]];
  return [1000 + eventos.length - i, iso(e.quando), e.tipo[0], e.tipo[1], e.u[0], e.u[1], e.u[2], e.r, e.sig ? 1 : 0, arq, detalhe];
});

// ---------------------------------------------------------------- saída
const saida = {
  semente: SEMENTE,
  hoje: iso(HOJE),
  etapas: ETAPAS,
  responsaveis: RESP,
  motivos: MOTIVOS,
  interessados: interessados.map((i) => [i.nome, i.doc]),
  historico,
  requerimentos: reqs.map((r) => ({
    id: r.id, pr: r.processo, rq: r.requerimento, i: r.interessado, tp: r.tipoProcesso, tr: r.tipoRequerimento, pri: r.prioritario ? 1 : 0,
    prot: iso(r.protocolo), an: r.analista, ps: r.passagens, fin: r.fin, conc: r.concluidoEm, fim: r.finalEm,
  })),
  auditoria,
};

const destino = path.join(__dirname, '..', 'js', 'dados.js');
const cabecalho = `/* Massa fictícia do protótipo do SIGRASTRO. GERADO por ferramentas/gerar-dados.js (semente ${SEMENTE}); não edite à mão. */\n`;
fs.writeFileSync(destino, cabecalho + 'window.RASTRO_DADOS = ' + JSON.stringify(saida) + ';\n');

// resumo no terminal
const ativos = reqs.filter((r) => r.processo.endsWith('/2026') && etapaAtual(r) >= 0);
const porEtapa = {};
for (const r of ativos) porEtapa[ETAPAS[etapaAtual(r)].rotulo] = (porEtapa[ETAPAS[etapaAtual(r)].rotulo] || 0) + 1;
const porResp = {};
for (const r of ativos) { const u = r.passagens[r.passagens.length - 1]; porResp[u[3]] = (porResp[u[3]] || 0) + 1; }
console.log('requerimentos:', reqs.length, '· de 2026:', reqs.filter((r) => r.processo.endsWith('/2026')).length, '· na fila:', ativos.length);
console.log(porEtapa);
console.log(porResp);
console.log('tamanho:', fs.statSync(destino).size, 'bytes');
