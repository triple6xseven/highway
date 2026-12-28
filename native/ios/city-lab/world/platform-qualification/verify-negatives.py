#!/usr/bin/env python3
"""Independent integrity negatives and genuinely compiled guard mutations."""
import os
import platform
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
import qualify


def require_failure(action, expected, label):
    try:
        action()
    except ValueError as error:
        qualify.need(expected in str(error), f'{label} wrong failure: {error}')
        print(f'CITY_PROFILE_NEGATIVE_PASS {label}: {error}', flush=True)
        return
    raise ValueError(f'{label} unexpectedly passed')


def integrity(bundle, tmp):
    # Hard link the immutable baseline files, then replace individual
    # links with new files. Never edit a link or the original fixture.
    for name in ('missing', 'same-size-corruption', 'symlink', 'swapped-roles', 'extra-file'):
        candidate = tmp / name
        candidate.mkdir()
        for path in bundle.iterdir():
            os.link(path, candidate / path.name)
        oracle = candidate / 'oracle-default.json'
        if name == 'missing':
            oracle.unlink(); expected = 'unexpected or missing canonical files'
        elif name == 'same-size-corruption':
            oracle.unlink()
            data = bytearray((bundle / oracle.name).read_bytes())
            data[len(data) // 2] ^= 1
            oracle.write_bytes(data); expected = 'canonical witness hash/size mismatch: oracle-default.json'
        elif name == 'symlink':
            oracle.unlink(); oracle.symlink_to(bundle / oracle.name); expected = 'not a regular sealed file: oracle-default.json'
        elif name == 'swapped-roles':
            (candidate / 'terrain-west.json').unlink(); os.link(bundle / 'oracle-west.json', candidate / 'terrain-west.json'); expected = 'canonical witness hash/size mismatch: terrain-west.json'
        else:
            (candidate / 'unexpected.json').write_text('{}'); expected = 'unexpected or missing canonical files'
        require_failure(lambda: qualify.verified_bundle(candidate), expected, name)
    qualify.verified_bundle(bundle)


def mutations(bundle, tmp):
    sources = qualify.verified_sources()
    session = qualify.WORLD / 'vehicle-session/CityVehicleSession.swift'
    qualify.need(session in sources, 'session owner missing')
    baseline = session.read_text()
    cases = (
        ('legacy-wall-profile', '            guard referenceTrig == .node24LinuxX64 else{throw CityWallError.unsupportedScope}\n', 'platform legacy wall unqualified authority admitted'),
        ('six-tile-platform-profile', '        if archive.scope == .qualifiedWest,referenceTrig != .node24LinuxX64 {throw CityTileError.unsupportedSource}\n', 'platform six-tile archive unqualified authority admitted'),
    )
    for name, old, reason in cases:
        qualify.need(baseline.count(old) == 1, f'{name} mutation target drift')
        folder = tmp / name; folder.mkdir()
        variant = folder / session.name; variant.write_text(baseline.replace(old, ''))
        exe = folder / 'checks'
        compile_sources = [variant if p == session else p for p in sources]
        # Actual compiler must succeed, and the original source witness
        # gate must then reject the authority bypass semantically.
        qualify.run('swiftc', *qualify.compiler_flags(), '-j', '2', *compile_sources, '-o', exe)
        result = subprocess.run([exe, bundle/'terrain-legacy.json', bundle/'oracle-default.json', '--profile-audit', bundle/'terrain-west.json', bundle/'traffic-registry.json'], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        qualify.need(result.returncode == 1 and 'FAIL: '+reason in result.stdout, f'{name} wrong failure: {result.returncode} {result.stdout}')
        print(f'CITY_PROFILE_NEGATIVE_PASS {name}: {result.stdout.strip()}', flush=True)


def main():
    qualify.need(len(sys.argv) == 2, 'usage: verify-negatives.py CANONICAL_BUNDLE')
    qualify.need(platform.system() == 'Linux' and platform.machine() == 'x86_64', 'these actual mutation runs require Linux x64 host')
    bundle = Path(os.path.abspath(sys.argv[1]))
    qualify.verified_bundle(bundle)
    with tempfile.TemporaryDirectory(prefix='city-profile-negatives-', dir=bundle.parent) as tmp:
        root = Path(tmp)
        integrity(bundle, root)
        mutations(bundle, root)
    print('CITY_PROFILE_NEGATIVES_PASS 5 integrity failures and 2 compiled semantic guard failures', flush=True)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(f'CITY_PROFILE_NEGATIVE_FAIL {error}')
