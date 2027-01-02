#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists();here=Path(__file__).parent
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();files={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(files)==460 and H(C(files))=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
session=(base/'GroundedPassSession.swift').read_bytes();academy=(base/'Academy.swift').read_text();assert H(session)=='e0e956de959cbed09ad87f63e027fa5f50a5e8df03eafb2d353e53956a2fc7b7' and H(academy.encode())=='5878a186e432c160e9dc0afeeb1b9d219efb8d239a5734aee64afc687436d671'
inc=(here/'SwitchbackOwner.swift.inc').read_bytes();assert H(inc)=='b4a91acfc4a4b4bebeb8a007be7df2fe35010eac2f5f77c83eea11b760d55087'
newSession=session+inc;i=academy.index('    static func curvature');assert academy.count('    static func curvature')==1
newAcademy=academy[:i]+'''    #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    static func heading(_ distance:Double)->Double {
        let s=(distance.truncatingRemainder(dividingBy:courseLength)+courseLength).truncatingRemainder(dividingBy:courseLength)
        let i=bends.indices.dropFirst().first{bends[$0][0]>=s}!
        let a=bends[i-1],b=bends[i],t=(s-a[0])/(b[0]-a[0])
        return a[1]+(b[1]-a[1])*t*t*(3-2*t)
    }
    #endif
'''+academy[i:]
assert H(newSession)=='c59399186e07566b5d8bc3ac3c902655b990aeee2cd046423730c28cfb82fddb' and H(newAcademy.encode())=='22a87fb461200f3ff38f3e9655b968bc373ef2adb42c63ad095e092e322c075a'
out.mkdir();(out/'GroundedPassSession.swift').write_bytes(newSession);(out/'Academy.swift').write_text(newAcademy)
assert {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==files
print('ACADEMY_SOURCE_OWNER_MATERIALIZED',H(C(files)),H(newSession),H(newAcademy.encode()),'productActivation=false')
