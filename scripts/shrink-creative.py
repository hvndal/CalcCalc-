# Keeps the creative assets small enough for git: the header stays PNG (Apple requires it) with a 256-colour
# palette, the search image becomes a JPEG. Run by make-creative-assets.mjs.
import glob, os
from PIL import Image

for f in glob.glob('store/creative/*/header-21x9.png'):
    im = Image.open(f)
    if im.mode != 'P':
        im.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(f, optimize=True)
for f in glob.glob('store/creative/*/search-3x2.png'):
    Image.open(f).convert('RGB').save(f[:-4] + '.jpg', quality=90, optimize=True)
    os.remove(f)
