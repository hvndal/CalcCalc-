#!/usr/bin/env python3
"""Merges translated strings into src/i18n/locales/<lang>.json.

  python3 scripts/merge-translations.py <dir> [--overwrite]

<dir> holds one flat file per language, <lang>.json: { "settings.appIcon": "…", "paywall.f4": "…" }.
Only keys that exist in en.json are taken, a key's {{placeholders}} must match English, and by default
a string that is already translated is left alone. Regional files (es-MX, fr-CA) take their parent's
file when they have none of their own. Keys starting with "art." are the store picture captions and
go to store/screenshots-art/captions.json instead. Run from the project root; then run
node scripts/check-locales.mjs.
"""
import json, os, re, sys

args = [a for a in sys.argv[1:] if not a.startswith('--')]
overwrite = '--overwrite' in sys.argv
if len(args) != 1:
    sys.exit(__doc__)
src_dir = args[0]
L = 'src/i18n/locales/'
PARENT = {'es-MX': 'es', 'fr-CA': 'fr'}

def flat(d, p=''):
    out = {}
    for k, v in d.items():
        if isinstance(v, dict): out.update(flat(v, p + k + '.'))
        else: out[p + k] = v
    return out

def put(d, key, val):
    parts = key.split('.')
    for p in parts[:-1]: d = d.setdefault(p, {})
    d[parts[-1]] = val

def ordered(src, ref):
    """Same key order as en.json; extra plural forms keep their place at the end of their group."""
    out = {}
    for k, v in ref.items():
        if k in src: out[k] = ordered(src[k], v) if isinstance(v, dict) and isinstance(src[k], dict) else src[k]
    for k, v in src.items():
        if k not in out: out[k] = v
    return out

en = json.load(open(L + 'en.json'))
en_flat = flat(en)
PLURAL = re.compile(r'_(zero|one|two|few|many|other)$')
known = set(en_flat) | {PLURAL.sub('', k) for k in en_flat}
holders = lambda s: sorted(set(re.findall(r'\{\{.*?\}\}', s)))
have = {f[:-5] for f in os.listdir(src_dir) if f.endswith('.json')}
art = {}
for code in sorted(f[:-5] for f in os.listdir(L) if f.endswith('.json') and f != 'en.json'):
    src = code if code in have else PARENT.get(code)
    if src not in have: continue
    tr = json.load(open(f'{src_dir}/{src}.json'))
    loc = json.load(open(L + code + '.json')); loc_flat = flat(loc); added = 0
    for k, v in tr.items():
        if k.startswith('art.'):
            _, scene, part = k.split('.'); art.setdefault(code, {}).setdefault(scene, {})[part] = v; continue
        base = PLURAL.sub('', k)
        if k not in known and base not in known: continue
        ref = en_flat.get(k) or ' '.join(v2 for k2, v2 in en_flat.items() if PLURAL.sub('', k2) == base)  # a plural form may use any placeholder of its group
        assert set(holders(v)) <= set(holders(ref)) and (PLURAL.search(k) or holders(v) == holders(ref)), (code, k, v)
        if k in loc_flat and not overwrite: continue
        put(loc, k, v); added += 1
    with open(L + code + '.json', 'w') as f:
        json.dump(ordered(loc, en), f, ensure_ascii=False, indent=2); f.write('\n')
    print(code, 'added', added, 'still missing', len([k for k in en_flat if not PLURAL.search(k) and k not in flat(loc)]))
if art:
    path = 'store/screenshots-art/captions.json'
    old = json.load(open(path)) if os.path.exists(path) else {}
    for code, scenes in art.items(): old.setdefault(code, {}).update(scenes)
    json.dump(old, open(path, 'w'), ensure_ascii=False, indent=1, sort_keys=True)
    print('captions for', ', '.join(sorted(art)))
