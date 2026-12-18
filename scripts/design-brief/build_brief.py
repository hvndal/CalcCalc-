#!/usr/bin/env python3
"""Builds the calcCalc design and motion brief.

Deterministic: the same content.py always yields the same PDF and Markdown.
No generative model is used at build time. The text lives in content.py as
plain data; this script only lays it out.

    python3 scripts/design-brief/build_brief.py [--out docs/design]

Outputs:
    <out>/calcCalc-design-brief.pdf   the brief, styled with the app's own fonts
    <out>/calcCalc-design-brief.md    the same text, for pasting into design tools

Requires: reportlab (pip install reportlab). Fonts come from assets/fonts in the
repo and DejaVu Sans from the system (falls back to Helvetica if missing).
"""
import argparse
import os
import re
import sys

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (
    BaseDocTemplate, CondPageBreak, Flowable, Frame, ListFlowable, ListItem, NextPageTemplate,
    PageBreak, PageTemplate, Paragraph, Preformatted, Spacer, Table, TableStyle,
)
from reportlab.platypus.tableofcontents import TableOfContents

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import content  # noqa: E402  (the text and data; see content.py)

PAGE_W, PAGE_H = A4
MARGIN = 18 * mm
TOP = 24 * mm
BOTTOM = 20 * mm
FRAME_W = PAGE_W - 2 * MARGIN

# calcCalc tokens (src/design/tokens.ts): zine palette and ink
PINK = colors.HexColor('#ECC7D1')
BLUE = colors.HexColor('#5465F6')
INK = colors.HexColor('#1C1B1A')
PAPER = colors.HexColor('#F9F8F4')
WHITE = colors.HexColor('#FFFFFF')
GREY = colors.HexColor('#5C5C66')


# ---------------------------------------------------------------- fonts

def register_fonts():
    fa = os.path.join(REPO, 'assets', 'fonts')
    pdfmetrics.registerFont(TTFont('Pixel', os.path.join(fa, 'PixelifySans_700Bold.ttf')))
    pdfmetrics.registerFont(TTFont('Mono', os.path.join(fa, 'CourierPrime_400Regular.ttf')))
    pdfmetrics.registerFont(TTFont('MonoBold', os.path.join(fa, 'CourierPrime_700Bold.ttf')))
    dj = '/usr/share/fonts/truetype/dejavu'
    if os.path.exists(os.path.join(dj, 'DejaVuSans.ttf')):
        pdfmetrics.registerFont(TTFont('Body', os.path.join(dj, 'DejaVuSans.ttf')))
        pdfmetrics.registerFont(TTFont('BodyBold', os.path.join(dj, 'DejaVuSans-Bold.ttf')))
        ital = os.path.join(dj, 'DejaVuSans-Oblique.ttf')
        pdfmetrics.registerFont(TTFont('BodyItalic', ital if os.path.exists(ital) else os.path.join(dj, 'DejaVuSans.ttf')))
    else:
        pdfmetrics.registerFont(TTFont('Body', os.path.join(fa, 'CourierPrime_400Regular.ttf')))
        pdfmetrics.registerFont(TTFont('BodyBold', os.path.join(fa, 'CourierPrime_700Bold.ttf')))
        pdfmetrics.registerFont(TTFont('BodyItalic', os.path.join(fa, 'CourierPrime_400Regular.ttf')))
    from reportlab.pdfbase.pdfmetrics import registerFontFamily
    registerFontFamily('Body', normal='Body', bold='BodyBold', italic='BodyItalic', boldItalic='BodyBold')


# ---------------------------------------------------------------- colour maths (WCAG 2.2)

def _rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def luminance(h):
    def ch(c):
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = _rgb(h)
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def contrast(a, b):
    hi, lo = sorted([luminance(a), luminance(b)], reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def verdict(ratio):
    if ratio >= 7:
        return 'AAA'
    if ratio >= 4.5:
        return 'AA'
    if ratio >= 3:
        return 'large text and non-text only'
    return 'fails'


# ---------------------------------------------------------------- inline markup

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def inline(s):
    s = esc(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'`(.+?)`', r'<font name="Mono">\1</font>', s)
    return s


def styles():
    base = dict(fontName='Body', textColor=INK)
    return {
        'body': ParagraphStyle('body', fontSize=9.4, leading=13.4, spaceAfter=5, **base),
        'small': ParagraphStyle('small', fontSize=8.2, leading=11, spaceAfter=3, **base),
        'cell': ParagraphStyle('cell', fontSize=7.9, leading=10.2, **base),
        'cellh': ParagraphStyle('cellh', fontSize=7.9, leading=10.2, fontName='BodyBold', textColor=INK),
        'h2': ParagraphStyle('h2', fontName='Pixel', fontSize=13.5, leading=17, spaceBefore=9, spaceAfter=4, textColor=INK),
        'cover_t': ParagraphStyle('cover_t', fontName='Pixel', fontSize=34, leading=38, textColor=INK, spaceAfter=10),
        'cover_s': ParagraphStyle('cover_s', fontName='Body', fontSize=12, leading=17, textColor=INK, spaceAfter=6),
        'cover_m': ParagraphStyle('cover_m', fontName='Mono', fontSize=9, leading=13, textColor=GREY),
        'toc0': ParagraphStyle('toc0', fontName='BodyBold', fontSize=9.5, leading=15, leftIndent=0),
        'toc1': ParagraphStyle('toc1', fontName='Body', fontSize=8.8, leading=13, leftIndent=12),
        'code': ParagraphStyle('code', fontName='Mono', fontSize=7.9, leading=10.4, textColor=INK),
    }


S = styles()


# ---------------------------------------------------------------- flowables

class Banner(Flowable):
    """Section title in the app's card style: pink block, ink border, hard shadow."""

    def __init__(self, text):
        super().__init__()
        self.text = text
        self.plain = text
        self.h = 30

    def wrap(self, aw, ah):
        self.w = aw
        return aw, self.h + 6

    def draw(self):
        c = self.canv
        c.setFillColor(INK)
        c.rect(3, -3, self.w - 3, self.h, stroke=0, fill=1)
        c.setFillColor(PINK)
        c.setStrokeColor(INK)
        c.setLineWidth(1.4)
        c.rect(0, 0, self.w - 3, self.h, stroke=1, fill=1)
        c.setFillColor(INK)
        c.setFont('Pixel', 18)
        c.drawString(10, 9, self.text)


class Heading(Paragraph):
    def __init__(self, text):
        super().__init__(inline(text), S['h2'])
        self.plain = text


class ShadowBox(Flowable):
    """Wraps one flowable in a hard black offset shadow, like a calcCalc card."""

    def __init__(self, inner, pad=6):
        super().__init__()
        self.inner = inner
        self.pad = pad

    def wrap(self, aw, ah):
        iw, ih = self.inner.wrap(aw - self.pad, ah)
        self.iw, self.ih = iw, ih
        self.w = iw + self.pad
        self.h = ih + self.pad
        return self.w, self.h

    def draw(self):
        c = self.canv
        c.setFillColor(INK)
        c.rect(self.pad, 0, self.iw, self.ih, stroke=0, fill=1)
        self.inner.drawOn(c, 0, self.pad)


class Swatches(Flowable):
    """Colourway strip with the real hex values and computed contrast."""

    def __init__(self, items):
        super().__init__()
        self.items = items
        self.h = 112

    def wrap(self, aw, ah):
        self.w = aw
        return aw, self.h

    def draw(self):
        c = self.canv
        n = len(self.items)
        gap = 6
        cw = (self.w - gap * (n - 1)) / n
        for i, it in enumerate(self.items):
            x = i * (cw + gap)
            top = self.h - 4
            c.setFillColor(INK)
            c.rect(x + 2.5, top - 60 - 2.5, cw, 60, stroke=0, fill=1)
            c.setFillColor(colors.HexColor(it['fill']))
            c.setStrokeColor(INK)
            c.setLineWidth(1)
            c.rect(x, top - 60, cw, 60, stroke=1, fill=1)
            c.setFillColor(colors.HexColor(it['accent']))
            c.rect(x + 8, top - 50, cw - 16, 14, stroke=0, fill=1)
            c.setFillColor(INK)
            c.setFont('BodyBold', 7.5)
            c.drawString(x, top - 74, it['name'])
            c.setFont('Body', 6.8)
            c.drawString(x, top - 84, 'Pro' if it['pro'] else 'free')
            c.setFont('Mono', 6.8)
            c.drawString(x, top - 96, 'fill ' + it['fill'])
            c.drawString(x, top - 106, 'accent ' + it['accent'])


# ---------------------------------------------------------------- building blocks

def para(text, style='body'):
    return Paragraph(inline(text), S[style])


def bullets(items, ordered=False):
    flow = [ListItem(Paragraph(inline(it), S['body']), leftIndent=12) for it in items]
    if ordered:
        return ListFlowable(flow, leftIndent=12, bulletType='1', bulletFontName='BodyBold', bulletFontSize=8.5)
    return ListFlowable(flow, leftIndent=12, bulletType='bullet', start='•', bulletFontName='Body', bulletFontSize=8.5)


def table(header, rows, widths_mm):
    data = [[Paragraph(inline(h), S['cellh']) for h in header]]
    for r in rows:
        data.append([Paragraph(inline(str(x)), S['cell']) for x in r])
    cw = [w * mm for w in widths_mm]
    t = Table(data, colWidths=cw, repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0, 0), (-1, -1), 0.6, INK),
        ('BACKGROUND', (0, 0), (-1, 0), PINK),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [WHITE, PAPER]),
    ]))
    # long tables must be able to split across pages; the hard shadow only fits short ones
    return ShadowBox(t, pad=4) if len(rows) <= 7 else t


def callout(title, text):
    body = [Paragraph(inline('**' + title + '**'), S['body']), Paragraph(inline(text), S['body'])]
    t = Table([[body]], colWidths=[FRAME_W - 8 * mm])
    t.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 1.2, INK),
        ('BACKGROUND', (0, 0), (-1, -1), PINK),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    return ShadowBox(t, pad=5)


def palette_block():
    flow = [Swatches(content.PALETTES), Spacer(1, 8)]
    rows = []
    for p in content.PALETTES:
        acc_on_fill = contrast(p['accent'], p['fill'])
        ink_on_fill = contrast(content.INK_HEX, p['fill'])
        acc_ink = contrast(p['accentInk'], p['fill'])
        rows.append([
            p['name'] + (' (Pro)' if p['pro'] else ' (free)'),
            '%s / %s' % (p['fill'], p['accent']),
            '%.2f  %s' % (acc_on_fill, verdict(acc_on_fill)),
            '%.2f  %s' % (acc_ink, verdict(acc_ink)),
            '%.2f  %s' % (ink_on_fill, verdict(ink_on_fill)),
        ])
    flow.append(table(
        ['Colourway', 'Fill / accent', 'Accent on fill', 'Accent ink on fill', 'Ink text on fill'],
        rows, [30, 34, 36, 36, 34],
    ))
    flow.append(Spacer(1, 4))
    flow.append(para(content.PALETTE_NOTE, 'small'))
    return flow


def motion_block():
    rows = [[m['token'], m['now'], m['proposal'], m['why']] for m in content.MOTION]
    return [table(['Interaction', 'Today (tokens)', 'Proposal', 'Why'], rows, [30, 38, 52, 60]), Spacer(1, 4)]


def cover_flow():
    f = [Spacer(1, 40 * mm)]
    f.append(Swatches(content.PALETTES[:6]))
    f.append(Spacer(1, 14 * mm))
    f.append(Paragraph(inline(content.TITLE), S['cover_t']))
    f.append(Paragraph(inline(content.SUBTITLE), S['cover_s']))
    f.append(Spacer(1, 6 * mm))
    for line in content.COVER_META:
        f.append(Paragraph(inline(line), S['cover_m']))
    f.append(Spacer(1, 10 * mm))
    f.append(callout('How to use this brief', content.COVER_HOWTO))
    return f


def build_story(blocks):
    story = []
    for b in blocks:
        kind = b[0]
        if kind == 'h1':
            story += [CondPageBreak(60 * mm), Spacer(1, 4), Banner(b[1]), Spacer(1, 8)]
        elif kind == 'h2':
            story += [CondPageBreak(50 * mm), Heading(b[1])]
        elif kind == 'p':
            story.append(para(b[1]))
        elif kind == 'small':
            story.append(para(b[1], 'small'))
        elif kind == 'ul':
            story += [bullets(b[1]), Spacer(1, 4)]
        elif kind == 'ol':
            story += [bullets(b[1], ordered=True), Spacer(1, 4)]
        elif kind == 'table':
            story += [table(b[1], b[2], b[3]), Spacer(1, 6)]
        elif kind == 'callout':
            story += [callout(b[1], b[2]), Spacer(1, 6)]
        elif kind == 'palette':
            story += palette_block()
        elif kind == 'motion':
            story += motion_block()
        elif kind == 'code':
            story += [Preformatted(b[1], S['code']), Spacer(1, 6)]
        elif kind == 'pagebreak':
            story.append(PageBreak())
        elif kind == 'spacer':
            story.append(Spacer(1, b[1]))
        else:
            raise ValueError('unknown block: %r' % (kind,))
    return story


# ---------------------------------------------------------------- document

class Brief(BaseDocTemplate):
    def afterFlowable(self, f):
        if isinstance(f, Banner):
            self.notify('TOCEntry', (0, f.plain, self.page))
        elif isinstance(f, Heading):
            self.notify('TOCEntry', (1, f.plain, self.page))


class NumberedCanvas(rl_canvas.Canvas):
    """Two-pass canvas so each page can print 'p. X / Y'."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._pages = []

    def showPage(self):
        self._pages.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._pages)
        for state in self._pages:
            self.__dict__.update(state)
            if self._pageNumber > 1:
                self._chrome(total)
            rl_canvas.Canvas.showPage(self)
        rl_canvas.Canvas.save(self)

    def _chrome(self, total):
        self.saveState()
        self.setStrokeColor(INK)
        self.setLineWidth(0.6)
        self.line(MARGIN, PAGE_H - 14 * mm, PAGE_W - MARGIN, PAGE_H - 14 * mm)
        self.setFont('MonoBold', 7.5)
        self.setFillColor(INK)
        self.drawString(MARGIN, PAGE_H - 11 * mm, 'calcCalc  design and motion brief')
        self.drawRightString(PAGE_W - MARGIN, PAGE_H - 11 * mm, content.VERSION)
        self.drawCentredString(PAGE_W / 2, 10 * mm, 'p. %d / %d' % (self._pageNumber, total))
        self.restoreState()


def build_pdf(blocks, path):
    doc = Brief(path, pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN,
                topMargin=TOP, bottomMargin=BOTTOM,
                title=content.TITLE, author='calcCalc project',
                subject='Design, motion, shader and monetisation brief',
                creator='scripts/design-brief/build_brief.py')
    frame = Frame(MARGIN, BOTTOM, FRAME_W, PAGE_H - TOP - BOTTOM, id='main', leftPadding=0, rightPadding=0)
    doc.addPageTemplates([PageTemplate(id='Cover', frames=[frame]),
                          PageTemplate(id='Body', frames=[frame])])

    toc = TableOfContents()
    toc.levelStyles = [S['toc0'], S['toc1']]

    story = cover_flow()
    story += [NextPageTemplate('Body'), PageBreak(), Paragraph('Contents', S['h2']), toc, PageBreak()]
    story += build_story(blocks)
    doc.multiBuild(story, canvasmaker=NumberedCanvas)


def md_escape_cell(s):
    return str(s).replace('|', '\\|').replace('\n', ' ')


def build_md(blocks, path):
    out = ['# ' + content.TITLE, '', '*' + content.SUBTITLE + '*', '']
    out += ['> ' + line for line in content.COVER_META] + ['']
    out += ['> **How to use this brief.** ' + content.COVER_HOWTO, '']
    for b in blocks:
        kind = b[0]
        if kind == 'h1':
            out += ['## ' + b[1], '']
        elif kind == 'h2':
            out += ['### ' + b[1], '']
        elif kind in ('p', 'small'):
            out += [b[1], '']
        elif kind == 'ul':
            out += ['- ' + i for i in b[1]] + ['']
        elif kind == 'ol':
            out += ['%d. %s' % (n + 1, i) for n, i in enumerate(b[1])] + ['']
        elif kind == 'table':
            head, rows = b[1], b[2]
            out.append('| ' + ' | '.join(md_escape_cell(h) for h in head) + ' |')
            out.append('|' + '---|' * len(head))
            for r in rows:
                out.append('| ' + ' | '.join(md_escape_cell(x) for x in r) + ' |')
            out.append('')
        elif kind == 'callout':
            out += ['> **' + b[1] + '** ' + b[2], '']
        elif kind == 'palette':
            out.append('| Colourway | Fill | Accent | Accent on fill | Accent ink on fill | Ink on fill |')
            out.append('|---|---|---|---|---|---|')
            for p in content.PALETTES:
                out.append('| %s%s | %s | %s | %.2f | %.2f | %.2f |' % (
                    p['name'], ' (Pro)' if p['pro'] else '', p['fill'], p['accent'],
                    contrast(p['accent'], p['fill']), contrast(p['accentInk'], p['fill']),
                    contrast(content.INK_HEX, p['fill'])))
            out += ['', content.PALETTE_NOTE, '']
        elif kind == 'motion':
            out.append('| Interaction | Today (tokens) | Proposal | Why |')
            out.append('|---|---|---|---|')
            for m in content.MOTION:
                out.append('| %s | %s | %s | %s |' % tuple(md_escape_cell(m[k]) for k in ('token', 'now', 'proposal', 'why')))
            out.append('')
        elif kind == 'code':
            out += ['```', b[1].rstrip('\n'), '```', '']
        elif kind == 'spacer' or kind == 'pagebreak':
            pass
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(out).rstrip() + '\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default=os.path.join(REPO, 'docs', 'design'))
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    register_fonts()
    blocks = content.BLOCKS
    pdf = os.path.join(args.out, 'calcCalc-design-brief.pdf')
    md = os.path.join(args.out, 'calcCalc-design-brief.md')
    build_pdf(blocks, pdf)
    build_md(blocks, md)
    print('wrote', pdf)
    print('wrote', md)


if __name__ == '__main__':
    main()
