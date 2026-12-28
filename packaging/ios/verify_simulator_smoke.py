"""Classify the DEBUG-only startup witness, not physical iPhone graphics."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import zlib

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
    # New simulator receipts require an actually completed local native
    # navigation before even evaluating JavaScript. Never classify initial
    # about:blank as external; never admit it to a ready state either.
    navigation = witness.get('navigation') or {}
    admission = navigation.get('admission')
    if admission == 'wrong-origin' or page.get('originMismatch') or page.get('origin') not in {None, 'capacitor://localhost'}:
        return result('wrong-origin', 'Unexpected actual WebView origin after native navigation admission', navigation=navigation)
    if admission == 'navigation-failed' or (type(navigation.get('failures')) is int and navigation['failures'] > 0):
        return result('startup-failure', 'Native WebView navigation failed', navigation=navigation)
    if admission != 'evaluate':
        return result('pending', 'Waiting for completed native local navigation', navigation=navigation,
                      originState=page.get('originState'), nativePolls=witness.get('nativePolls'))
    if navigation.get('phase') != 'localFinished' or navigation.get('origin') != 'local' or not all(
            type(navigation.get(k)) is int and navigation[k] > 0 for k in ('localPolicies', 'starts', 'localFinishes')) or not all(
            navigation.get(k) is True for k in ('controllerDidLoad', 'bridgeReady', 'webViewPresent', 'observerInstalled')):
        return result('wrong-origin', 'Inconsistent completed local navigation receipt', navigation=navigation)
    if page.get('originState') == 'initial-blank':
        return result('wrong-origin', 'Blank JavaScript document after completed native local navigation', navigation=navigation)
    if page.get('originState') != 'local-document' or page.get('origin') != 'capacitor://localhost':
        return result('pending', 'Waiting for local JavaScript document witness', navigation=navigation,
                      originState=page.get('originState'), evaluationError=page.get('evaluationError'))
    if failures:
        return result('resource-failure', 'Exact local game resource failed load/decode', failedAssets=failures)
    if page.get('label') == 'Reload':
        gpu = page.get('gpuAfterFailure')
        return result('gpu-unavailable' if gpu == 'unavailable' else 'startup-failure',
                      'Game reported startup failure', gpuAfterFailure=gpu, notice=page.get('notice'), errors=page.get('errors'),
                      startupEvidence=page.get('startupEvidence'))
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


def screenshot_evidence(path):
    # Preserve the original simctl PNG. Check complete chunk CRCs and record
    # its immutable digest; the orientation receipt never rewrites pixels.
    size_on_disk = path.stat().st_size
    if not 33 <= size_on_disk <= 64 * 1024 * 1024:
        raise ValueError('Missing valid bounded simulator PNG')
    raw = path.read_bytes()
    if len(raw) != size_on_disk or raw[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('Missing valid bounded simulator PNG')
    offset, dimensions, data_seen, finished = 8, None, False, False
    while offset + 12 <= len(raw):
        size = struct.unpack_from('>I', raw, offset)[0]
        end = offset + size + 12
        if end > len(raw):
            raise ValueError('Truncated simulator PNG chunk')
        kind = raw[offset+4:offset+8]
        if (zlib.crc32(raw[offset+4:end-4]) & 0xffffffff) != struct.unpack_from('>I', raw, end-4)[0]:
            raise ValueError('Simulator PNG CRC mismatch')
        if offset == 8:
            if kind != b'IHDR' or size != 13:
                raise ValueError('Missing simulator PNG IHDR')
            dimensions = struct.unpack_from('>II', raw, offset+8)
            if not all(0 < value <= 16384 for value in dimensions):
                raise ValueError('Invalid simulator PNG dimensions')
        elif kind == b'IHDR':
            raise ValueError('Duplicate simulator PNG IHDR')
        if kind == b'IDAT' and size > 0:
            data_seen = True
        if kind == b'IEND':
            if size or end != len(raw):
                raise ValueError('Invalid simulator PNG terminal chunk')
            finished = True
            break
        offset = end
    if not finished or not data_seen or dimensions is None:
        raise ValueError('Incomplete simulator PNG')
    return {'pixels': list(dimensions), 'sha256': hashlib.sha256(raw).hexdigest(), 'bytes': len(raw)}


def expected_framebuffer(witness):
    native = witness.get('native', {})
    viewport = witness.get('page', {}).get('viewport', {})
    nw, nh, vw, vh, scale, dpr = (native.get('width'), native.get('height'), viewport.get('width'),
                                    viewport.get('height'), viewport.get('scale'), viewport.get('dpr'))
    if (native.get('landscape') is not True or not all(number(v) and v > 0 for v in (nw, nh, vw, vh, scale, dpr)) or
            nw != vw or nh != vh or nw <= nh or scale != 1 or dpr > 4):
        return None
    pw, ph = nw * dpr, nh * dpr
    if not all(number(v) and 0 < v <= 16384 and v == int(v) for v in (pw, ph)):
        return None
    return {'signature': (nw, nh, vw, vh, scale, dpr), 'pixels': [int(pw), int(ph)]}


def verify_capture(summary, after, capture, build, before=None, landscape_right_framebuffer=False):
    # App readiness, asset/decode/draw, status and safe-area gates remain in
    # classify(). Only the encoding of an already ready screenshot is normalized.
    result = dict(summary, screenshotPixels=capture['pixels'], screenshotSHA256=capture['sha256'], screenshotBytes=capture['bytes'])
    if summary['state'] != 'ready':
        return result
    def reject(state, detail):
        return dict(result, state=state, detail=detail)
    expected = expected_framebuffer(after)
    if expected is None:
        return reject('wrong-screenshot-dimensions', 'Cannot prove exact native/CSS landscape viewport × DPR')
    result['expectedLandscapePixels'] = expected['pixels']
    if landscape_right_framebuffer and before is None:
        return reject('unmatched-screenshot-witness', 'Known LandscapeRight capture requires ready witnesses both before and after screenshot')
    if before is not None:
        first = expected_framebuffer(before)
        timestamps = [before.get('seconds'), after.get('seconds')]
        samples = [before.get('samples'), after.get('samples')]
        if (classify(before, build)['state'] != 'ready' or first is None or first['signature'] != expected['signature'] or
                not all(number(v) and v >= 0 for v in timestamps) or timestamps[0] > timestamps[1] or
                not all(type(v) is int and v > 0 for v in samples) or samples[0] > samples[1]):
            return reject('unmatched-screenshot-witness', 'Pre/post screenshot readiness, orientation, viewport, DPR or sample order differs')
    if capture['pixels'] == expected['pixels']:
        return dict(result, screenshotEncoding='landscape-pixel-buffer', normalizedScreenshotPixels=expected['pixels'],
                    screenshotCounterClockwiseRotationDegrees=0)
    if capture['pixels'] != expected['pixels'][::-1]:
        return reject('wrong-screenshot-dimensions', 'Raw PNG does not match exact landscape or transposed physical framebuffer dimensions')
    # simctl on this DEBUG LandscapeRight-only fixture may emit the physical
    # portrait framebuffer with the rendered landscape app rotated clockwise.
    # This representation must be explicitly permitted by the known fixture,
    # and ready landscape witnesses on BOTH sides of capture must agree.
    # Swapping dimensions without these independent gates is never enough.
    if not landscape_right_framebuffer or before is None:
        return reject('wrong-screenshot-orientation', 'Transposed physical framebuffer requires explicit LandscapeRight fixture and ready pre/post witnesses')
    return dict(result, detail=summary['detail']+'; portrait physical framebuffer for explicit LandscapeRight capture',
                screenshotEncoding='portrait-physical-framebuffer-landscape-right',
                normalizedScreenshotPixels=expected['pixels'], screenshotCounterClockwiseRotationDegrees=90)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('witness', type=Path)
    parser.add_argument('build')
    parser.add_argument('--state-only', action='store_true')
    parser.add_argument('--screenshot', type=Path)
    parser.add_argument('--before-witness', type=Path, help='Ready witness immediately before screenshot')
    parser.add_argument('--landscape-right-framebuffer', action='store_true', help='Known DEBUG LandscapeRight-only simctl physical framebuffer capture')
    args = parser.parse_args()
    doc = json.loads(args.witness.read_text()) if args.witness.exists() and args.witness.stat().st_size else None
    summary = classify(doc, args.build)
    if args.state_only:
        print(summary['state'])
        return
    if args.screenshot:
        before = json.loads(args.before_witness.read_text()) if args.before_witness and args.before_witness.exists() and args.before_witness.stat().st_size else None
        summary = verify_capture(summary, doc, screenshot_evidence(args.screenshot), args.build, before, args.landscape_right_framebuffer)
    print(json.dumps(summary, indent=2, sort_keys=True))
    if summary['state'] != 'ready':
        raise SystemExit(1)


if __name__ == '__main__':
    main()
