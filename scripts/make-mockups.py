#!/usr/bin/env python3
"""Generates docs/mockups/assist-and-logic.html: six DESIGN mockups (not built screens).
Every number and truth-table row is computed here, not typed by hand."""
from fractions import Fraction
from itertools import product
from math import gcd, floor, log10, ceil
import html

import re as _re
def esc(s): return html.escape(s, quote=False)
def dg(s):
    """Escaped text with every digit set in the typewriter face: the pixel face's 2 and 8 look alike."""
    return _re.sub(r'(\d+)', r'<span class="d">\1</span>', esc(s))
def grp(n): return f"{n:,}"

# ---- logic ---------------------------------------------------------------------------------
IMP = lambda a, b: (not a) or b
P_TXT, Q_TXT = "it rains", "the street is wet"

def table(premises, conclusion):
    rows = []
    for p, q in product([True, False], repeat=2):
        pr = [f(p, q) for f in premises]
        rows.append(dict(p=p, q=q, pr=pr, c=conclusion(p, q), allp=all(pr)))
    valid = all(r['c'] for r in rows if r['allp'])
    return rows, valid

MP_ROWS, MP_VALID = table([IMP, lambda p, q: p], lambda p, q: q)       # p→q, p ∴ q
AC_ROWS, AC_VALID = table([IMP, lambda p, q: q], lambda p, q: p)       # p→q, q ∴ p
assert MP_VALID and not AC_VALID
AC_COUNTER = next(r for r in AC_ROWS if r['allp'] and not r['c'])

def tf(b): return 'true' if b else 'false'

def truth_table(rows, heads, mark):
    out = ['<table class="tt"><tr>' + ''.join(f'<th>{h}</th>' for h in heads) + '</tr>']
    for r in rows:
        cls = ' class="hit"' if mark(r) else ''
        cells = [tf(r['p']), tf(r['q'])] + [tf(x) for x in r['pr']] + [tf(r['c'])]
        out.append(f'<tr{cls}>' + ''.join(f'<td>{c}</td>' for c in cells) + '</tr>')
    out.append('</table>')
    return ''.join(out)

# ---- calculator ----------------------------------------------------------------------------
A, B, C = 1250, 3, 480
STEP1 = B * C
ANSWER = A + STEP1
def ballpark(x):
    e = floor(log10(abs(x))); lead = abs(x) / 10**e
    unit = 10 ** (e - (1 if lead < 2 else 0))
    return round(abs(x) / unit) * unit
BALL = ballpark(ANSWER)
LINE_MAX = 10 ** ceil(log10(ANSWER))
LINE_AT = ANSWER / LINE_MAX * 100

# ---- why card ------------------------------------------------------------------------------
BILL, PEOPLE = Fraction('86.40'), 4
EACH = BILL / PEOPLE
def money(fr): return f"{float(fr):.2f}"

# ---- fractions -----------------------------------------------------------------------------
N, D = 18, 24
G = gcd(N, D); RN, RD = N // G, D // G
SCALE_TO = 20
SCALE_N = Fraction(RN, RD) * SCALE_TO
assert SCALE_N.denominator == 1
DEC = float(Fraction(RN, RD))
bar = ''.join(f'<i class="{"on" if i < RN else ""}"></i>' for i in range(RD))

def phone(n, title, tag, body):
    return f'''<section class="shot" id="s{n}">
  <div class="cap"><b>{dg(str(n))}. {dg(title)}</b><span class="tag">{esc(tag)}</span></div>
  <div class="phone">{body}</div>
</section>'''

def header(name, assist=True):
    a = '<span class="chip on">assist on</span>' if assist else ''
    return f'<div class="hdr"><span class="pill">{esc(name)} <span class="sym">▾</span></span><span class="sp"></span>{a}<span class="q">?</span></div>'

STRIP = '<div class="strip">' + ''.join(f'<span class="key sym">{k}</span>' for k in ['p', 'q', 'r', '¬', '∧', '∨', '→', '↔', '( )']) + '</div>'

def letters():
    return f'''<div class="card cream sm"><div class="lbl">name your letters</div>
<div class="row"><b class="sym">p</b><span class="in">{esc(P_TXT)}</span></div>
<div class="row"><b class="sym">q</b><span class="in">{esc(Q_TXT)}</span></div></div>'''

s1 = header('discrete · logic') + f'''
<h2>check an argument</h2>
{letters()}
<div class="card sm"><div class="lbl">starting lines</div>
<div class="arg"><span class="sym">p → q</span><em>if {esc(P_TXT)}, then {esc(Q_TXT)}</em></div>
<div class="arg"><span class="sym">p</span><em>{esc(P_TXT)}</em></div>
<div class="lbl so">so</div>
<div class="arg"><span class="sym">q</span><em>{esc(Q_TXT)}</em></div></div>
<div class="card mint sm"><div class="verdict">it follows.</div>
<div class="rule">rule: <b>modus ponens</b></div>
<p>why: there is one case where both starting lines are true, and in it the last line is true too.</p></div>
{truth_table(MP_ROWS, ['p', 'q', 'line 1', 'line 2', 'so'], lambda r: r['allp'])}
<div class="hint">the lit row is the only one that matters</div>
{STRIP}'''

s2 = header('discrete · logic') + f'''
<h2>check an argument</h2>
{letters()}
<div class="card sm"><div class="lbl">starting lines</div>
<div class="arg"><span class="sym">p → q</span><em>if {esc(P_TXT)}, then {esc(Q_TXT)}</em></div>
<div class="arg"><span class="sym">q</span><em>{esc(Q_TXT)}</em></div>
<div class="lbl so">so</div>
<div class="arg"><span class="sym">p</span><em>{esc(P_TXT)}</em></div></div>
<div class="card cream sm"><div class="verdict">it does not follow.</div>
<p>both starting lines true, last line false:</p>
<p class="case">"{esc(P_TXT)}" is <b>{tf(AC_COUNTER['p'])}</b><br>"{esc(Q_TXT)}" is <b>{tf(AC_COUNTER['q'])}</b></p>
<div class="rule">name of this slip: <b>affirming the consequent</b></div></div>
{truth_table(AC_ROWS, ['p', 'q', 'line 1', 'line 2', 'so'], lambda r: r['allp'] and not r['c'])}
{STRIP}'''

s3 = header('calculator') + f'''
<div class="dim"><div class="disp"><div class="expr">{money(BILL)} ÷ {PEOPLE}</div></div></div>
<div class="sheet">
<div class="hint left">you held down</div>
<div class="bigkey">÷</div>
<div class="lbl">when you would reach for it</div>
<div class="card mint sm"><p>{PEOPLE} friends, one bill of {money(BILL)}.</p>
<div class="expr2">{money(BILL)} ÷ {PEOPLE} = <b>{money(EACH)}</b> each</div>
<span class="btn">try it</span></div>
<div class="lbl">what it is called</div><p class="pl">divide</p>
<div class="lbl">what it does</div><p class="pl">shares one amount into equal parts.</p>
<div class="lbl">what you do not need</div><p class="pl">to remember how. the calculator does the sharing. you only choose when.</p>
<div class="lbl">also for</div>
<div class="chips"><span class="chip">price per item</span><span class="chip">halve a recipe</span><span class="chip">distance ÷ time</span></div>
</div>'''

kp = [('7','',''),('8','',''),('9','',''),('÷','divide','op'),
      ('4','',''),('5','',''),('6','',''),('×','times','op'),
      ('1','',''),('2','',''),('3','',''),('−','minus','op'),
      ('0','',''),('.','',''),('=','equals','eq'),('+','plus','op')]
keys = ''.join(f'<span class="k {c}">{k}<small>{s}</small></span>' for k, s, c in kp)
ans = grp(ANSWER).split(',')
s4 = header('calculator') + f'''
<div class="disp"><div class="expr">{grp(A)} + {B} × {C}</div>
<div class="ans">= <span class="band b1">{ans[0]}</span><span class="comma">,</span><span class="band b0">{ans[1]}</span></div>
<div class="bands"><span class="b1">thousands</span><span class="b0">ones</span></div></div>
<div class="card sm"><div class="lbl">roughly</div>
<div class="about">about {grp(BALL)}</div>
<div class="nl"><i style="left:{LINE_AT:.1f}%"></i></div>
<div class="nlt"><span>0</span><span>{grp(LINE_MAX // 2)}</span><span>{grp(LINE_MAX)}</span></div></div>
<div class="card cream sm"><div class="lbl">how it got there</div>
<div class="step"><b>1</b><span>{B} × {C} = {grp(STEP1)}</span></div>
<p class="why">why first: times before plus. "{B} × {C}" is one amount, so it has to be known before it can be added.</p>
<div class="step"><b>2</b><span>{grp(A)} + {grp(STEP1)} = {grp(ANSWER)}</span></div>
<span class="btn ghost">say it back</span></div>
<div class="pad">{keys}</div>'''

tasks = [('everyday', [('double or halve a recipe', 'cooking', ''), ('cups to grams', 'cooking', ''),
                       ('split a bill and tip', 'money', ''), ('what is the sale price', 'money', ''),
                       ('add feet and inches', 'build', ''), ('simplify a fraction', 'fractions', '')]),
         ('study', [('check an argument', 'discrete', 'pro'), ('is it always true (truth table)', 'discrete', 'pro'),
                    ('find a derivative', 'calc 1', 'pro')])]
tl = ''
for g, items in tasks:
    tl += f'<div class="lbl grp">{g}</div>'
    for t, m, pro in items:
        tl += f'<div class="task"><span>{esc(t)}</span><span class="m">{esc(m)}{" · pro" if pro else ""}</span></div>'
s5 = f'''<div class="hdr"><span class="logo">CalcCalc</span><span class="sp"></span><span class="chip on">assist on</span></div>
<h2>what do you want to do?</h2>
<div class="search">try "split a bill" or "modus ponens"</div>
<div class="seg"><span class="on">by task</span><span>by tool or course</span></div>
{tl}'''

s6 = header('fractions & ratios') + f'''
<div class="disp"><div class="expr">{N}/{D}</div>
<div class="ans frac"><span class="fr"><i>{RN}</i><i>{RD}</i></span><span class="words">three quarters</span></div></div>
<div class="card sm"><div class="lbl">how big</div>
<div class="fbar">{bar}</div>
<div class="nlt"><span>0</span><span>half</span><span>1</span></div></div>
<div class="card cream sm"><div class="lbl">how it got there</div>
<div class="step"><b>1</b><span>{N} and {D} both divide by {G}</span></div>
<div class="step"><b>2</b><span>{N} ÷ {G} = {RN}, {D} ÷ {G} = {RD}</span></div>
<p class="why">why: same amount, smaller numbers.</p></div>
<div class="card sm"><div class="lbl">other ways to write it</div>
<div class="alt"><span>ratio</span><b>{RN} : {RD}</b></div>
<div class="alt"><span>decimal</span><b>{DEC:g}</b></div>
<div class="alt"><span>percent</span><b>{DEC*100:g}%</b></div></div>
<div class="card mint sm"><div class="lbl">keep the ratio, change one side</div>
<div class="scale"><b>{RN} : {RD}</b><span>=</span><span class="in n">{SCALE_N.numerator}</span><span>:</span><span class="in n">{SCALE_TO}</span></div></div>
<div class="strip"><span class="key">a/b</span><span class="key">a:b</span><span class="key">scale</span></div>'''

# ---- first launch ---------------------------------------------------------------------------
MARK, WORD, SCREENS = '../../assets/brand/mark.png', 'wordmark.png', '../screens/'

def dots(i, n=3):
    return '<div class="dots">' + ''.join('<i class="%s"></i>' % ('on' if k == i else '') for k in range(n)) + '</div>'

def qhead(i):
    return ('<div class="hdr"><span class="lang">English · <u>change</u></span><span class="sp"></span>'
            '<span class="skip">skip</span></div>' + dots(i))

def opts(items, multi=False):
    out = ''
    for label, sub, on in items:
        kind = 'box' if multi else 'rad'
        mark = '<b class="%s%s"></b>' % (kind, ' on' if on else '')
        small = '<small>%s</small>' % esc(sub) if sub else ''
        out += '<div class="opt%s">%s<span><strong>%s</strong>%s</span></div>' % (' on' if on else '', mark, esc(label), small)
    return out

NEXT = '<div class="sp"></div><span class="btn wide">next</span>'

o0 = ('<div class="splash"><img class="mark" src="%s" alt="CalcCalc mark">'
      '<img class="word" src="%s" alt="calcCalc. fractions stay fractions."></div>'
      '<div class="hint">tap to skip</div>') % (MARK, WORD)

o1 = (qhead(0) + '<h2>who is it for?</h2>'
      + opts([('me', '', True), ('my child', '', False), ('my students', 'I teach at home', False)])
      + '<div class="sp"></div><div class="foot">your answers stay on this phone.</div><span class="btn wide">next</span>')

o2 = (qhead(1) + '<h2>where are you at?</h2>'
      + opts([('primary school', 'about 5 to 10', False), ('middle school', 'about 11 to 13', False),
              ('high school', 'about 14 to 18', False), ('college or university', '', True),
              ('adult, everyday life', '', False)]) + NEXT)

o3 = (qhead(2) + '<h2>what brings you here?</h2><div class="lbl">pick any</div>'
      + opts([('everyday sums', 'cooking, money, DIY', False), ('school homework', '', False),
              ('college courses', 'calculus, logic', True), ('teaching at home', '', False)], multi=True)
      + '<div class="card mint sm switchcard"><div class="swrow"><strong>numbers are hard for me</strong>'
        '<span class="sw on"><i></i></span></div>'
        '<p>calmer screens: words under the keys, every step explained, nothing timed. works with anything above.</p></div>'
      + NEXT)

def alt(a, b): return '<div class="alt"><b>%s</b><span>%s</span></div>' % (esc(a), b)

o4 = ('<div class="hdr"><span class="sp"></span><span class="skip">edit</span></div><h2>your setup</h2>'
      '<div class="card cream sm"><div class="lbl">home will show</div>'
      + alt('check an argument', 'logic') + alt('calc 1', 'derivatives') + alt('calculator', 'exact answers')
      + alt('fractions and ratios', '')
      + '<p class="why0">everything else is one tap away under "all tools".</p></div>'
      '<div class="card mint sm"><div class="lbl">how it looks</div>' + alt('calm view', 'on')
      + '<p class="why0">words under keys · steps with reasons · no timers</p></div>'
      '<div class="card sm"><div class="lbl">language</div>' + alt('English', '<u>change</u>') + '</div>'
      '<div class="hint">change any of this later in settings</div>'
      '<div class="sp"></div><span class="btn wide">start</span>')

# ---- homes ----------------------------------------------------------------------------------
def tile(name, blurb, fill, tag=''):
    t = '<i>%s</i>' % tag if tag else ''
    return '<div class="tile %s"><div class="tn"><b>%s</b>%s</div><span>%s</span></div>' % (fill, dg(name), t, esc(blurb))

def home_head(chip, on=False):
    return ('<div class="hdr"><span class="hb">toolbox</span><span class="sp"></span><span class="chip%s">%s</span></div>'
            '<div class="search">what do you want to do?</div>') % (' on' if on else '', esc(chip))

MORE = '<div class="more">all tools <span class="sym">▾</span></div>'

h1 = (home_head('homeschool')
      + '<div class="tiles">' + tile('school', 'fractions with steps', 'pk') + tile('fractions', 'simplify, ratios, scale', 'cr')
      + tile('calculator', 'exact answers, shows its work', 'mt') + tile('money', 'tip, split, discount', 'pk') + '</div>'
      '<div class="card cream sm"><div class="lbl">for the teacher</div>'
      + alt('work log', 'every step, with the time') + alt('print a page', 'PDF · pro')
      + alt('exam-safe', 'offline, no web answers') + '</div>' + MORE)

h2 = (home_head('college')
      + '<div class="tiles">' + tile('discrete', 'logic, proofs, mod', 'mt', 'pro') + tile('calc 1', 'limits and derivatives', 'cr', 'pro')
      + tile('calc 2', 'integrals and series', 'pk', 'pro') + tile('calculator', 'exact answers, shows its work', 'mt') + '</div>'
      '<div class="card sm"><div class="lbl">try one free</div>'
      + alt('is this argument right?', 'modus ponens') + alt('slope of a curve at a point', 'calc 1') + '</div>' + MORE)

def bigrow(t, m): return '<div class="bigrow"><b>%s</b><span>%s</span></div>' % (esc(t), esc(m))

h3 = (home_head('calm view on', True)
      + bigrow('work out a sum, and see why', 'calculator') + bigrow('is this argument right?', 'logic · first one free')
      + bigrow('split a bill', 'money') + bigrow('double a recipe', 'cooking')
      + '<div class="hint">four things at a time. the rest is still here.</div>' + MORE)

def note(text): return '<p class="fnote">%s</p>' % esc(text)

def phoneN(n, title, tag, body, under):
    return phone(n, title, tag, body).replace('</section>', under + '</section>')

def built(n, title, file):
    return ('<section class="shot" id="s%s"><div class="cap"><b>%s. %s</b>'
            '<span class="tag built">built · real screenshot (web build)</span></div>'
            '<div class="phone real"><img src="%s%s" alt="%s"></div></section>') % (n, dg(n), esc(title), SCREENS, file, esc(title))

ROWS = [
 ('A. first launch', 'one question per screen, each can be skipped, about four taps in total', [
   phoneN('A1', 'logo', 'design · free', o0, note('holds about 3 seconds on the very first launch only, then fades. tap to skip. later launches open straight away.')),
   phone('A2', 'who is it for', 'design · free', o1),
   phoneN('A3', 'age or grade', 'design · free', o2, note('asked as a band, never a birth date. kept on the phone only.')),
   phoneN('A4', 'purpose, plus one switch', 'design · free', o3, note('"numbers are hard for me" is a switch, not a type: it works together with school, college or everyday.')),
   phone('A5', 'your setup', 'design · free', o4)]),
 ('B. home, by what you answered', 'same app, fewer things on the first screen. nothing is removed: "all tools" opens the rest.', [
   phone('B1', 'home for teaching at home', 'design · step log and PDF come last', h1),
   phone('B2', 'home for college', 'design · logic and calculus are the paid part', h2),
   phone('B3', 'home with the switch on', 'design · free', h3)]),
 ('C. logic', 'the part that is built first after the questions', [
   phone('C1', 'an argument that holds', 'design · paid, first example free', s1),
   phone('C2', 'an argument that does not hold', 'design', s2)]),
 ('D. help while you work', 'shown only when the switch is on', [
   phone('D1', 'why is this key here?', 'design · free', s3),
   phone('D2', 'calculator, calm view', 'design · free', s4),
   phone('D3', 'fractions and ratios', 'design · free', s6)]),
 ('E. already built', 'real screenshots of what is in the app today', [
   built('E1', 'home with two groups', 'p1-home.png'),
   built('E2', 'tool switcher', 'p1-switcher.png'),
   built('E3', 'how this tool works', 'p1-how.png'),
   built('E4', 'repeating decimal bar', 'p1-calculator-repeating.png'),
   built('E5', 'cups to grams', 'p1-cooking-grams.png')]),
]

CSS_ADD = r'''
.board{display:flex;flex-wrap:wrap;gap:40px 44px;margin-bottom:56px}
.rowhead{margin:0 0 16px;border-top:3px solid var(--ink);padding-top:14px}
.rh{font-size:28px}.rowhead p{color:var(--soft)}
.shot{width:397px}
.d{font-family:'Courier Prime',monospace;font-weight:700}
.fnote{font-size:12.5px;color:var(--soft);margin-top:14px;max-width:390px;line-height:1.35}
.tag.built{color:var(--blueink);font-weight:700}
.phone.real{padding:0}.phone.real img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.splash{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px}
.splash .mark{width:210px}.splash .word{width:290px}
.lang{font-size:13px;color:var(--soft)}
.skip{font-size:14px;color:var(--blueink)}
.dots{display:flex;gap:7px;margin:2px 0 4px}
.dots i{width:26px;height:6px;border:1.5px solid var(--ink);background:var(--lift)}
.dots i.on{background:var(--blue)}
.opt{display:flex;gap:12px;align-items:center;min-height:56px;border:2px solid var(--ink);background:var(--lift);box-shadow:3px 3px 0 var(--ink);padding:8px 12px;margin-right:3px}
.opt.on{background:var(--bluefill)}
.opt span{display:flex;flex-direction:column}
.opt strong{font-size:17px}
.opt small{font-size:12.5px;color:var(--soft)}
.rad,.box{width:20px;height:20px;border:2px solid var(--ink);background:var(--lift);flex:none;box-sizing:border-box}
.rad{border-radius:50%}
.rad.on{background:var(--blue);box-shadow:inset 0 0 0 3px var(--lift)}
.box.on{background:var(--blue)}
.foot{font-size:12.5px;color:var(--soft);text-align:center}
.btn.wide{display:block;text-align:center;padding:12px;font-size:17px;margin-right:3px}
.switchcard{margin-top:4px}
.swrow{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}
.swrow strong{font-size:16px}
.sw{width:46px;height:26px;border:2px solid var(--ink);border-radius:999px;background:var(--lift);position:relative;flex:none}
.sw i{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:var(--ink)}
.sw.on{background:var(--blue)}.sw.on i{left:22px;background:var(--paper)}
.why0{font-size:12.5px !important;color:var(--soft);margin-top:4px}
.alt span{color:var(--soft);font-size:13px;text-align:right}
.hb{font-family:'Pixelify Sans',sans-serif;font-weight:700;font-size:30px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-right:4px}
.tile{border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);padding:12px;height:112px;display:flex;flex-direction:column;justify-content:space-between}
.tile .tn{display:flex;justify-content:space-between;align-items:baseline}
.tile b{font-family:'Pixelify Sans',sans-serif;font-size:19px}
.tile i{font-style:normal;font-size:11px;color:var(--soft)}
.tile span{font-size:12.5px;color:var(--soft)}
.pk{background:var(--pink)}.cr{background:var(--cream)}.mt{background:var(--mint)}
.more{text-align:center;border:2px dashed var(--ink);padding:9px;font-weight:700;margin-top:auto}
.more .sym{font-size:11px}
.bigrow{border:2px solid var(--ink);background:var(--lift);box-shadow:4px 4px 0 var(--ink);padding:14px;margin-right:4px;display:flex;flex-direction:column;gap:3px;min-height:76px;justify-content:center}
.bigrow b{font-size:18px}.bigrow span{font-size:12.5px;color:var(--soft)}
'''
CSS = r'''
@font-face{font-family:'Pixelify Sans';font-weight:700;src:url('../../assets/fonts/PixelifySans_700Bold.ttf')}
@font-face{font-family:'Pixelify Sans';font-weight:500;src:url('../../assets/fonts/PixelifySans_500Medium.ttf')}
@font-face{font-family:'Courier Prime';font-weight:400;src:url('../../assets/fonts/CourierPrime_400Regular.ttf')}
@font-face{font-family:'Courier Prime';font-weight:700;src:url('../../assets/fonts/CourierPrime_700Bold.ttf')}
@font-face{font-family:'Caveat';font-weight:500;src:url('../../assets/fonts/Caveat_500Medium.ttf')}
:root{--paper:#F9F8F4;--lift:#FFFEFB;--ink:#1C1B1A;--soft:#55524C;--pink:#ECC7D1;--cream:#F9F2D3;--mint:#D4E7D9;--blue:#5465F6;--blueink:#3F4FE0;--bluefill:#C9D1FA}
*{box-sizing:border-box;margin:0;font-variant-ligatures:none}
body{background:#EDEBE4;color:var(--ink);font-family:'Courier Prime',monospace;font-size:15px;line-height:1.35;padding:36px}
h1{font-family:'Pixelify Sans',sans-serif;font-size:34px}
.sub{color:var(--soft);margin:6px 0 28px;max-width:900px}
.board{display:grid;grid-template-columns:repeat(3,390px);gap:44px 48px}
.cap{display:flex;flex-direction:column;gap:2px;margin-bottom:10px;height:44px}
.cap b{font-family:'Pixelify Sans',sans-serif;font-size:19px}
.tag{font-size:12px;color:var(--soft);text-transform:uppercase;letter-spacing:.04em}
.phone{width:390px;height:844px;background:var(--paper);border:2px solid var(--ink);border-radius:38px;box-shadow:7px 7px 0 var(--ink);padding:52px 18px 18px;overflow:hidden;position:relative;display:flex;flex-direction:column;gap:10px}
.sym{font-family:'JetBrains Mono','Courier Prime',monospace;font-weight:700}
.hdr{display:flex;align-items:center;gap:8px}
.sp{flex:1}
.pill{font-family:'Pixelify Sans',sans-serif;font-weight:700;font-size:16px;background:var(--pink);border:2px solid var(--ink);border-radius:999px;padding:5px 12px}
.pill .sym{font-size:11px}
.logo{font-family:'Pixelify Sans',sans-serif;font-weight:700;font-size:24px}
.chip{font-size:12px;border:1.5px solid var(--ink);border-radius:999px;padding:4px 9px;background:var(--lift);white-space:nowrap}
.chip.on{background:var(--mint)}
.q{width:32px;height:32px;border:2px solid var(--ink);border-radius:50%;display:grid;place-items:center;font-weight:700;background:var(--lift)}
h2{font-family:'Pixelify Sans',sans-serif;font-size:24px;line-height:1.1;margin-top:2px}
.card{background:var(--lift);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);padding:10px 12px;margin-right:4px}
.cream{background:var(--cream)}.mint{background:var(--mint)}
.lbl{font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:var(--soft);margin-bottom:4px}
.lbl.so{margin-top:8px;border-top:2px solid var(--ink);padding-top:6px}
.row{display:flex;gap:10px;align-items:center;margin-top:4px}
.row b{width:18px;font-size:17px}
.in{flex:1;background:var(--lift);border:1.5px solid var(--ink);padding:3px 8px}
.arg{display:flex;gap:12px;align-items:baseline;padding:3px 0}
.arg .sym{min-width:74px;font-size:17px}
.arg em{font-style:normal;color:var(--soft);font-size:14px}
.verdict{font-family:'Pixelify Sans',sans-serif;font-weight:700;font-size:22px}
.rule{margin:2px 0 4px}
.card p{font-size:13.5px}
.case{margin:5px 0;padding:5px 8px;background:var(--lift);border:1.5px dashed var(--ink)}
.tt{border-collapse:collapse;width:calc(100% - 4px);font-size:13px}
.tt th,.tt td{border:1.5px solid var(--ink);padding:3px 4px;text-align:center}
.tt th{background:var(--lift);font-weight:700}
.tt tr.hit td{background:var(--bluefill);font-weight:700}
.hint{font-family:'Caveat',cursive;font-size:19px;color:var(--blueink);text-align:center;line-height:1}
.hint.left{text-align:left}
.strip{display:flex;gap:6px;margin-top:auto}
.key{flex:1;height:42px;display:grid;place-items:center;border:2px solid var(--ink);background:var(--lift);box-shadow:2px 2px 0 var(--ink);font-weight:700;font-size:16px}
.disp{background:var(--lift);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);padding:12px;margin-right:4px;text-align:right}
.expr{color:var(--soft);font-size:18px}
.ans{font-weight:700;font-size:40px;line-height:1.15}
.band{padding:0 3px}.b1{background:var(--mint)}.b0{background:var(--cream)}
.band.b1{border-bottom:3px solid var(--ink)}.band.b0{border-bottom:3px dotted var(--ink)}
.bands{display:flex;justify-content:flex-end;gap:6px;font-size:11px;margin-top:3px}
.bands span{padding:1px 6px;border:1px solid var(--ink)}
.about{font-weight:700;font-size:22px}
.nl{position:relative;height:3px;background:var(--ink);margin:12px 6px 6px}
.nl:before,.nl:after{content:'';position:absolute;top:-5px;width:2px;height:13px;background:var(--ink)}
.nl:before{left:0}.nl:after{right:0}
.nl i{position:absolute;top:-7px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:var(--blue);border:2px solid var(--ink)}
.nlt{display:flex;justify-content:space-between;font-size:12px;color:var(--soft)}
.step{display:flex;gap:8px;align-items:baseline;font-weight:700;font-size:16px;margin-top:2px}
.step b{width:20px;height:20px;border:1.5px solid var(--ink);border-radius:50%;display:inline-grid;place-items:center;font-size:12px;background:var(--lift);flex:none}
.why{color:var(--ink);margin:2px 0 6px 28px;font-size:13px !important}
.btn{display:inline-block;margin-top:6px;background:var(--blue);color:var(--paper);border:2px solid var(--ink);padding:5px 14px;font-weight:700;box-shadow:2px 2px 0 var(--ink)}
.btn.ghost{background:var(--lift);color:var(--ink)}
.pad{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:auto}
.k{height:50px;border:2px solid var(--ink);background:var(--lift);box-shadow:2px 2px 0 var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:700;font-size:20px;line-height:1}
.k small{font-size:10px;font-weight:400;color:var(--soft);height:10px}
.k.op{background:var(--pink)}.k.eq{background:var(--blue);color:var(--paper)}.k.eq small{color:var(--paper)}
.dim{opacity:.35}
.sheet{position:absolute;left:0;right:0;bottom:0;top:150px;background:var(--paper);border-top:2px solid var(--ink);border-radius:22px 22px 0 0;padding:16px 18px;display:flex;flex-direction:column;gap:5px}
.bigkey{width:64px;height:64px;border:2px solid var(--ink);background:var(--pink);box-shadow:4px 4px 0 var(--ink);display:grid;place-items:center;font-weight:700;font-size:36px;margin-bottom:6px}
.expr2{font-size:19px;margin-top:4px}
.pl{font-size:16px;margin-bottom:5px}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.search{border:2px solid var(--ink);background:var(--lift);padding:10px 12px;color:var(--soft);box-shadow:3px 3px 0 var(--ink);margin-right:3px}
.seg{display:flex;border:2px solid var(--ink);border-radius:999px;overflow:hidden;font-size:14px}
.seg span{flex:1;text-align:center;padding:6px}
.seg .on{background:var(--blue);color:var(--paper);font-weight:700}
.grp{margin-top:6px;margin-bottom:0}
.task{display:flex;justify-content:space-between;align-items:center;gap:8px;border:2px solid var(--ink);background:var(--lift);padding:9px 10px;box-shadow:3px 3px 0 var(--ink);margin-right:3px;font-weight:700;font-size:14.5px}
.task .m{font-weight:400;font-size:12px;color:var(--soft);white-space:nowrap}
.ans.frac{display:flex;justify-content:flex-end;align-items:center;gap:14px}
.fr{display:inline-flex;flex-direction:column;align-items:center;line-height:1.05}
.fr i{font-style:normal;padding:0 6px}.fr i:first-child{border-bottom:3px solid var(--ink)}
.words{font-size:17px;font-weight:400;color:var(--soft)}
.fbar{display:flex;border:2px solid var(--ink);height:26px;margin:4px 0}
.fbar i{flex:1;border-right:2px solid var(--ink)}.fbar i:last-child{border-right:0}
.fbar i.on{background:var(--blue)}
.alt{display:flex;justify-content:space-between;padding:1px 0}
.scale{display:flex;gap:8px;align-items:center;font-size:19px}
.in.n{flex:none;width:58px;text-align:center;font-weight:700}
.sm{font-size:14px}
'''

CSS = CSS.replace(".board{display:grid;grid-template-columns:repeat(3,390px);gap:44px 48px}\n", "") + CSS_ADD

body_rows = ''.join(
    '<div class="rowhead"><h2 class="rh">%s</h2><p>%s</p></div><div class="board">%s</div>' % (esc(t), esc(sub), ''.join(items))
    for t, sub, items in ROWS)
doc = ('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
       '<title>CalcCalc · first launch, homes, logic, calm view · design mockups</title>\n<style>' + CSS + '</style></head><body>\n'
       '<h1>CalcCalc · first launch, homes, logic, calm view</h1>\n'
       '<p class="sub">Rows A to D are design mockups, not built screens. Row E is real screenshots. '
       'Numbers and truth tables are computed by scripts/make-mockups.py.</p>\n' + body_rows + '\n</body></html>')
open('docs/mockups/assist-and-logic.html', 'w').write(doc)

import sys, re, base64, os
if '--inline' in sys.argv:
    # self-contained copy (fonts and pictures embedded) for tools that cannot fetch files
    out = sys.argv[sys.argv.index('--inline') + 1]
    base = 'docs/mockups/'
    def b64(path): return base64.b64encode(open(path, 'rb').read()).decode()
    def font(m): return "url('data:font/ttf;base64," + b64(os.path.normpath(base + m.group(1))) + "')"
    def img(m): return 'src="data:image/png;base64,' + b64(os.path.normpath(base + m.group(1))) + '"'
    inl = re.sub(r"url\('(\.\./\.\./assets/fonts/[^']+)'\)", font, doc)
    inl = re.sub(r'src="([^"]+\.png)"', img, inl)
    jbp = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf'
    if os.path.exists(jbp):
        inl = inl.replace('<style>', "<style>@font-face{font-family:'JetBrains Mono';font-weight:700;src:url('data:font/ttf;base64," + b64(jbp) + "')}\n", 1)
    open(out, 'w').write(inl)
print('ok', ANSWER, BALL, LINE_MAX, '%.1f' % LINE_AT, money(EACH), RN, RD, SCALE_N)
