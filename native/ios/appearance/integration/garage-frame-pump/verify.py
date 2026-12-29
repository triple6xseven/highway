#!/usr/bin/env python3
"""Run the actual owner's receipt bookkeeping, not a copied reimplementation.
Extract only the immutable receipt declarations from the reviewed owner file;
no simulated Metal and no UIKit or iPhone claim."""
import hashlib,os,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
def sha(data):return hashlib.sha256(data).hexdigest()
def pinned(path,want):
    b=path.read_bytes()
    if path.is_symlink() or sha(b)!=want:raise ValueError("unreviewed owner "+str(path))
    return b.decode()
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
    owner=Path(sys.argv[1]).resolve(); stage=owner/'CityPracticeStage.swift'
    s=pinned(stage,'435008878e7174fad4531cd3918d098a0e94576b42cc709758b0a5937617fb23')
    start=s.index('struct CityStageCommandIdentity:')
    end=s.index('/// Explicit developer physics policy',start)
    receipt='import Foundation\n'+s[start:end]
    events=pinned(owner/'CityPracticeFrameEvents.swift','670efb5313a067f843bad8e2275d373e9dc0ef3219abf6db464784029d2d350a')
    with tempfile.TemporaryDirectory(prefix='hwy-garage-pump-') as name:
        work=Path(name); a=work/'Receipt.swift';a.write_text(receipt)
        b=work/'Events.swift';b.write_text(events+'\n'+(HERE/'FrameEventsExtension.swiftpart').read_text())
        flags=['-use-ld=lld'] if sys.platform.startswith('linux') else []
        run(os.environ.get('SWIFTC','swiftc'),'-swift-version','5','-parse-as-library',
            '-D','HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW',*flags,'-module-cache-path',work/'modules',
            a,b,HERE.parent/'NativeGaragePreviewReceiptGate.swift',HERE/'CityPausedGarageFramePump.swift',
            HERE/'tests/FramePumpChecks.swift','-o',work/'checks')
        run(work/'checks')
if __name__=='__main__':main()
