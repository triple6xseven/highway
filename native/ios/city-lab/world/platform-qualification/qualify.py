#!/usr/bin/env python3
"""Transfer exact canonical City source tapes; never run a replacement JS oracle on Apple."""
import argparse
import hashlib
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORLD = HERE.parent
ROOT = HERE.parents[4]
PHYSICS = ROOT / 'native/ios/core/physics'
SESSION_TESTS = WORLD / 'vehicle-session/tests'
PIN = '9c9b6057e748332cb172de3b7a96a4158debb9c6'
SOURCE_TREE = 'b6ee798ba74c022ec92094864d083bbe56fb7cd1'
MODES = ('default', 'tower', 'street', 'west', 'traffic', 'green-start', 'checkpoint', 'recover')
SOURCE_FILES = {'terrain-legacy.json', 'terrain-west.json', 'traffic-registry.json', 'traffic-component.json'} | {f'oracle-{m}.json' for m in MODES}
CANONICAL_NODE = 'v24.24.0 linux x64 13.6.233.17-node.66'


def need(ok, message):
    if not ok:
        raise ValueError(message)


def run(*args, capture=False, cwd=ROOT):
    cmd = [str(x) for x in args]
    print('+', ' '.join(cmd), flush=True)
    result = subprocess.run(cmd, check=True, cwd=cwd, text=True, stdout=subprocess.PIPE if capture else None)
    return result.stdout.strip() if capture else None


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def regular(path):
    need(path.is_file() and not path.is_symlink(), f'not a regular sealed file: {path.name}')


def verified_sources():
    # The source list is exactly the existing X24 host test compile list,
    # plus a conditional test-only code path in its final test file. No
    # production source override and no globbing to hidden unrelated files.
    source_list = []
    for line in (HERE / 'swift-sha256.txt').read_text().splitlines():
        expected, rel = line.split('  ')
        path = ROOT / rel
        need(not Path(rel).is_absolute() and '..' not in Path(rel).parts, 'invalid sealed Swift path')
        regular(path)
        need(digest(path) == expected, f'Swift source hash mismatch: {rel}')
        source_list.append(path)
    parents = {'world': WORLD, 'physics': PHYSICS, 'here': SESSION_TESTS}
    original = re.findall(r'"\$(world|physics|here)/([^"\n]*?\.swift)"', (SESSION_TESTS / 'verify-city-vehicle-session.sh').read_text())
    need(len(set(source_list)) == len(source_list) == 33 and source_list == [(parents[a] / b).resolve() for a, b in original], 'X24 compile-list drift')
    return source_list


def verified_bundle(bundle):
    need(bundle.is_dir() and not bundle.is_symlink(), 'missing sealed canonical directory')
    expected = {}
    for line in (HERE / 'canonical-sha256.txt').read_text().splitlines():
        sha, size, name = line.split('  ')
        need(name not in expected and name in SOURCE_FILES, 'invalid canonical file list')
        expected[name] = sha, int(size)
    need(set(expected) == SOURCE_FILES, 'incomplete canonical hash list')
    need({p.name for p in bundle.iterdir()} == SOURCE_FILES, 'unexpected or missing canonical files')
    for name, (sha, size) in expected.items():
        path = bundle / name
        regular(path)
        need(path.stat().st_size == size and digest(path) == sha, f'canonical witness hash/size mismatch: {name}')
    print(f'CITY_PROFILE_CANONICAL_BUNDLE_PASS {len(expected)} original fixed hashes; {sum(s for _,s in expected.values())} bytes; pin={PIN} src={SOURCE_TREE}', flush=True)
    return bundle


def prepare(out):
    need(platform.system() == 'Linux' and platform.machine() == 'x86_64', 'canonical producer requires actual Linux x86_64')
    need(run('node', '-p', 'process.version+" "+process.platform+" "+process.arch+" "+process.versions.v8', capture=True) == CANONICAL_NODE, 'canonical producer requires exact named Node/V8 profile')
    need(run('git', 'rev-parse', PIN + ':src', capture=True) == SOURCE_TREE, 'original City src tree mismatch')
    verified_sources()
    need(not out.exists() and not out.is_symlink(), 'canonical output must be a fresh directory')
    need(out.parent.is_dir(), 'canonical output parent does not exist')
    # Publish only a complete verified directory. Generators read original
    # pinned Git objects; never edit JS, install deps or accept new hashes.
    with tempfile.TemporaryDirectory(prefix='.city-profile-source-', dir=out.parent) as tmp:
        staging = Path(tmp) / 'bundle'
        staging.mkdir()
        shutil.copyfile(WORLD / 'fixtures/HeliosOrbitalTiles.json', staging / 'terrain-legacy.json')
        run('node', WORLD / 'west-qualification/tests/export-west-archive.mjs', staging / 'terrain-west.json')
        run('node', WORLD / 'vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs', staging / 'traffic-registry.json', staging / 'traffic-component.json')
        for mode in MODES:
            flags = [] if mode == 'default' else ['--' + mode]
            run('node', SESSION_TESTS / 'generate-session-oracle.mjs', staging / f'oracle-{mode}.json', *flags)
        verified_bundle(staging)
        need(not out.exists() and not out.is_symlink(), 'canonical output appeared during generation')
        staging.rename(out)
    print('CITY_PROFILE_SOURCE_PREPARED exact Linux x64 source tapes; transfer only these bytes', flush=True)


def compiler_flags():
    return ['-O', '-swift-version', '5', '-parse-as-library', '-D', 'CITY_PROFILE_QUALIFICATION']


def host(bundle, require_apple):
    system, arch = platform.system(), platform.machine()
    if require_apple:
        need(system == 'Darwin' and arch in ('arm64', 'x86_64'), 'Apple host qualification requires actual Darwin Apple Swift (no Linux fallback)')
        compiler = ['xcrun', '--sdk', 'macosx', 'swiftc']
        run('xcodebuild', '-version')
    else:
        need(system == 'Linux' and arch == 'x86_64', 'Linux preliminary qualification requires actual Linux x86_64')
        compiler = ['swiftc']
    sources = verified_sources()
    verified_bundle(bundle)
    run(*compiler, '--version')
    print(f'CITY_PROFILE_HOST system={system} arch={arch} canonicalProfile=node24LinuxX64 legacyDiagnostic=platform', flush=True)
    with tempfile.TemporaryDirectory(prefix='city-profile-host-') as tmp:
        exe = Path(tmp) / 'checks'
        run(*compiler, *compiler_flags(), '-j', '4', *sources, '-o', exe)
        binary = run('file', exe, capture=True)
        print(binary, flush=True)
        if require_apple:
            need('Mach-O' in binary and arch in binary, 'not an actual native Apple host test executable')
        else:
            need('ELF' in binary and 'x86-64' in binary, 'not actual native Linux x64 executable')
        legacy, west, registry = (bundle / x for x in ('terrain-legacy.json', 'terrain-west.json', 'traffic-registry.json'))
        for mode in MODES:
            fixture = legacy if mode in ('default', 'tower', 'street') else west
            flags = [] if mode == 'default' else ['--' + mode]
            if mode == 'west':
                flags.append(legacy)
            elif mode in ('traffic', 'green-start', 'checkpoint', 'recover'):
                flags.extend([registry, legacy])
            run(exe, fixture, bundle / f'oracle-{mode}.json', *flags)
            print(f'CITY_PROFILE_HOST_MODE_PASS {mode}', flush=True)
        run(exe, legacy, bundle / 'oracle-default.json', '--profile-audit', west, registry)
    print(f'CITY_PROFILE_HOST_PASS {system} {arch}; eight original canonical gates and separate legacy platform diagnostic; no platform advanced-policy, app, or device approval', flush=True)


def sdk():
    need(platform.system() == 'Darwin', 'actual Apple iPhoneOS SDK typecheck requires Darwin/Xcode (no Linux substitute)')
    sources = verified_sources()
    run('xcodebuild', '-version')
    # Actual Apple SDK/architecture and exact entrypoint. This is a
    # compile-time check, never an iOS executable, simulator or handset run.
    targets = [('iphoneos', 'arm64-apple-ios18.0'), ('iphonesimulator', 'arm64-apple-ios18.0-simulator'), ('iphonesimulator', 'x86_64-apple-ios18.0-simulator')]
    for name, target in targets:
        path = Path(run('xcrun', '--sdk', name, '--show-sdk-path', capture=True))
        need(path.is_dir(), f'actual Apple SDK unavailable: {name}')
        run('xcrun', '--sdk', name, '--show-sdk-version')
        run('xcrun', '--sdk', name, 'swiftc', '--version')
        run('xcrun', '--sdk', name, 'swiftc', *compiler_flags(), '-sdk', path, '-target', target, '-typecheck', *sources)
        print(f'CITY_PROFILE_APPLE_SDK_TYPECHECK_PASS {name} {target}; compile-time only', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('prepare', 'verify-bundle', 'host-linux', 'host-apple', 'sdk'))
    parser.add_argument('bundle', nargs='?', type=Path)
    args = parser.parse_args()
    need((args.bundle is None) == (args.action == 'sdk'), 'bundle directory required except for sdk')
    # Do not resolve the final path through a symlink.
    bundle = None if args.bundle is None else Path(os.path.abspath(args.bundle))
    if args.action == 'prepare':
        prepare(bundle)
    elif args.action == 'verify-bundle':
        verified_bundle(bundle)
    elif args.action in ('host-linux', 'host-apple'):
        host(bundle, args.action == 'host-apple')
    else:
        sdk()


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        print(f'CITY_PROFILE_FAIL {error}', file=sys.stderr, flush=True)
        sys.exit(1)
