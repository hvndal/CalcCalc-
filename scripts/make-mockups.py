#!/usr/bin/env python3
"""Generates docs/mockups/assist-and-logic.html: six DESIGN mockups (not built screens).
Every number and truth-table row is computed here, not typed by hand."""
from fractions import Fraction
from itertools import product
from math import gcd, floor, log10, ceil
import html

def esc(s): return html.escape(s, quote=False)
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
  <div class="cap"><b>{n}. {esc(title)}</b><span class="tag">{esc(tag)}</span></div>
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

shots = [phone(1, 'an argument that holds', 'design · next phase · paid, first example free', s1),
         phone(2, 'an argument that does not hold', 'design · next phase', s2),
         phone(3, 'why is this key here?', 'design · free', s3),
         phone(4, 'calculator with Assist on', 'design · free', s4),
         phone(5, 'find it by what you want to do', 'design · free', s5),
         phone(6, 'fractions and ratios', 'design · free', s6)]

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

doc = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CalcCalc · Numeracy Assist and Logic · design mockups</title>
<style>{CSS}</style></head><body>
<h1>CalcCalc · Numeracy Assist and Logic</h1>
<p class="sub">Design mockups, not built screens. Nothing here is in the app yet. Numbers and truth tables are computed by scripts/make-mockups.py.</p>
<div class="board">{''.join(shots)}</div>
</body></html>'''
open('docs/mockups/assist-and-logic.html', 'w').write(doc)
print('ok', ANSWER, BALL, LINE_MAX, f'{LINE_AT:.1f}', money(EACH), RN, RD, SCALE_N, AC_COUNTER)
