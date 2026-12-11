#!/usr/bin/env python3
"""Product-page pictures: a generated print-style scene of someone holding a phone, with a real app
screenshot placed on the phone's blank screen and a caption above. See store/screenshots-art/README.md."""
import sys
from PIL import Image, ImageDraw, ImageFont
import numpy as np

W, H = 1320, 2868
PAPER, INK = (249, 248, 244), (31, 30, 29)
SRC = 'store/screenshots-art/source/'
JOBS = [
    ('kitchen', 'docs/screens/p3-cooking-calm.png', 'scale any recipe', 'fractions stay fractions'),
    ('cafe', 'docs/screens/p3-money-everyday.png', 'split the bill', 'to the last cent'),
    ('study', 'docs/screens/p2-logic-follows.png', 'check your logic', 'see why it follows'),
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

def main():
    title = ImageFont.truetype('assets/fonts/PixelifySans_700Bold.ttf', 118)
    sub = ImageFont.truetype('assets/fonts/Caveat_500Medium.ttf', 84)
    for name, shot, head, line in JOBS:
        scene = Image.open(SRC + name + '.png').convert('RGB')
        mask = screen_mask(scene)
        ys, xs = np.where(mask); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        # the app screen, cut to the shape of the phone's screen
        app = Image.open(shot).convert('RGB')
        sw, sh = x1 - x0, y1 - y0
        k = 4  # work at 4x so the pasted screen stays sharp
        big = scene.resize((scene.width * k, scene.height * k), Image.LANCZOS)
        scale = max(sw * k / app.width, sh * k / app.height)
        app = app.resize((round(app.width * scale), round(app.height * scale)), Image.LANCZOS).crop((0, 0, sw * k, sh * k))
        m = Image.fromarray((mask[y0:y1, x0:x1] * 255).astype('uint8')).resize((sw * k, sh * k), Image.LANCZOS)
        big.paste(app, (x0 * k, y0 * k), m)
        # frame: phone screen 560 wide in the final picture, centred, inside an ink-bordered card with a hard shadow
        f = 560 / (sw * k)
        big = big.resize((round(big.width * f), round(big.height * f)), Image.LANCZOS)
        pcx, pcy = (x0 + x1) / 2 * k * f, (y0 + y1) / 2 * k * f
        # the card is as tall as the scene allows, sits at the bottom, and the caption takes the space above it
        cw = W - 160
        ch = min(H - 750, big.height)
        card = (70, H - 110 - ch, 70 + cw, H - 110)
        left = round(min(max(pcx - cw / 2, 0), big.width - cw))
        top = round(min(max(pcy - ch / 2, 0), big.height - ch))
        crop = big.crop((left, top, left + cw, top + ch))
        out = Image.new('RGB', (W, H), PAPER); d = ImageDraw.Draw(out)
        d.rectangle((card[0] + 20, card[1] + 20, card[2] + 20, card[3] + 20), fill=INK)
        out.paste(crop, card[:2]); d.rectangle(card, outline=INK, width=8)
        mid = card[1] / 2
        d.text((70, mid - 150), head, font=title, fill=INK)
        d.text((76, mid + 10), line, font=sub, fill=(58, 77, 224))
        out.save(f'store/screenshots-art/{name}.png', optimize=True)
        print(name, 'screen', (x0, y0, x1, y1))

if __name__ == '__main__':
    sys.exit(main())
