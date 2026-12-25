#!/usr/bin/env python3
"""Product-page pictures: a generated print-style scene of someone holding a phone, with a real app
screenshot placed on the phone's blank screen and a caption above. See store/screenshots-art/README.md."""
import sys, os, json
from PIL import Image, ImageDraw, ImageFont
import numpy as np

W, H = 1320, 2868
PAPER, INK = (249, 248, 244), (31, 30, 29)
SRC = 'store/screenshots-art/source/'
# scene, app screenshot, caption, hand-written line, part of Pro?
JOBS = [
    ('sofa', 'docs/screens/p6-art-calculator.png', 'exact fractions', 'decimals when you want them', False),
    ('kitchen', 'docs/screens/p6-art-cooking.png', 'scale any recipe', 'fractions stay fractions', False),
    ('cafe', 'docs/screens/p6-art-money.png', 'split the bill', 'to the last cent', False),
    ('workshop', 'docs/screens/p6-art-build.png', 'add up inches', 'to the nearest sixteenth', False),
    ('homework', 'docs/screens/p6-art-school.png', 'show every step', 'fractions for homework', False),
    ('study', 'docs/screens/p6-art-logic.png', 'check your logic', 'see why it follows', True),
]

def screen_mask(im):
    """The phone's blank screen: the largest near-white area shaped like a phone screen (about twice as tall as wide)."""
    a = np.asarray(im.convert('L'))
    white = Image.fromarray(((a > 225) * 255).astype('uint8')).copy()
    w, h = white.size
    best, tag = None, 1
    for y in range(h // 4, 3 * h // 4, 24):
        for x in range(w // 8, 7 * w // 8, 24):
            if white.getpixel((x, y)) != 255 or tag > 250: continue
            ImageDraw.floodfill(white, (x, y), tag)
            ys, xs = np.where(np.array(white) == tag)
            bw, bh = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
            solid = len(xs) / (bw * bh)
            if 1.7 < bh / bw < 2.5 and solid > 0.85 and (best is None or len(xs) > best[0]): best = (len(xs), tag)
            tag += 1
    if best is None: raise SystemExit('no phone screen found')
    return np.array(white) == best[1]

def place(name, shot):
    """The scene with the app screenshot on the phone, scaled so the phone screen is 660 wide. Returns it and the screen centre."""
    scene = Image.open(SRC + name + '.png').convert('RGB')
    mask = screen_mask(scene)
    ys, xs = np.where(mask); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    app = Image.open(shot).convert('RGB')
    # room for the phone's notch: the web render has no safe area of its own
    inset = round(app.width * 0.11)
    framed = Image.new('RGB', (app.width, app.height + inset), app.getpixel((2, 2)))
    framed.paste(app, (0, inset))
    app = framed
    sw, sh = x1 - x0, y1 - y0
    k = 4  # work at 4x so the pasted screen stays sharp
    big = scene.resize((scene.width * k, scene.height * k), Image.LANCZOS)
    scale = max(sw * k / app.width, sh * k / app.height)
    app = app.resize((round(app.width * scale), round(app.height * scale)), Image.LANCZOS).crop((0, 0, sw * k, sh * k))
    m = Image.fromarray((mask[y0:y1, x0:x1] * 255).astype('uint8')).resize((sw * k, sh * k), Image.LANCZOS)
    big.paste(app, (x0 * k, y0 * k), m)
    f = 660 / (sw * k)
    big = big.resize((round(big.width * f), round(big.height * f)), Image.LANCZOS)
    print(name, 'screen', (x0, y0, x1, y1))
    return big, (x0 + x1) / 2 * k * f, (y0 + y1) / 2 * k * f

# Other languages: captions from store/screenshots-art/captions.json, app screenshots from screens/<locale>/<scene>.png,
# pictures written as JPEG to store/screenshots-art/<App Store locale>/<scene>.jpg (PNG would be about 1.3 MB each).
LOCALES = {'de': 'de-DE', 'fr': 'fr-FR', 'es': 'es-ES', 'es-MX': 'es-MX', 'pt-BR': 'pt-BR', 'it': 'it', 'ja': 'ja', 'ko': 'ko', 'zh-Hans': 'zh-Hans'}
CJK = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'

def fit(d, text, path, size, room):
    """The font at the largest size, up to `size`, at which the text fits the room."""
    while True:
        f = ImageFont.truetype(path, size)
        if d.textlength(text, font=f) <= room or size <= 48: return f
        size -= 4

def compose(jobs, placed, out_of, fonts, pro_word='pro'):
    tpath, tsize, spath, ssize = fonts
    tag = ImageFont.truetype('assets/fonts/PixelifySans_400Regular.ttf', 56)
    # every card is the same size: as tall as the shortest scene allows, at the bottom, caption in the space above
    cw = W - 160
    ch = min([H - 750] + [big.height for big, _, _ in placed])
    card = (70, H - 110 - ch, 70 + cw, H - 110)
    for (name, _, head, line, pro), (big, pcx, pcy) in zip(jobs, placed):
        left = round(min(max(pcx - cw / 2, 0), big.width - cw))
        top = round(min(max(pcy - ch / 2, 0), big.height - ch))
        crop = big.crop((left, top, left + cw, top + ch))
        out = Image.new('RGB', (W, H), PAPER); d = ImageDraw.Draw(out)
        d.rectangle((card[0] + 20, card[1] + 20, card[2] + 20, card[3] + 20), fill=INK)
        out.paste(crop, card[:2]); d.rectangle(card, outline=INK, width=8)
        mid = card[1] / 2
        title = fit(d, head, tpath, tsize, W - 140 - (190 if pro else 0))
        sub = fit(d, line, spath, ssize, W - 140)
        d.text((70, mid - 150), head, font=title, fill=INK)
        d.text((76, mid + 10), line, font=sub, fill=(58, 77, 224))
        if pro:  # same "pro" tag the app shows on Home
            x = 70 + d.textlength(head, font=title) + 36; y = mid - 150 + 34
            w = d.textlength(pro_word, font=tag) + 56
            d.rectangle((x + 8, y + 8, x + w + 8, y + 92 + 8), fill=INK)
            d.rectangle((x, y, x + w, y + 92), fill=(236, 199, 209), outline=INK, width=6)
            d.text((x + 28, y + 10), pro_word, font=tag, fill=INK)
        path = out_of(name); os.makedirs(os.path.dirname(path), exist_ok=True)
        out.save(path, optimize=True, quality=88) if path.endswith('.jpg') else out.save(path, optimize=True)

def main():
    latin = ('assets/fonts/PixelifySans_400Regular.ttf', 118, 'assets/fonts/Caveat_500Medium.ttf', 84)
    only = sys.argv[1:]
    if not only or 'en' in only:
        compose(JOBS, [place(n, shot) for n, shot, *_ in JOBS], lambda n: f'store/screenshots-art/{n}.png', latin)
    if not os.path.exists('store/screenshots-art/captions.json'): return
    caps = json.load(open('store/screenshots-art/captions.json'))
    for loc, asc in LOCALES.items():
        if only and loc not in only: continue
        jobs = [(n, f'store/screenshots-art/screens/{loc}/{n}.png', caps[loc][n]['head'], caps[loc][n]['line'], pro) for n, _, _, _, pro in JOBS]
        fonts = (CJK, 104, CJK, 64) if loc in ('ja', 'ko', 'zh-Hans') else latin
        compose(jobs, [place(n, shot) for n, shot, *_ in jobs], lambda n, asc=asc: f'store/screenshots-art/{asc}/{n}.jpg', fonts)

if __name__ == '__main__':
    sys.exit(main())
