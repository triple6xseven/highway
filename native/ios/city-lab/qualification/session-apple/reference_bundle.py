#!/usr/bin/env python3
"""Read-only qualification receipt for exact original City Linux x64 JS.

This is the actual original raw-command closed-loop oracle, not Apple Node
or a generated Swift baseline. Freeze every byte and preserve the original
x13 checker/code/fixture. No app, release or production activation.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
BASE = '3f55bc69fe92e200b8221ba6c9e4c7b38e1595f6'
BASE_TREE = 'faa4c2a25f80010de4918e32cb4f54eb48ec34df'
PIN = '9c9b6057e748332cb172de3b7a96a4158debb9c6'
PIN_TREE = 'b6ee798ba74c022ec92094864d083bbe56fb7cd1'
BRANCH = 'refs/heads/agent-x/ios-native-city-session-apple-20261228'
RUNTIME = 'linux/x64 Node v24.24.0 V8 13.6.233.17-node.66'
SCOPE = 'native/ios/city-lab/qualification/session-apple/'
WORKFLOW = '.github/workflows/highway-native-city-session-apple.yml'
WORLD = 'native/ios/city-lab/world'
GENERATOR = WORLD + '/vehicle-session/tests/generate-session-oracle.mjs'
SWIFT_GATE = WORLD + '/vehicle-session/tests/CityVehicleSessionChecks.swift'
OLD_GATE = WORLD + '/vehicle-session/tests/verify-city-vehicle-session.sh'
FIXTURE = WORLD + '/fixtures/HeliosOrbitalTiles.json'
SOURCE_FILES = {
    GENERATOR: '17b165a79f10a2e23e011bf6b20dd3d28e0e5ceb758e3fb08c74dc426204b489',
    SWIFT_GATE: '7968d63c4ccf6ec1150b46d3e06377fc529eae81257a478bbda79788a6e57a63',
    OLD_GATE: '8fc7c7047beb95409d216cf5cbf1df4f387925f11d96a5083f142ac287eb03d4',
    FIXTURE: '4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0',
}
SOURCE_TREES = {
    'src': 'bdbde5d7dbbece7035d350a02891de8e59e17daf',
    WORLD: '8d275fff936bf04c5b5a9af24267c6edd83d18d6',
    'native/ios/core/physics': '26a62ebd47d92f6cdb5defea824ec21b9e17bf93',
}
# Independently repeated actual untouched original JS generation on RUNTIME.
# Neither an Apple-host result nor an arbitrary source SHA may replace this.
ORACLE = 'oracle.json'
REFERENCE = {'bytes': 7121287, 'sha256': '2016a28f0d7ce4fb9f05468c49c24967ef85c0225889dfe4e0de080c790eea7d'}
RECEIPT = 'reference.json'
TRACES = {
    'orbital-cross-park': 480, 'orbital-nitro-upshifts': 420, 'orbital-turn-nitro': 260,
    'east-seam': 400, 'actual-reverse': 300, 'actual-reverse-nitro': 113,
    'curb-falling-edge': 220, 'real-graded-curb': 220, 'actual-street-contact': 23,
    'actual-wall-boundary': 0, 'actual-ridge-boundary': 0, 'actual-crest-boundary': 0,
    'actual-line-lock': 1,
}
BOUNDARIES = {'actual-street-contact': ('street', 24), 'actual-wall-boundary': ('wall', 1),
              'actual-ridge-boundary': ('ridge', 1), 'actual-crest-boundary': ('flight', 1),
              'actual-line-lock': ('lineLock', 2)}


def require(description, condition):
    if not condition:
        raise ValueError(description)


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args], text=True).strip()


def hash_file(path, length=None):
    info = path.lstat()
    require('not a regular bounded reference file: ' + path.name,
            stat.S_ISREG(info.st_mode) and info.st_size > 0 and (length is None or info.st_size == length))
    h = hashlib.sha256()
    with path.open('rb') as f:
        while block := f.read(65536):
            h.update(block)
    return h.hexdigest()


def expected_receipt():
    require('wrong immutable x13 base', git('rev-parse', BASE + '^{tree}') == BASE_TREE)
    require('candidate lacks exact immutable x13 base', subprocess.run(['git', '-C', str(ROOT), 'merge-base', '--is-ancestor', BASE, 'HEAD']).returncode == 0)
    require('wrong original City pin/tree', git('rev-parse', PIN + ':src') == PIN_TREE)
    for path, expected in SOURCE_TREES.items():
        require('changed production/source tree: ' + path, git('rev-parse', 'HEAD:' + path) == expected)
    for path, expected in SOURCE_FILES.items():
        require('changed original fixture or gate: ' + path, hash_file(ROOT/path) == expected)
    changes = git('diff', '--name-status', BASE, 'HEAD').splitlines()
    require('not an isolated qualification addition', bool(changes) and all(
        line.startswith('A\t') and (line[2:] == WORKFLOW or line[2:].startswith(SCOPE)) for line in changes))
    require('dirty tracked candidate', subprocess.run(['git', '-C', str(ROOT), 'diff', '--quiet', 'HEAD', '--']).returncode == 0)
    sha, tree = git('rev-parse', 'HEAD'), git('rev-parse', 'HEAD^{tree}')
    run, attempt = os.environ.get('GITHUB_RUN_ID'), os.environ.get('GITHUB_RUN_ATTEMPT')
    if run is None and attempt is None:
        require('incomplete CI identity', not any(os.environ.get(k) for k in ('GITHUB_SHA', 'GITHUB_REF', 'GITHUB_REPOSITORY')))
    else:
        require('invalid CI run or attempt', re.fullmatch(r'[1-9][0-9]*', run or '') is not None and re.fullmatch(r'[1-9][0-9]*', attempt or '') is not None)
        require('not the exact candidate CI branch/repository/SHA', os.environ.get('GITHUB_SHA') == sha and os.environ.get('GITHUB_REF') == BRANCH and os.environ.get('GITHUB_REPOSITORY') == 'triple6xseven/highway')
    return {'schema': 1, 'candidate_sha': sha, 'candidate_tree': tree, 'x13_base_sha': BASE,
            'x13_base_tree': BASE_TREE, 'original_city_source': PIN, 'original_city_tree': PIN_TREE,
            'canonical_runtime': RUNTIME, 'run_id': run, 'run_attempt': attempt,
            'source_trees': SOURCE_TREES, 'source_files': SOURCE_FILES, 'oracle': REFERENCE,
            'raw_command_ticks': 2437, 'source_boundaries': 5, 'contact_probes': 10497}


def encoded(data):
    return (json.dumps(data, sort_keys=True, indent=2) + '\n').encode()


def verify_oracle(path):
    require('wrong exact oracle digest', hash_file(path, REFERENCE['bytes']) == REFERENCE['sha256'])
    obj = json.loads(path.read_bytes())
    require('wrong oracle source identity', obj['sourceRevision'] == PIN and obj['sourceTree'] == PIN_TREE)
    require('wrong exact raw-command tapes', [(t['name'], len(t['rows'])) for t in obj['traces']] == list(TRACES.items()))
    require('wrong intact source refusal boundaries', {t['name']: (t['blocked']['reason'], t['blocked']['tick'])
            for t in obj['traces'] if t['blocked']} == BOUNDARIES)
    require('wrong exact contact probe count', len(obj['probes']) == 10497 and len(obj['contactKinds']) == 15)


def verify(bundle):
    receipt = expected_receipt()
    require('reference bundle is not a real directory', stat.S_ISDIR(bundle.lstat().st_mode))
    require('unexpected artifact membership', {p.name for p in bundle.iterdir()} == {ORACLE, RECEIPT})
    path = bundle/RECEIPT
    info = path.lstat()
    require('invalid receipt file', stat.S_ISREG(info.st_mode) and 0 < info.st_size <= 4096)
    require('wrong exact receipt, candidate, original source or current run attempt', path.read_bytes() == encoded(receipt))
    verify_oracle(bundle/ORACLE)
    print('NATIVE_CITY_SESSION_CANONICAL_VERIFIED', receipt['candidate_sha'], RUNTIME,
          'actual original raw commands=2437 boundaries=5 contactProbes=10497 SHA256='+REFERENCE['sha256'])
    return receipt


def generate(bundle):
    runtime = subprocess.check_output(['node', '-p', '`${process.platform}/${process.arch} Node ${process.version} V8 ${process.versions.v8}`'], text=True).strip()
    require('canonical City reference requires exact original Node Linux x64 profile', runtime == RUNTIME)
    receipt = expected_receipt()
    bundle.mkdir(parents=False, exist_ok=False)
    try:
        subprocess.run(['node', str(ROOT/GENERATOR), str(bundle/ORACLE)], check=True)
        verify_oracle(bundle/ORACLE)
        (bundle/RECEIPT).write_bytes(encoded(receipt))
        verify(bundle)
    except BaseException:
        shutil.rmtree(bundle)
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('generate', 'verify'))
    parser.add_argument('bundle', type=Path)
    args = parser.parse_args()
    (generate if args.action == 'generate' else verify)(args.bundle.absolute())
