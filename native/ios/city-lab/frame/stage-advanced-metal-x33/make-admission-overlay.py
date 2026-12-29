"""Exact X32 candidate receipt inspection seam, disposable only."""
import hashlib
from pathlib import Path
import sys
HERE=Path(__file__).resolve().parent
SOURCE=HERE.parents[1]/'app/advanced-view-admission-x32/CityAdvancedViewAdmission.swift'
PIN='ca3eab7b1f7775983ae171556cab152edc42717746c8039deae4a4172826de25'
def main():
    if len(sys.argv)!=2: raise ValueError('expected disposable output path')
    out=Path(sys.argv[1]).resolve()
    if out==SOURCE.resolve():raise ValueError('tracked X32 source is immutable')
    old=SOURCE.read_bytes()
    if hashlib.sha256(old).hexdigest()!=PIN:raise ValueError('X32 source drift')
    anchor=b'        var look:Look {source.look}\n'
    replacement=anchor+b'        // Inspection does not mint or renew the enclosing one-shot admission.\n        var materialFrameForPlayer:CityAdvancedClearMaterialFrame {source}\n'
    if old.count(anchor)!=1:raise ValueError('receipt seam missing')
    out.write_bytes(old.replace(anchor,replacement))
if __name__=='__main__':main()
