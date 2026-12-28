#!/usr/bin/env python3
"""Verify Xcode's actual unsigned native device AppIcon payload, not just its source PNG."""
import argparse
import json
from pathlib import Path
import plistlib
import re
import shutil
import struct
import subprocess
import zlib

BUNDLE = 'io.github.triple6xseven.highway.nativeprototype'


def require(value, message):
    if not value:
        raise ValueError(message)


def png_size(data):
    require(data[:8] == b'\x89PNG\r\n\x1a\n', 'Expected generated PNG icon')
    pos = 8
    size = None
    idat_bytes = 0
    while pos + 12 <= len(data):
        length, kind = struct.unpack_from('>I4s', data, pos)
        require(length <= len(data) - pos - 12, 'Truncated generated icon')
        body = data[pos + 8:pos + 8 + length]
        crc = struct.unpack_from('>I', data, pos + 8 + length)[0]
        require(zlib.crc32(kind + body) == crc, 'Corrupt generated icon chunk')
        if kind == b'IHDR':
            require(length == 13 and size is None, 'Invalid generated icon header')
            size = struct.unpack_from('>II', body)
        if kind == b'IDAT':
            idat_bytes += length
        pos += length + 12
        if kind == b'IEND':
            require(length == 0 and pos == len(data) and size and idat_bytes > 0, 'Incomplete generated icon image')
            return size
    raise ValueError('Missing generated icon end')


def verify(app: Path, read_catalog=None):
    p = plistlib.loads((app / 'Info.plist').read_bytes())
    require(p.get('CFBundleIdentifier') == BUNDLE, 'Not Native Lab bundle')
    primary = p.get('CFBundleIcons', {}).get('CFBundlePrimaryIcon', {})
    require(primary.get('CFBundleIconName') == 'AppIcon', 'Missing compiled primary AppIcon')
    stems = primary.get('CFBundleIconFiles', [])
    require(isinstance(stems, list) and all(isinstance(s, str) and re.fullmatch(r'AppIcon(?:[A-Za-z0-9.@_-]+)?', s) for s in stems),
            'Unexpected compiled icon file names')
    car = app / 'Assets.car'
    require(car.is_file() and not car.is_symlink() and car.stat().st_size > 64, 'Missing compiled asset catalog')
    sizes = set()
    for stem in stems:
        for suffix in ('', '@2x', '@3x'):
            path = app / (stem.removesuffix('.png') + suffix + '.png')
            if path.is_file() and not path.is_symlink():
                sizes.add(png_size(path.read_bytes()))
    if not sizes.intersection({(120, 120), (180, 180)}):
        # Single universal icons may remain entirely in Assets.car. Inspect
        # the actual Apple catalog; never accept an empty or unrelated asset.
        require(read_catalog is not None, 'No device icon PNG and catalog inspection unavailable')
        rows = read_catalog(car)
        require(isinstance(rows, list) and any(
            isinstance(row, dict) and isinstance(row.get('Name'), str)
            and re.fullmatch(r'AppIcon(?:[A-Za-z0-9.@_-]+)?', row['Name'])
            and type(row.get('PixelWidth')) is int and row['PixelWidth'] == row.get('PixelHeight')
            and row['PixelWidth'] in (120, 180, 1024) for row in rows),
            'Asset catalog contains no actual AppIcon rendition')
    return sorted(sizes)


def apple_catalog(path):
    tool = shutil.which('assetutil')
    if tool is None:
        find = subprocess.run(['xcrun', '--find', 'assetutil'], capture_output=True, text=True, timeout=20)
        require(find.returncode == 0, 'Apple assetutil unavailable')
        tool = find.stdout.strip()
    result = subprocess.run([tool, '--info', str(path)], capture_output=True, timeout=30, check=True)
    require(len(result.stdout) <= 10 * 1024 * 1024, 'Asset inspection exceeds bounds')
    return json.loads(result.stdout)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('app', type=Path)
    args = parser.parse_args()
    print('Native Lab compiled AppIcon verified', verify(args.app, apple_catalog))
