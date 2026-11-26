#!/usr/bin/env python3
"""Gera os PDFs fictícios do protótipo (assets/dossie-demonstracao.pdf e assets/documento-demonstracao.pdf).

Uso: python3 ferramentas/gerar-pdfs.py   (precisa do reportlab)
Conteúdo 100% fictício, com o cabeçalho "Dossiê de demonstração". Sem aleatoriedade: o arquivo sai sempre igual.
"""
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.graphics.shapes import Drawing, Rect, String, Line
from reportlab.graphics import renderPDF

TRILHA = colors.HexColor('#A8431A')
TINTA = colors.HexColor('#2A1C12')
ARDOSIA = colors.HexColor('#665A4E')
LINHA = colors.HexColor('#D6D1C6')
PAPEL = colors.HexColor('#EDECE5')
OK = colors.HexColor('#1C7A4D')
MARCADOR = colors.HexColor('#E8B712')

RAIZ = Path(__file__).resolve().parent.parent / 'assets'
L, A = A4


def cabecalho(c, pagina, total, titulo='Dossiê de demonstração'):
    c.setFillColor(TINTA)
    c.rect(0, A - 22 * mm, L, 22 * mm, stroke=0, fill=1)
    c.setFillColor(colors.white)
    c.setFont('Helvetica-Bold', 13)
    c.drawString(18 * mm, A - 13 * mm, titulo)
    c.setFont('Helvetica', 8.5)
    c.drawRightString(L - 18 * mm, A - 13 * mm, 'SIGRASTRO · Protótipo com dados fictícios')
    c.setFillColor(ARDOSIA)
    c.setFont('Helvetica', 8)
    c.drawString(18 * mm, 12 * mm, 'Documento gerado para demonstração. Nenhum dado deste arquivo é real.')
    c.drawRightString(L - 18 * mm, 12 * mm, f'Página {pagina} de {total}')


def texto(c, x, y, linhas, tamanho=10.5, cor=TINTA, entre=15):
    c.setFillColor(cor)
    c.setFont('Helvetica', tamanho)
    for linha in linhas:
        c.drawString(x, y, linha)
        y -= entre
    return y


def dossie():
    total = 5
    c = canvas.Canvas(str(RAIZ / 'dossie-demonstracao.pdf'), pagesize=A4)
    c.setTitle('Dossiê de demonstração')
    c.setAuthor('SIGRASTRO (protótipo)')

    # 1. capa
    cabecalho(c, 1, total)
    c.setFillColor(TRILHA)
    c.setFont('Helvetica-Bold', 11)
    c.drawString(18 * mm, A - 50 * mm, 'PROCESSO · REQUERIMENTO DE OUTORGA')
    c.setFillColor(TINTA)
    c.setFont('Helvetica-Bold', 34)
    c.drawString(18 * mm, A - 66 * mm, 'Dossiê de demonstração')
    y = texto(c, 18 * mm, A - 82 * mm, [
        'Interessado: Fazenda Exemplo Ltda (fictício)',
        'Tipo de processo: Captação superficial',
        'Gerado em 26/11/2026 por um perfil de demonstração',
        'Documentos: 4 · ordem cronológica pela data da origem',
    ], 12, TINTA, 19)
    c.setFillColor(MARCADOR)
    c.rect(18 * mm, y - 8 * mm, 50 * mm, 3 * mm, stroke=0, fill=1)
    c.setFillColor(ARDOSIA)
    c.setFont('Helvetica-Oblique', 10)
    c.drawString(18 * mm, y - 20 * mm, 'Este arquivo existe só para mostrar como o dossiê fica: capa, sumário, documentos, tabela e gráfico.')
    c.showPage()

    # 2. sumário
    cabecalho(c, 2, total)
    c.setFillColor(TINTA)
    c.setFont('Helvetica-Bold', 20)
    c.drawString(18 * mm, A - 42 * mm, 'Sumário')
    itens = [('1. Requerimento assinado (exemplo)', 3), ('2. Planilha de vazões (convertida para PDF)', 4),
             ('3. Parecer técnico com gráfico (exemplo)', 5)]
    y = A - 58 * mm
    for rotulo, pag in itens:
        c.setFont('Helvetica', 12)
        c.setFillColor(TINTA)
        c.drawString(18 * mm, y, rotulo)
        c.setFillColor(ARDOSIA)
        c.drawRightString(L - 18 * mm, y, str(pag))
        c.setStrokeColor(LINHA)
        c.line(18 * mm, y - 4, L - 18 * mm, y - 4)
        y -= 11 * mm
    c.showPage()

    # 3. requerimento (texto)
    cabecalho(c, 3, total)
    c.setFillColor(TINTA)
    c.setFont('Helvetica-Bold', 16)
    c.drawString(18 * mm, A - 40 * mm, 'Requerimento assinado (exemplo)')
    texto(c, 18 * mm, A - 54 * mm, [
        'O interessado fictício solicita a outorga de direito de uso de recursos hídricos para captação',
        'superficial destinada à irrigação, conforme os dados do formulário eletrônico de demonstração.',
        '',
        'Ponto de captação: coordenadas de exemplo (não correspondem a nenhum lugar real).',
        'Vazão requerida: 12,5 m3/h, regime de 10 h/dia, 22 dias/mês.',
        'Finalidade: Irrigação · Atividade: Captação superficial.',
        '',
        'Declaro, para fins de demonstração, que as informações acima são fictícias.',
        '',
        'Assinatura: ______________________________   (Interessado de demonstração)',
    ])
    c.showPage()

    # 4. tabela
    cabecalho(c, 4, total)
    c.setFillColor(TINTA)
    c.setFont('Helvetica-Bold', 16)
    c.drawString(18 * mm, A - 40 * mm, 'Planilha de vazões (convertida para PDF)')
    c.setFillColor(OK)
    c.setFont('Helvetica', 9)
    c.drawString(18 * mm, A - 47 * mm, 'Convertido de XLSX para PDF pelo SIGRASTRO. O arquivo original não foi alterado.')
    cab = ['Mês', 'Vazão (m3/h)', 'Horas/dia', 'Dias', 'Volume (m3)']
    linhas = [
        ('Jan', 12.5, 10, 22), ('Fev', 12.5, 10, 20), ('Mar', 11.0, 9, 22), ('Abr', 10.5, 9, 21), ('Mai', 9.0, 8, 22),
        ('Jun', 8.5, 8, 21), ('Jul', 8.0, 8, 22), ('Ago', 8.5, 8, 22), ('Set', 9.5, 9, 21), ('Out', 11.0, 10, 22),
        ('Nov', 12.0, 10, 21), ('Dez', 12.5, 10, 20),
    ]
    x0, y = 18 * mm, A - 60 * mm
    larg = [(L - 36 * mm) / 5] * 5
    c.setFillColor(PAPEL)
    c.rect(x0, y - 3, sum(larg), 18, stroke=0, fill=1)
    c.setFillColor(TINTA)
    c.setFont('Helvetica-Bold', 10)
    x = x0
    for i, h in enumerate(cab):
        c.drawString(x + 6, y + 3, h)
        x += larg[i]
    total_vol = 0
    c.setFont('Helvetica', 10)
    for mes, v, h, d in linhas:
        y -= 20
        vol = v * h * d
        total_vol += vol
        x = x0
        for i, val in enumerate([mes, f'{v:.1f}'.replace('.', ','), str(h), str(d), f'{vol:,.0f}'.replace(',', '.')]):
            c.drawString(x + 6, y + 3, val)
            x += larg[i]
        c.setStrokeColor(LINHA)
        c.line(x0, y - 3, x0 + sum(larg), y - 3)
    y -= 22
    c.setFont('Helvetica-Bold', 10)
    c.drawString(x0 + 6, y + 3, 'Total')
    c.drawString(x0 + sum(larg[:4]) + 6, y + 3, f'{total_vol:,.0f}'.replace(',', '.'))
    c.setStrokeColor(TINTA)
    c.line(x0, y + 16, x0 + sum(larg), y + 16)
    c.showPage()

    # 5. gráfico
    cabecalho(c, 5, total)
    c.setFillColor(TINTA)
    c.setFont('Helvetica-Bold', 16)
    c.drawString(18 * mm, A - 40 * mm, 'Parecer técnico com gráfico (exemplo)')
    texto(c, 18 * mm, A - 52 * mm, [
        'Volume mensal captado (m3), dados fictícios da planilha da página anterior.',
    ], 10, ARDOSIA)
    d = Drawing(170 * mm, 90 * mm)
    maximo = max(v * h * dd for _, v, h, dd in linhas)
    base_x, base_y, alt = 14 * mm, 12 * mm, 70 * mm
    passo = (150 * mm) / 12
    d.add(Line(base_x, base_y, base_x + 150 * mm, base_y, strokeColor=TINTA, strokeWidth=1))
    for i, (mes, v, h, dd) in enumerate(linhas):
        vol = v * h * dd
        hgt = vol / maximo * alt
        d.add(Rect(base_x + i * passo + 3, base_y, passo - 6, hgt, fillColor=TRILHA, strokeColor=TINTA, strokeWidth=0.8))
        d.add(String(base_x + i * passo + passo / 2, base_y - 10, mes, fontSize=8, fillColor=TINTA, textAnchor='middle'))
        d.add(String(base_x + i * passo + passo / 2, base_y + hgt + 3, f'{vol:,.0f}'.replace(',', '.'), fontSize=6.5, fillColor=TINTA, textAnchor='middle'))
    renderPDF.draw(d, c, 18 * mm, A - 160 * mm)
    texto(c, 18 * mm, A - 175 * mm, [
        'Conclusão (fictícia): a vazão requerida é compatível com a disponibilidade hídrica simulada.',
        'Parecer de demonstração, sem valor técnico ou legal.',
    ], 10.5)
    c.showPage()
    c.save()


def documento():
    c = canvas.Canvas(str(RAIZ / 'documento-demonstracao.pdf'), pagesize=A4)
    c.setTitle('Documento de demonstração')
    cabecalho(c, 1, 1, 'Documento de demonstração')
    c.setFillColor(TINTA)
    c.setFont('Helvetica-Bold', 18)
    c.drawString(18 * mm, A - 42 * mm, 'Documento de demonstração')
    texto(c, 18 * mm, A - 56 * mm, [
        'Este é o arquivo que o protótipo abre em qualquer "Visualizar".',
        'No sistema real, aqui aparece o documento do requerimento (PDF original ou convertido).',
        '',
        'Todos os nomes, números e documentos do protótipo são fictícios.',
    ])
    c.showPage()
    c.save()


if __name__ == '__main__':
    RAIZ.mkdir(parents=True, exist_ok=True)
    dossie()
    documento()
    print('PDFs gravados em', RAIZ)
