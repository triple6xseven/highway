#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
root,out=map(Path,sys.argv[1:]);selected=[('orrery-outer','eastouter',26186),('tape-inner','lowercut',16550),('tape-south','bottomwest',12193),('basilica-west','nightwest-recover',27610),('basilica-middle','nightmiddle',29449),('basilica-east','eastmost',30630)]
rows=[];foot=set();centers=set()
for label,mode,ticks in selected:
 d=json.loads((root/(mode+'-best.json')).read_bytes());r=next(q for q in d['good'] if q['tick']==ticks)
 assert r['ok'] and r['wallPrefix']==179 and r['wallAfter']==0 and r['hitTicks']==[{'tick':467,'owner':188,'hits':1},{'tick':1140,'owner':188,'hits':2}] and r['trafficTicks']==[{'tick':1454,'owner':188,'destroyed':1}] and r['sourceNoTravel'] and r['recoveryOwner']==r['finalOwner'] and 8<r['recoveryDelta']<24
 foot.update(r['newFootprint']);centers.update(r['newOwners']);rows.append(dict(label=label,**r))
assert len(foot)==43 and len(centers)==32 and sum(r['tick']for r in rows)==142618
assert not foot.intersection({204,222,240,258,276,294,312})
blob=(json.dumps({'schema':1,'prefixSHA':'73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22','sourceRevision':'9c9b6057e748332cb172de3b7a96a4158debb9c6','sourceTree':'b6ee798ba74c022ec92094864d083bbe56fb7cd1','old91SHA':'11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a','routes':rows,'newFootprint':sorted(foot),'newCenters':sorted(centers)},separators=(',',':'),ensure_ascii=False)+'\n').encode();out.write_bytes(blob);print(len(blob),hashlib.sha256(blob).hexdigest(),len(foot),len(centers))
