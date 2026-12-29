#!/usr/bin/env python3
"""Exercise the actual frame ledger with the new launch and previous gate.
Only immutable receipt declarations are extracted. Test-only runs are minted
in that extracted file; this does not create an app run or GPU receipt."""
import hashlib,os,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[4]
def read(p,expected):
 b=p.read_bytes()
 if p.is_symlink() or hashlib.sha256(b).hexdigest()!=expected:raise ValueError('owner drift '+str(p))
 return b.decode()
def main():
 graph=Path(sys.argv[1]).resolve();s=read(graph/'CityPracticeStage.swift','b1c1750904c03179821c2c83ff76d96d8cb46ed98e5cc2a986075e8732a7c161')
 a=s.index('struct CityStageCommandIdentity:');b=s.index('/// Explicit developer physics policy',a)
 events=read(graph/'CityPracticeFrameEvents.swift','b37bcff21f5b25c6de4bc5d5170d4f026150f8c48b0a1eb651346d21472f2e29')
 gate=REPO/'native/ios/solo/live-product-audio/CityFirstPresentationGate.swift'
 read(gate,'8292681a572d86fcefd940c1123924f0fa8719885f8da2d1a6cd67725d09bde1')
 with tempfile.TemporaryDirectory(prefix='hwy-city-store-start-') as name:
  work=Path(name);r=work/'ActualReceipts.swift';r.write_text('import Foundation\n'+s[a:b]+'\nextension CityStageRun {static func hostFixture()->Self{.init(token:UUID())}}\n');e=work/'ActualFrameEvents.swift';e.write_text(events)
  subprocess.run([os.environ.get('SWIFTC','swiftc'),'-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(work/'modules'),'-D','HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW',str(r),str(e),str(graph/'NativeGaragePreviewReceiptGate.swift'),str(gate),str(HERE/'CityDriveLaunchReceipt.swift'),str(HERE/'tests/LaunchChecks.swift'),'-o',str(work/'checks')],check=True)
  subprocess.run([str(work/'checks')],check=True)
if __name__=='__main__':main()
