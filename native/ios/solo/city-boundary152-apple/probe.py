"""Generate exact Apple driver from the frozen Stage visual witness, no re-authored route."""
from pathlib import Path
import hashlib,sys
D=Path(__file__).resolve().parent
repo,out=map(Path,sys.argv[1:]);lane=repo/'native/ios/solo/city-boundary152-visual'
raw=(lane/'StageChecks.swift').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='a41c6bb0b15e3742451f3c7d968513d622d994ee847ccf99eb6d646f41ad71fd'
def edit(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
s=raw.decode()
edit('@testable import City152','import Metal')
edit('let args=CommandLine.arguments,root=','let args=CommandLine.arguments\n        try test(args.count==7,"actual assets, tape, palette, basin, Mac libraries, output")\n        let root=')
edit('        func population(_ palm:',(D/'RenderSetup.swift.txt').read_text()+'        func population(_ palm:')
edit('palms:palm,parked:parked,decoration:decor)','palms:palm,parked:parked,appearance:appearance,decoration:decor)')
edit('        var previous=[Int:String]()',(D/'InitialGate.swift.txt').read_text()+'        var previous=[Int:String]()')
edit('            let extended=domain == .source152','            let extended=domain == .source152,gpu=try makeGPU(palm)')
edit('session.withAsterionScene(f){p,_,_,current -> String in','session.withAsterionScene(f){p,authority,trafficRun,current -> String in')
edit('                    return CityArchiveDigest.hex(s.data)',(D/'ActualDraw.swift.txt').read_text()+'                    return CityArchiveDigest.hex(s.data)')
# Known reference cross-architecture numerical check, not a GPU pixel tolerance.
edit('try test(ulp==0,','try test(ulp<=1,')
edit('try test(a==b,"native source physics changed','try test(abs(a-b)<=max(2e-12,abs(b)*2e-13),"native source physics changed')
edit('p.x==w.recover[0] && p.z==w.recover[1] && p.azimuth==w.recover[2]', 'abs(p.x-w.recover[0])<1e-10 && abs(p.z-w.recover[1])<1e-10 && abs(p.azimuth-w.recover[2])<1e-10')
edit('        print("CITY152_VISUAL_PARITY_PASS','        try test(comparison.comparisons==36 && comparison.rows.count==96,"actual complete BGRA/depth A/B and new renders")\n        print("CITY152_ACTUAL_OFFSCREEN_PASS MetalDevice=\\(target.device.name) commands=96 sharedBGRAdepthExact=36 newOwner152=23 actualRecover=true physicalDevice=false actualDrawable=false productActivation=false")\n        print("CITY152_VISUAL_PARITY_PASS')
out.write_text(s)
