"""Extend the pinned original full City visual selector with reduced-motion
damage and regrowth, without changing collision or enabling a render route."""
from pathlib import Path
import hashlib,json,sys
BASE='133e8ede3f8f91015fde4765f29e744ecc8ec1bab9491799e0a78606ebba59d9'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(v,m):
 if not v:raise ValueError(m)
def pinned(p,h):
 b=p.read_bytes();need(not p.is_symlink() and sha(b)==h,"unreviewed "+str(p));return b
def edit(s,a,b):
 need(s.count(a)==1,'source seam '+a);return s.replace(a,b,1)
def transform(base,owner,out):
 need(not out.exists() and base not in out.parents,'fresh candidate')
 files={p.name:p.read_bytes() for p in base.iterdir() if p.is_file() and not p.is_symlink()}
 need(len(files)==293==len(list(base.iterdir())) and digest(files)==BASE,'exact actual 293 graph')
 path=owner/'native/ios/city-lab/frame/helios-product-street-x44/CityX44StreetPlacements.swift'
 raw=path.read_bytes();need(sha(raw)=='a31515a60704b005e82ef219b62f503268067c67a6845956ef3b4e0e082646e1','original owner')
 s=raw.decode()
 s=edit(s,'    func select(_ input:X44StreetInput)throws->X44StreetPlan{','''    // Current physical snapshot is the only production source of damage,
    // simulation time, body and traffic clock. Camera must be supplied by
    // an actual accepted shared frame by the future integrator.
    func selectReduced(eye:SIMD3<Double>,planes:[[Double]],snapshot:CitySessionSnapshot,reach:Double)throws->X44StreetPlan {
        guard let traffic=snapshot.trafficHistory else{throw X44StreetError.scope}
        let b=snapshot.pose.body,h=snapshot.streetHistory,t=snapshot.pose.time
        guard h.revision==h.total,h.active.count<=CityStreetResponseKernel.activeLimit,
              h.time.map({$0==t}) ?? (t==0 && h.total==0 && h.active.isEmpty) else{throw X44StreetError.dynamicContact}
        return try select(.init(eye:eye,planes:planes,body:SIMD3(b.x,b.altitude,b.z),trafficClock:traffic.clock,reach:reach),time:t,hits:h.active)
    }
    #if HIGHWAY_STREET_DAMAGE_HOST_ONLY
    // Separate controlled source probe, never a live frame authorization.
    func qualificationReduced(_ input:X44StreetInput,time:Double,hits:[CityStreetHit])throws->X44StreetPlan{
        try select(input,time:time,hits:hits)
    }
    #endif
    func select(_ input:X44StreetInput)throws->X44StreetPlan{
        try select(input,time:0,hits:[])
    }
    private func select(_ input:X44StreetInput,time:Double,hits:[CityStreetHit])throws->X44StreetPlan{
        guard time.isFinite,time>=0,time<=1e9,hits.count<=CityStreetResponseKernel.activeLimit else{throw X44StreetError.dynamicContact}
        var damage=[Int:CityStreetHit](minimumCapacity:hits.count),last=0
        for h in hits{
            guard (0..<11310).contains(h.id),h.seq>last,h.at.isFinite,h.at>=0,h.at<=time,
                  [h.vx,h.vz].allSatisfy({$0.isFinite && abs($0)<=200 && $0.rounded(.towardZero)==$0}),
                  damage.updateValue(h,forKey:h.id)==nil else{throw X44StreetError.dynamicContact}
            last=h.seq
        }
''')
 s=edit(s,'                    let sphere=k==17 ? 7.8:k==12 ? 4.1:3.14','''                    let hit=damage[o.id],age=hit.map{time-$0.at} ?? 19
                    // Original reduced-motion hides every broken prop for 16s.
                    // Keep original regrowth fade and event velocities.
                    if age>=0 && age<16 {continue}
                    let sphere=k==17 ? 7.8:k==12 ? 4.1:3.14''')
 s=edit(s,'                    let event:Float=k==17 ? Float(CityGreenStartKernel.signalAt(clock,delay:o.delay,across:o.across).rawValue):0','''                    if hit != nil{opacity *= Self.smooth(16,16.56,age)}
                    let event:Float=k==17 ? Float(CityGreenStartKernel.signalAt(clock,delay:o.delay,across:o.across).rawValue):Float(hit.map{$0.vx==0 ? 0:$0.vx} ?? 0)
                    let vz=Float(hit.map{$0.vz==0 ? 0:$0.vz} ?? 0)''')
 s=edit(s,'words[batch].append(SIMD4(-1,event,0,Float(opacity)))','words[batch].append(SIMD4(-1,event,vz,Float(opacity)))')
 s=edit(s,'            for i in glowIndices{let g=CityX44StreetPlacements.glow(raw,i);glowIDs.append(g.id);glowWords += [g.positionExtent,g.tint]}','''            for i in glowIndices{
                let g=CityX44StreetPlacements.glow(raw,i)
                var position=g.positionExtent
                if let hit=damage[g.id],time-hit.at<16{position.y = -4000}
                glowIDs.append(g.id);glowWords += [position,g.tint]
            }''')
 n='CityX44StreetPlacements.swift';need(n not in files,'duplicate output');files[n]=s.encode()
 out.mkdir()
 for n,b in files.items():(out/n).write_bytes(b)
 print(f'ASHLEY_CITY_STREET_DYNAMIC_GRAPH_PASS inputs=294 graphSHA={digest(files)} activation=false',flush=True)
if __name__=='__main__':transform(*map(lambda p:Path(p).resolve(),sys.argv[1:]))
