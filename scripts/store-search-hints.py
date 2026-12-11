#!/usr/bin/env python3
"""What the App Store suggests while someone types a search. Used to choose subtitle and keyword words.

  python3 scripts/store-search-hints.py <storefront> <term> [<term> ...]
  python3 scripts/store-search-hints.py de rechner bruch trinkgeld

Prints, for each term, Apple's suggestions in the order Apple returns them. The order is Apple's ranking of
suggestions, not a search volume. A suggestion can be another app's name: never use those as keywords.
Storefronts are two-letter codes below (us gb ca au de fr es mx br pt it nl se dk no fi pl cz sk hu ro hr si tr il jp kr cn tw id my vn).
"""
import sys, time, plistlib, urllib.parse, urllib.request

SF = {
    'us': '143441-1,29', 'gb': '143444-2,29', 'ca': '143455-6,29', 'au': '143460-27,29', 'de': '143443-4,29',
    'fr': '143442-3,29', 'es': '143454-8,29', 'mx': '143468-28,29', 'br': '143503-15,29', 'pt': '143453-24,29',
    'it': '143450-7,29', 'nl': '143452-10,29', 'se': '143456-17,29', 'dk': '143458-11,29', 'no': '143457-12,29',
    'fi': '143447-18,29', 'pl': '143478-20,29', 'cz': '143489-22,29', 'sk': '143496-40,29', 'hu': '143482-23,29',
    'ro': '143487-39,29', 'hr': '143494-41,29', 'si': '143499-42,29', 'tr': '143480-24,29', 'il': '143491-36,29',
    'jp': '143462-9,29', 'kr': '143466-13,29', 'cn': '143465-19,29', 'tw': '143470-18,29', 'id': '143476-37,29',
    'my': '143473-38,29', 'vn': '143471-43,29',
}

def hints(term, storefront='us'):
    url = 'https://search.itunes.apple.com/WebObjects/MZSearchHints.woa/wa/hints?clientApplication=Software&term=' + urllib.parse.quote(term)
    req = urllib.request.Request(url, headers={'X-Apple-Store-Front': SF[storefront], 'User-Agent': 'AppStore/3.0 iOS/17.0 model/iPhone15,2'})
    err = None
    for _ in range(3):
        try:
            return [h['term'] for h in plistlib.loads(urllib.request.urlopen(req, timeout=20).read()).get('hints', [])]
        except Exception as e:  # network hiccup: try again
            err = e; time.sleep(1.5)
    return ['ERR ' + str(err)[:80]]

if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in SF:
        sys.exit(__doc__)
    for t in sys.argv[2:]:
        print(f'{t:24} -> ' + ' | '.join(hints(t, sys.argv[1])))
        time.sleep(0.25)
