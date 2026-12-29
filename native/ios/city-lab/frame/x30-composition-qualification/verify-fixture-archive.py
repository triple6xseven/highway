"""Coherent X29 offscreen test input only; pinned original archive, never remote fetch or IPA."""
import hashlib
import importlib.util
import io
import json
from pathlib import Path, PurePosixPath
import re
import sys
import tarfile

ARCHIVE = '001bedf8c1d08c2c9f76277d397adf7e7095427b7c29c0d111362a7a1846cbb8'
MANIFEST = 'e497099a5f1ec2c715d62a9631fc0a97be5de9fb85ccce90332b02dbfbb116f6'
PIN = '53ede9d1ff2c5b68dea03ac3bb2bceeda78fd3a7'
TREE = 'aa7996aa1ee80776486861e9cb6b4551a6a0cdfb'
ROOT = Path(__file__).resolve().parents[2]
MAX_ARCHIVE = 3_000_000
TOTAL = 18_861_748

def need(ok, what):
    if not ok:
        raise ValueError(what)

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def validate_members(raw):
    # The complete immutable archive, not just its self-signed manifest, is
    # sealed before decompression. No extractall, links, special files, or
    # arbitrary replacement directories from an archive.
    need(len(raw) <= MAX_ARCHIVE and digest(raw) == ARCHIVE, 'foreign X29 fixture archive')
    with tarfile.open(fileobj=io.BytesIO(raw), mode='r:gz') as archive:
        rows = archive.getmembers()
        need(len(rows) == 182 and sum(r.size for r in rows) == TOTAL, 'wrong archive membership or byte budget')
        seen = set(); files = {}
        for r in rows:
            p = PurePosixPath(r.name)
            need(r.isfile() and r.size > 0 and not p.is_absolute() and p.as_posix() == r.name
                 and all(re.fullmatch(r'[A-Za-z0-9_.-]+', k) and k not in ('.','..') for k in p.parts)
                 and r.name.casefold() not in seen, 'invalid archive leaf')
            seen.add(r.name.casefold())
            with archive.extractfile(r) as f:
                data = f.read(r.size + 1)
            need(len(data) == r.size, 'archive leaf truncated')
            files[r.name] = data
    stamp = files['manifest.json']
    need(digest(stamp) == MANIFEST, 'wrong canonical fixture receipt')
    manifest = json.loads(stamp)
    need(manifest['source'] == PIN and manifest['sourceTree'] == TREE, 'wrong canonical fixture source')
    need(manifest['files'] == {n: {'bytes': len(d), 'sha256': digest(d)}
                              for n,d in files.items() if n != 'manifest.json'}, 'archive leaf receipt mismatch')
    return files

def validate_owner_inputs(dest):
    sys.dont_write_bytecode = True
    owner = ROOT/'world/vehicle-traffic-material-metal/verify.py'
    spec = importlib.util.spec_from_file_location('x30_traffic_owner_verify', owner)
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    module.check_inputs(dest/'TrafficMaterialQualification')
    for path in ('LICENSE','V8-LICENSE.txt'):
        expected = {'LICENSE':'967eb2e5226159fb57966f5854ba55d710e80a234cadc965f29d8c2964af2be9',
                    'V8-LICENSE.txt':'78525c0d6f30a84a8f349cf11bdd11c9c0bd9df87c7cbfa1cf51b3dd1af1ad5b'}[path]
        need(digest((dest/path).read_bytes()) == expected, 'wrong distribution notice')

def main():
    if len(sys.argv) != 3:
        raise SystemExit('usage: verify-fixture-archive.py ORIGINAL-X29-ARCHIVE.tar.gz NEW-OUTPUT-DIRECTORY')
    source, dest = map(Path, sys.argv[1:])
    need(source.is_file() and not source.is_symlink() and source.stat().st_size <= MAX_ARCHIVE, 'invalid fixture archive input')
    need(not dest.exists() and not dest.is_symlink() and dest.parent.is_dir(), 'output must be a fresh directory')
    files = validate_members(source.read_bytes())
    # Caller supplies disposable destination only. All data is validated first.
    dest.mkdir()
    for name,data in sorted(files.items()):
        leaf=dest/name
        leaf.parent.mkdir(parents=True,exist_ok=True)
        with leaf.open('xb') as f:
            f.write(data)
    validate_owner_inputs(dest)
    print(f'X30_X29_FIXTURE_ARCHIVE_SEALED files={len(files)} bytes={TOTAL} source={PIN}; input only, no street mesh or composed frame proof')

if __name__ == '__main__':
    try: main()
    except (ValueError, KeyError, OSError, tarfile.TarError) as e:
        sys.exit(str(e))
