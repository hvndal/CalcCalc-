#!/usr/bin/env python3
"""Sets calcCalc Pro's products and prices in App Store Connect from store/pricing/pricing.json (CI only).

With "apply": false it changes nothing: it reports what exists, what each discounted country would pay, and how
many screenshots each language has on the version being prepared. Needs PyJWT and cryptography.
"""
import json, os, sys, time, urllib.error, urllib.request
from decimal import Decimal

import jwt

CFG = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'store', 'pricing', 'pricing.json')))
KEY = json.load(open(sys.argv[1]))
APPLY = CFG['apply'] is True
API = 'https://api.appstoreconnect.apple.com'
BUNDLE = 'tech.mander.calccalc'
_token = [None, 0]


def token():
    now = int(time.time())
    if now > _token[1] - 60:
        _token[1] = now + 900
        _token[0] = jwt.encode({'iss': KEY['issuer_id'], 'iat': now, 'exp': _token[1], 'aud': 'appstoreconnect-v1'},
                               KEY['key'], algorithm='ES256', headers={'kid': KEY['key_id'], 'typ': 'JWT'})
    return _token[0]


class ApiError(Exception):
    pass


def call(method, path, body=None):
    url = path if path.startswith('http') else API + path
    for attempt in range(6):
        req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body else None,
                                     headers={'Authorization': 'Bearer ' + token(), 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                raw = r.read()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as e:
            text = e.read().decode('utf-8', 'ignore')
            if (e.code == 429 or (e.code >= 500 and method == 'GET')) and attempt < 5:
                time.sleep(5 * (attempt + 1))
                continue
            try:
                text = '; '.join(x.get('detail') or x.get('title') for x in json.loads(text)['errors'])
            except (ValueError, KeyError):
                pass
            raise ApiError(f'{method} {path.split("?")[0]}: {e.code} {text}')


def every(path):
    data, included = [], []
    while path:
        page = call('GET', path)
        data += page.get('data', [])
        included += page.get('included', [])
        path = page.get('links', {}).get('next')
    return data, included


def rel(kind, ident):
    return {'data': {'type': kind, 'id': ident}}


def territory_of(point):
    t = point.get('relationships', {}).get('territory', {}).get('data')
    return t['id'] if t else None


DISCOUNT = {code: Decimal(1) - Decimal(rate) for rate, codes in CFG['discounts'].items() for code in codes}
problems = []


def report_screenshots(app):
    versions, _ = every(f'/v1/apps/{app}/appStoreVersions?filter[platform]=IOS&limit=5')
    if not versions:
        return print('screenshots: no version found')
    v = versions[0]
    print(f"version {v['attributes']['versionString']} ({v['attributes']['appStoreState']})")
    locs, _ = every(f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations?limit=50")
    counts = {}
    for loc in locs:
        sets, _ = every(f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets?limit=20")
        n = 0
        for s in sets:
            shots, _ = every(f"/v1/appScreenshotSets/{s['id']}/appScreenshots?limit=50")
            n += len(shots)
        counts[loc['attributes']['locale']] = n
    print('screenshots per language:', ' '.join(f'{k}={counts[k]}' for k in sorted(counts)))


def price_points(kind, ident, territory):
    base = f'/v1/subscriptions/{ident}/pricePoints' if kind == 'subscription' else f'/v2/inAppPurchases/{ident}/pricePoints'
    data, _ = every(f'{base}?filter[territory]={territory}&limit=200')
    return data


def nearest(points, target):
    real = [p for p in points if Decimal(p['attributes']['customerPrice']) > 0]
    return min(real, key=lambda p: (abs(Decimal(p['attributes']['customerPrice']) - target), Decimal(p['attributes']['customerPrice'])))


def plan_prices(kind, ident, price, territories):
    """The price point for the base country, Apple's equivalent everywhere else, and the discounted ones."""
    usa = [p for p in price_points(kind, ident, 'USA') if Decimal(p['attributes']['customerPrice']) == Decimal(price)]
    if not usa:
        raise ApiError(f'no US price point at {price}')
    path = 'subscriptionPricePoints' if kind == 'subscription' else 'inAppPurchasePricePoints'
    eq, _ = every(f"/v1/{path}/{usa[0]['id']}/equalizations?include=territory&limit=200")
    points = {'USA': usa[0]}
    for p in eq:
        points[territory_of(p)] = p
    cheaper = {}
    for code, factor in sorted(DISCOUNT.items()):
        if code not in territories or code not in points:
            problems.append(f'{code} is not sold to by the App Store here; skipped')
            continue
        full = Decimal(points[code]['attributes']['customerPrice'])
        chosen = nearest(price_points(kind, ident, code), full * factor)
        cheaper[code] = chosen
        print(f"    {code}: {full} -> {chosen['attributes']['customerPrice']}  ({int((1 - factor) * 100)}% off)")
    points.update(cheaper)
    return usa[0], points, cheaper


def ensure_subscription(app, groups, pid, spec, territories):
    found = next((s for s in groups['subs'] if s['attributes']['productId'] == pid), None)
    if found:
        print(f"{pid}: exists ({found['attributes']['state']})")
        ident = found['id']
    else:
        print(f'{pid}: does not exist' + ('; creating' if APPLY else ''))
        if not APPLY:
            return
        if not groups['group']:
            g = call('POST', '/v1/subscriptionGroups', {'data': {'type': 'subscriptionGroups', 'attributes': {'referenceName': CFG['group']}, 'relationships': {'app': rel('apps', app)}}})
            groups['group'] = g['data']['id']
            call('POST', '/v1/subscriptionGroupLocalizations', {'data': {'type': 'subscriptionGroupLocalizations', 'attributes': {'locale': 'en-US', 'name': CFG['group']}, 'relationships': {'subscriptionGroup': rel('subscriptionGroups', groups['group'])}}})
        made = call('POST', '/v1/subscriptions', {'data': {'type': 'subscriptions', 'attributes': {'name': spec['name'], 'productId': pid, 'subscriptionPeriod': spec['period'], 'groupLevel': 1, 'familySharable': False}, 'relationships': {'group': rel('subscriptionGroups', groups['group'])}}})
        ident = made['data']['id']
    locs, _ = every(f'/v1/subscriptions/{ident}/subscriptionLocalizations?limit=50')
    if not locs and APPLY:
        call('POST', '/v1/subscriptionLocalizations', {'data': {'type': 'subscriptionLocalizations', 'attributes': {'locale': 'en-US', 'name': spec['name'], 'description': CFG['description']}, 'relationships': {'subscription': rel('subscriptions', ident)}}})
    try:
        call('GET', f'/v1/subscriptions/{ident}/subscriptionAvailability')
    except ApiError:
        if APPLY:
            call('POST', '/v1/subscriptionAvailabilities', {'data': {'type': 'subscriptionAvailabilities', 'attributes': {'availableInNewTerritories': True}, 'relationships': {'subscription': rel('subscriptions', ident), 'availableTerritories': {'data': [{'type': 'territories', 'id': t} for t in sorted(territories)]}}}})
    _, points, _ = plan_prices('subscription', ident, spec['price'], territories)
    if not APPLY:
        return
    current, _ = every(f'/v1/subscriptions/{ident}/prices?include=subscriptionPricePoint,territory&limit=200')
    have = {territory_of(p): p['relationships']['subscriptionPricePoint']['data']['id'] for p in current}
    done = failed = 0
    for code, point in sorted(points.items()):
        if have.get(code) == point['id']:
            continue
        try:
            call('POST', '/v1/subscriptionPrices', {'data': {'type': 'subscriptionPrices', 'attributes': {'preserveCurrentPrice': False}, 'relationships': {'subscription': rel('subscriptions', ident), 'subscriptionPricePoint': rel('subscriptionPricePoints', point['id'])}}})
            done += 1
        except ApiError as e:
            failed += 1
            problems.append(f'{pid} {code}: {e}')
    print(f'    set {done} country prices, {failed} failed, {len(points) - done - failed} already right')


def ensure_lifetime(app, iaps, pid, spec, territories):
    found = next((i for i in iaps if i['attributes']['productId'] == pid), None)
    if found:
        print(f"{pid}: exists ({found['attributes']['state']})")
        ident = found['id']
    else:
        print(f'{pid}: does not exist' + ('; creating' if APPLY else ''))
        if not APPLY:
            return
        ident = call('POST', '/v2/inAppPurchases', {'data': {'type': 'inAppPurchases', 'attributes': {'name': spec['name'], 'productId': pid, 'inAppPurchaseType': 'NON_CONSUMABLE'}, 'relationships': {'app': rel('apps', app)}}})['data']['id']
    locs, _ = every(f'/v2/inAppPurchases/{ident}/inAppPurchaseLocalizations?limit=50')
    if not locs and APPLY:
        call('POST', '/v1/inAppPurchaseLocalizations', {'data': {'type': 'inAppPurchaseLocalizations', 'attributes': {'locale': 'en-US', 'name': spec['name'], 'description': CFG['description']}, 'relationships': {'inAppPurchaseV2': rel('inAppPurchases', ident)}}})
    try:
        call('GET', f'/v2/inAppPurchases/{ident}/inAppPurchaseAvailability')
    except ApiError:
        if APPLY:
            call('POST', '/v1/inAppPurchaseAvailabilities', {'data': {'type': 'inAppPurchaseAvailabilities', 'attributes': {'availableInNewTerritories': True}, 'relationships': {'inAppPurchase': rel('inAppPurchases', ident), 'availableTerritories': {'data': [{'type': 'territories', 'id': t} for t in sorted(territories)]}}}})
    base, _, cheaper = plan_prices('lifetime', ident, spec['price'], territories)
    for code, target in sorted(spec.get('overrides', {}).items()):
        if code not in territories:
            print(f'    override {code}: territory not available, skipped')
            continue
        chosen = nearest(price_points('lifetime', ident, code), Decimal(target))
        cheaper[code] = chosen
        print(f"    override {code}: -> {chosen['attributes']['customerPrice']}")
    if not APPLY:
        return
    chosen = [base] + [cheaper[c] for c in sorted(cheaper)]
    included = [{'type': 'inAppPurchasePrices', 'id': '${p%d}' % n, 'attributes': {'startDate': None}, 'relationships': {'inAppPurchaseV2': rel('inAppPurchases', ident), 'inAppPurchasePricePoint': rel('inAppPurchasePricePoints', p['id'])}} for n, p in enumerate(chosen)]
    call('POST', '/v1/inAppPurchasePriceSchedules', {'data': {'type': 'inAppPurchasePriceSchedules', 'relationships': {'inAppPurchase': rel('inAppPurchases', ident), 'baseTerritory': rel('territories', 'USA'), 'manualPrices': {'data': [{'type': 'inAppPurchasePrices', 'id': i['id']} for i in included]}}}, 'included': included})
    print(f'    price schedule set: {len(chosen)} chosen countries, Apple fills in the rest')


def main():
    print('APPLYING' if APPLY else 'PLAN ONLY, nothing is changed')
    apps, _ = every(f'/v1/apps?filter[bundleId]={BUNDLE}')
    app = next(a['id'] for a in apps if a['attributes']['bundleId'] == BUNDLE)
    try:
        report_screenshots(app)
    except ApiError as e:
        print('screenshots:', e)
    territories = {t['id'] for t in every('/v1/territories?limit=200')[0]}
    found, _ = every(f'/v1/apps/{app}/subscriptionGroups?limit=20')
    groups = {'group': None, 'subs': []}
    for g in found:
        subs, _ = every(f"/v1/subscriptionGroups/{g['id']}/subscriptions?limit=50")
        groups['subs'] += subs
        if g['attributes']['referenceName'] == CFG['group'] or subs:
            groups['group'] = g['id']
    iaps, _ = every(f'/v1/apps/{app}/inAppPurchasesV2?limit=50')
    print('subscriptions there now:', [s['attributes']['productId'] for s in groups['subs']] or 'none')
    print('one-time purchases there now:', [i['attributes']['productId'] for i in iaps] or 'none')
    for pid, spec in CFG['products'].items():
        try:
            if spec['kind'] == 'subscription':
                ensure_subscription(app, groups, pid, spec, territories)
            else:
                ensure_lifetime(app, iaps, pid, spec, territories)
        except ApiError as e:
            problems.append(f'{pid}: {e}')
    for p in dict.fromkeys(problems):
        print('PROBLEM', p)
    sys.exit(1 if APPLY and problems else 0)


main()
