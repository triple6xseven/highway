#!/usr/bin/env python3
"""Frozen *actual original JS* Linux x64 reference for cross-host Swift tests.

This test-only receipt names the previously measured exact Node24 Linux
binary64 profile. It does not claim that Darwin Node or Safari use the same
math. No candidate Swift data, approximation, or skipped trace is an oracle.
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
ROOT = HERE.parents[5]
PIN = '2bb35b1ea71b80acae63d5effbf8e616adc08274'
TREE = 'bdbde5d7dbbece7035d350a02891de8e59e17daf'
RUNTIME = 'linux/x64 Node v24.24.0 V8 13.6.233.17-node.66'
# Captured by independent repeated execution of the actual original JS
# generators on the named runtime. Never rewrite these automatically.
FILES = {
    'trig-words.txt': {'bytes': 4087313, 'sha256': '97f2e19ed1679cad7998128bfa49b765d0b6f8b56c4dc27b5967e021dc140698'},
    'tilted-oracle.json': {'bytes': 43359959, 'sha256': 'c4c19f5a20533863986142dafab9fbf9e388e328b36e3dfaad91f7d789893e1e'},
}
RECEIPT = 'reference.json'


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args], text=True).strip()


def expected_receipt():
    require(git('rev-parse', PIN + ':src') == TREE, 'wrong original JS source tree')
    require(git('rev-parse', 'HEAD:src') == TREE, 'candidate changes original JS source tree')
    require(subprocess.run(['git', '-C', str(ROOT), 'diff', '--quiet', 'HEAD', '--']).returncode == 0,
            'dirty candidate source cannot qualify')
    run_id, attempt = os.environ.get('GITHUB_RUN_ID'), os.environ.get('GITHUB_RUN_ATTEMPT')
    require((run_id is None and attempt is None) or
            (re.fullmatch(r'[1-9][0-9]*', run_id or '') and re.fullmatch(r'[1-9][0-9]*', attempt or '')),
            'invalid CI run or attempt identity')
    return {'schema': 1, 'candidate_sha': git('rev-parse', 'HEAD'), 'physics_source': PIN,
            'physics_tree': TREE, 'runtime': RUNTIME, 'run_id': run_id, 'run_attempt': attempt, 'files': FILES}


def digest(path, expected):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_size == expected['bytes'], 'wrong reference file type/length: ' + path.name)
    h = hashlib.sha256()
    with path.open('rb') as f:
        while block := f.read(65536):
            h.update(block)
    require(h.hexdigest() == expected['sha256'], 'wrong canonical reference digest: ' + path.name)


def verify_members(bundle, names, expected):
    require(stat.S_ISDIR(bundle.lstat().st_mode), 'reference bundle is not a directory')
    require({p.name for p in bundle.iterdir()} == set(names) | {RECEIPT}, 'unexpected canonical bundle membership')
    receipt_path = bundle / RECEIPT
    info = receipt_path.lstat()
    require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= 4096, 'invalid canonical reference receipt')
    # The canonical serialized receipt rejects duplicate fields and any
    # untrusted addition: no alternate producer source/runtime/run accepted.
    require(receipt_path.read_bytes() == encoded(expected), 'wrong canonical reference receipt or candidate identity')
    for name in names:
        digest(bundle / name, FILES[name])


def verify(bundle):
    expected = expected_receipt()
    verify_members(bundle, FILES, expected)
    print('NATIVE_CANONICAL_LINUX_REFERENCE_VERIFIED', expected['candidate_sha'], RUNTIME,
          'directWords=73218 trajectoryTicks=10200; actual original JS Linux reference only')
    return expected


def assemble(primitives, trajectory, bundle):
    """Consume the two exact current-run official action downloads separately."""
    receipt = expected_receipt()
    verify_members(primitives, ('trig-words.txt',), receipt)
    verify_members(trajectory, ('tilted-oracle.json',), receipt)
    bundle.mkdir(parents=False, exist_ok=False)
    try:
        shutil.copyfile(primitives / 'trig-words.txt', bundle / 'trig-words.txt')
        shutil.copyfile(trajectory / 'tilted-oracle.json', bundle / 'tilted-oracle.json')
        (bundle / RECEIPT).write_bytes(encoded(receipt))
        verify(bundle)
    except BaseException:
        shutil.rmtree(bundle)
        raise


def encoded(data):
    return (json.dumps(data, sort_keys=True, indent=2) + '\n').encode()


def generate(bundle):
    # Refuse the actual platform difference we observed, rather than
    # implicitly selecting the host's JS transcendental math.
    runtime = subprocess.check_output(['node', '-p',
        '`${process.platform}/${process.arch} Node ${process.version} V8 ${process.versions.v8}`'], text=True).strip()
    require(runtime == RUNTIME, 'canonical generation requires exact Node24 Linux x64 runtime')
    receipt = expected_receipt()
    bundle.mkdir(parents=False, exist_ok=False)
    try:
        subprocess.run(['node', str(HERE / 'generate-reference-trig-oracle.mjs'), str(bundle / 'trig-words.txt')], check=True)
        subprocess.run(['node', str(HERE / '../../tilted/tests/generate-tilted-oracle.mjs'), str(bundle / 'tilted-oracle.json')], check=True)
        for name, description in FILES.items():
            digest(bundle / name, description)
        (bundle / RECEIPT).write_bytes(encoded(receipt))
        verify(bundle)
    except BaseException:
        shutil.rmtree(bundle)
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('generate', 'verify', 'assemble'))
    parser.add_argument('paths', type=Path, nargs='+')
    args = parser.parse_args()
    paths = [p.absolute() for p in args.paths]
    if args.action == 'assemble' and len(paths) == 3:
        assemble(*paths)
    elif args.action in ('generate', 'verify') and len(paths) == 1:
        (generate if args.action == 'generate' else verify)(paths[0])
    else:
        parser.error('generate/verify BUNDLE or assemble PRIMITIVES TRAJECTORY BUNDLE')
