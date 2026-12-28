"""Classify the DEBUG-only startup witness, not physical iPhone graphics."""
import argparse
import json
import math
from pathlib import Path
import struct

ASSETS = {'zxc.webp', 'ride-highway.webp', 'ride-city.webp', 'ride-touge.webp', 'road.wasm', 'islands.glb'}
ART = {'arcade': 'ride-highway.webp', 'city': 'ride-city.webp', 'downhill': 'ride-touge.webp'}
HEADER = {'partyInvite', 'menuVhs', 'sound', 'settings'}


def number(v):
    return type(v) in {int, float} and math.isfinite(v)


def classify(witness, build):
    if not witness:
        return {'state': 'pending', 'detail': 'No native WebView witness yet'}
    native, page = witness.get('native', {}), witness.get('page', {})
    report, viewport = page.get('report') or {}, page.get('viewport') or {}
    assets = page.get('assets') or {}
    failures = [name for name, row in assets.items() if row.get('state') == 'error']
    def result(state, detail, **extra):
        return {'state': state, 'detail': detail, 'samples': witness.get('samples'), 'seconds': witness.get('seconds'),
                'assets': {name: row.get('state') for name, row in assets.items()}, **extra}
    if page.get('originMismatch') or page.get('origin') not in {None, 'capacitor://localhost'}:
        return result('wrong-origin', 'Unexpected WebView start origin')
    if failures:
        return result('resource-failure', 'Exact local game resource failed load/decode', failedAssets=failures)
    if page.get('label') == 'Reload':
        gpu = page.get('gpuAfterFailure')
        return result('gpu-unavailable' if gpu == 'unavailable' else 'startup-failure',
                      'Game reported startup failure', gpuAfterFailure=gpu, notice=page.get('notice'), errors=page.get('errors'))
    if report.get('lost') is True:
        return result('graphics-lost', 'Game reports context loss')
    if report and report.get('build') != build:
        return result('wrong-build', 'Unexpected running game build', runningBuild=report.get('build'))
    if not report or not number(report.get('draws')) or report['draws'] <= 0 or report.get('phase') != 'menu' or page.get('hidden') is not False:
        return result('pending', 'World not yet ready; HTML or PID alone is not a render receipt',
                      events=page.get('label'), eventsDisabled=page.get('eventsDisabled'), report=report,
                      errors=page.get('errors'), evaluationError=page.get('evaluationError'))
    resolution = report.get('resolution')
    if report.get('lost') is not False or not isinstance(resolution, list) or len(resolution) != 2 or not all(number(x) and x > 0 for x in resolution):
        return result('pending', 'Waiting for complete game renderer report')
    if set(assets) != ASSETS or any(a.get('state') != 'ready' for a in assets.values()):
        return result('pending', 'Waiting for all six independently decoded local resources')
    for name in ('zxc.webp', *ART.values()):
        a = assets[name]
        if not (number(a.get('width')) and number(a.get('height')) and a['width'] > 0 and a['height'] > 0):
            return result('resource-failure', 'Image decode did not produce dimensions', failedAssets=[name])
    for name, magic in [('road.wasm', '0061736d'), ('islands.glb', '676c5446')]:
        a = assets[name]
        if a.get('head') != magic or not (number(a.get('bytes')) and a['bytes'] > 0 and a.get('status') == 200):
            return result('resource-failure', 'Invalid local binary resource witness', failedAssets=[name])
    cards = {r.get('id'): r for r in page.get('cards', [])}
    if page.get('eventsDisabled') is not False or set(cards) != set(ART) or any(row.get('disabled') is not False for row in cards.values()):
        return result('pending', 'Waiting for enabled game launch cards')
    if any(name not in str(cards[key].get('background')) for key, name in ART.items()):
        return result('resource-failure', 'CSS art reference does not match the decoded game resource')
    dimensions = [viewport.get('width'), viewport.get('height'), native.get('width'), native.get('height')]
    if not all(number(x) and x > 0 for x in dimensions):
        return result('pending', 'Missing native or CSS dimensions')
    vw, vh, nw, nh = dimensions
    if native.get('landscape') is not True or vw <= vh or nw <= nh:
        return result('waiting-landscape', 'Scene ready but not yet landscape')
    if native.get('statusHidden') is not True or native.get('prefersStatusHidden') is not True:
        return result('status-bar-visible', 'Scene ready but native status bar is not hidden')
    if not number(viewport.get('scale')) or not .99 <= viewport['scale'] <= 1.01:
        return result('pending', 'Unexpected fresh-start viewport zoom')
    # The current wrapper's root view is its full-window WKWebView. Convert
    # CSS rects back to native points before comparing notched safe edges.
    # Keep both UIKit inset sources for diagnosis, and never assume zero CSS
    # env() is proof of no hardware cutout.
    safe, window = native.get('safeInsets', {}), native.get('windowInsets', {})
    if not all(number(v.get(k)) and v[k] >= 0 for v in (safe, window) for k in ('left','right','top','bottom')):
        return result('pending', 'Missing native safe-area measurements')
    safe = {k: max(safe[k], window[k]) for k in ('left','right','top','bottom')}
    headers = {h.get('id'): h for h in page.get('headers', [])}
    if not HEADER <= headers.keys():
        return result('pending', 'Missing visible menu header control measurements')
    xs, ys, tol = nw / vw, nh / vh, 1.5
    unsafe = []
    for ident, rect in headers.items():
        sides = [rect.get(k) for k in ('left','top','right','bottom')]
        if not all(number(x) for x in sides):
            unsafe.append({'id': ident, 'reason': 'invalid rectangle'}); continue
        left, top, right, bottom = sides
        if (right <= left or bottom <= top or left * xs < safe['left'] - tol or
                right * xs > nw-safe['right']+tol or top * ys < safe['top']-tol or bottom*ys > nh-safe['bottom']+tol):
            unsafe.append({'id': ident, 'rect': sides})
    if unsafe:
        return result('unsafe-header', 'Scene ready but menu control crosses native safe boundary', violations=unsafe,
                      nativeInsets=safe, cssInsets=page.get('cssInsets'), standalone=page.get('standalone'))
    return result('ready', 'Local assets, actual menu draw, landscape, hidden status bar and header bounds verified',
                  build=report['build'], draws=report['draws'], resolution=report['resolution'],
                  nativeInsets=safe, cssInsets=page.get('cssInsets'), standalone=page.get('standalone'))


def screenshot_size(path):
    with path.open('rb') as f:
        header = f.read(24)
    if len(header) != 24 or header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
        raise ValueError('Missing valid simulator PNG')
    return struct.unpack('>II', header[16:24])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('witness', type=Path)
    parser.add_argument('build')
    parser.add_argument('--state-only', action='store_true')
    parser.add_argument('--screenshot', type=Path)
    args = parser.parse_args()
    doc = json.loads(args.witness.read_text()) if args.witness.exists() and args.witness.stat().st_size else None
    summary = classify(doc, args.build)
    if args.state_only:
        print(summary['state'])
        return
    if args.screenshot:
        w, h = screenshot_size(args.screenshot)
        summary['screenshotPixels'] = [w,h]
        if w <= h and summary['state'] == 'ready':
            summary.update(state='wrong-screenshot-orientation', detail='Screenshot does not confirm landscape')
    print(json.dumps(summary, indent=2, sort_keys=True))
    if summary['state'] != 'ready':
        raise SystemExit(1)


if __name__ == '__main__':
    main()
