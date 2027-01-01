#!/usr/bin/env python3
"""One exact original Build57 selector: bounded glow output emission only.
This explicitly excludes prior rejected lazy-row candidate."""
from pathlib import Path
import hashlib,json,sys
assert len(sys.argv)==3
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists() and out.parent.is_dir() and base not in out.parents
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:sha(p.read_bytes()) for p in base.iterdir()};digest=lambda f:sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode());graph=digest(files);assert len(files)==344 and graph=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
n='CityX44StreetPlacements.swift';raw=(base/n).read_bytes();assert sha(raw)=='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94';s=raw.decode()
a='''        var glowIDs=[Int](),glowWords=[SIMD4<Float>]()
        pack.withBytes{raw in''';b='''        var glowIDs=[Int](),glowWords=[SIMD4<Float>]()
        // Every cached source index emits exactly one ID and two words,
        // including hidden positions. The immutable builder visits at most
        // 2,497 distinct source indices, so reserve this bounded exact count
        // once; no reused or externally mutable output buffer.
        glowIDs.reserveCapacity(glowIndices.count)
        glowWords.reserveCapacity(glowIndices.count*2)
        pack.withBytes{raw in''';assert s.count(a)==1;s=s.replace(a,b)
a='''                glowIDs.append(g.id);glowWords += [position,g.tint]''';b='''                glowIDs.append(g.id);glowWords.append(position);glowWords.append(g.tint)''';assert s.count(a)==1;s=s.replace(a,b)
assert 'let o=CityX44StreetPlacements.row(raw,index),k=o.kind,h=pack.heights[k]' in s and 'cullRow(' not in s and 'drawAttributes(' not in s
out.mkdir();(out/n).write_text(s);files[n]=sha(s.encode());plan={'baseGraph':graph,'candidateGraph':digest(files),'sourceCount':344,'changedOwner':n,'oldSHA':sha(raw),'newSHA':files[n],'priorLazyRowIncluded':False,'productActivation':False};print('STREET_GLOW_EMISSION_PLAN',json.dumps(plan,sort_keys=True));(out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
