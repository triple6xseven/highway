#!/usr/bin/env python3
"""Run unchanged existing X32 admission negatives on exact disposable variant."""
import argparse,hashlib,importlib.util,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
EXPECTED='bf91e838c530be9ffec44ec7feeb987ec6fadc7ecdc0e40841e6a1467a73710b'
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('variant',type=Path);parser.add_argument('source',type=Path);parser.add_argument('legacy',type=Path)
    parser.add_argument('advanced',type=Path);parser.add_argument('composed',type=Path);parser.add_argument('obstacles',type=Path)
    a=parser.parse_args()
    p=LAB/'app/advanced-view-admission-x32/tests/verify-admission.py'
    spec=importlib.util.spec_from_file_location('x32actual',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
    with tempfile.TemporaryDirectory(prefix='x34-admission-variant-') as d:
        q=Path(d);payload=a.variant.read_bytes()
        if hashlib.sha256(payload).hexdigest()!=EXPECTED:raise ValueError('not the exact measured X34 immutable variant')
        (q/'CityAdvancedViewAdmission.swift').write_bytes(payload)
        # Only the existing gate's chosen admission source lives in this
        # disposable directory; all owner sources and tests unchanged.
        m.ADMISSION=q
        sys.argv=[str(p),*map(str,[a.source,a.legacy,a.advanced,a.composed,a.obstacles])]
        m.main()
if __name__=='__main__':main()
