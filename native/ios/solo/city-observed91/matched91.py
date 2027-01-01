#!/usr/bin/env python3
"""Reapply previously qualified atomic matched cache+real Stage receipt to exact91 only."""
from pathlib import Path
import hashlib,json,sys
here=Path(__file__).resolve().parent
repo,graph,component,matchedScript,stageScript,out=map(Path,sys.argv[1:]);assert not out.exists()
sha=lambda b:hashlib.sha256(b).hexdigest();digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());f={p.name:p.read_bytes()for p in graph.iterdir()};assert len(f)==344 and digest(f)=='896b39da0a8f16d49e1359e1b6d0b6f38991d9c241ad063716b8745dab68b4df'
base=matchedScript.read_bytes();assert sha(base)=='84d8651d007eae35ec3c0f3fa1a949118340b09b07b0ed65ecfc9dc5f4c2fbaf';s=base.decode()
def edit(s,x,y):assert s.count(x)==1,(x[:170],s.count(x));return s.replace(x,y,1)
s=edit(s,'cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22',digest(f));s=edit(s,'9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a',sha(f['CityTileArchive.swift']));s=edit(s,'26981ea2102fc6b8bb7420eb5cb845cad90dc6d7783cd3010d2b631b32cee5d5',sha(f['CityContact.swift']))
s=s.replace('.qualifiedAsterionCombinedX47','.qualifiedAsterionObserved91X49')
s=edit(s,'projection.staticGeometry(serial)==prior','projection.observed91MatchedGeometry(serial)==prior')
intermediate=out.with_name(out.name+'-matched');assert not intermediate.exists();sys.argv=[str(matchedScript),str(repo),str(graph),str(component),str(intermediate)];exec(compile(s,str(matchedScript),'exec'),{'__file__':str(matchedScript),'__name__':'__main__'})
# Projection only through typed seal and authenticated pack; prior generic
# projection remains strict and still returns nil for special geometry.
p=intermediate/'CityCollisionSourceProjection.swift'; p.write_text(p.read_text()+'''\n#if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
extension CityCollisionSourceProjection {
    func observed91MatchedGeometry(_ serial:Int)->CityStaticCollider? {
        if let prior=staticGeometry(serial){return prior}
        guard let b=source.staticRecords.first(where:{$0.serial==serial}),
              b.kind == .rock || b.kind == .sceneProp,
              b.extensionMouth==nil,b.heliosPost==nil,b.marketCounter==nil,b.tapeBeachShelter==nil,b.galleryLamp==nil,b.glasslineCourt==nil,
              b.vistaSupport==nil,b.shelterId==nil,b.stage==nil,b.mouthRail==nil,b.orchidStem==nil,b.copperStem==nil else{return nil}
        // Exact sealed source cohort (verified null-profile rocks and known
        // districtFixture tag); retain tag, never imply generic wall response.
        let value=CityStaticCollider(serial:b.serial,kind:b.kind.rawValue,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,h:b.h,top:b.top,area:b.area,
            extensionMouth:nil,heliosPost:nil,marketCounter:nil,meetGate:b.meetGate,rail:nil,tapeBeachShelter:nil,shelterId:nil,districtFixture:b.districtFixture)
        return CityExpandedScopeSeal.observed91.observedLocalStatic(value,owner:source.id) ? value:nil
    }
}
#endif
''')
# Stage wiring exact existing receipt, same loader/one actual cache. The
# .extended48 product remains unchanged even with the qualification flag.
base=stageScript.read_bytes();assert sha(base)=='dd814cf68d2f0816120b1db8489e92869a860918757da8027f0218806b57596b';s=base.decode();s=edit(s,'284519e5085e936783dbe7b74685516da62cea865776d6f44fc20a9209242bc0',digest({p.name:p.read_bytes()for p in intermediate.iterdir()}));s=s.replace('.qualifiedAsterionCombinedX47','.qualifiedAsterionObserved91X49').replace('domain == .extended41','domain == .observed91')
sys.argv=[str(stageScript),str(intermediate),str(out)];exec(compile(s,str(stageScript),'exec'),{'__file__':str(stageScript),'__name__':'__main__'})
print('CITY_OBSERVED91_ATOMIC_STAGE_CANDIDATE',digest({p.name:p.read_bytes()for p in out.iterdir()}),'selected48StillDefault=true noVisualWidening=true')
