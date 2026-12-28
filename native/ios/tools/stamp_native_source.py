#!/usr/bin/env python3
"""Stamp an unsigned staged Native Lab Info.plist with its tested git revision."""
import argparse
import os
from pathlib import Path
import plistlib
import re
import stat
import tempfile

KEY = 'HighwayNativeSourceRevision'
BUNDLE_ID = 'io.github.triple6xseven.highway.nativeprototype'


def stamp(path: Path, source: str) -> None:
    if re.fullmatch(r'[0-9a-f]{40}', source) is None:
        raise ValueError('Expected exact lowercase 40-hex source revision')
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_size > 1024 * 1024:
        raise ValueError('Expected a regular bounded staged Info.plist')
    data = path.read_bytes()
    plist = plistlib.loads(data)
    if plist.get('CFBundleIdentifier') != BUNDLE_ID or plist.get('CFBundleSupportedPlatforms') != ['iPhoneOS']:
        raise ValueError('Expected the unsigned native device bundle')
    if KEY in plist and plist[KEY] != source:
        raise ValueError('Refusing to overwrite an inconsistent embedded source revision')
    if plist.get(KEY) == source:
        return
    plist[KEY] = source
    fmt = plistlib.FMT_BINARY if data.startswith(b'bplist00') else plistlib.FMT_XML
    fd, temporary = tempfile.mkstemp(prefix='.Info.plist.', dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as stream:
            plistlib.dump(plist, stream, fmt=fmt, sort_keys=False)
        os.chmod(temporary, stat.S_IMODE(info.st_mode))
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plist', type=Path)
    parser.add_argument('source')
    args = parser.parse_args()
    stamp(args.plist, args.source)
