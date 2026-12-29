"""Extend exact X41 generated source without weakening the body-only gate."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
p=Path(sys.argv[1]);s=p.read_text()
assert sha256(p.read_bytes()).hexdigest()=='e4a79a9b6605417083fcdb9fcbac77c4dcb5c7fef72ca06c544d807df6bba3e6'
def change(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
change('    func capture(_ query:CityTrafficVisualQuery,run:Run)throws->Frame {','''    func capture(_ query:CityTrafficVisualQuery,run:Run)throws->Frame {
        try captureBody(query,run:run,paired:nil)
    }
    // This private same-file seam is callable only by the actual typed
    // pair owner below. No exposed allowMissingDebris Boolean/token.
    fileprivate func captureWithDebrisX43(_ query:CityTrafficVisualQuery,run:Run,
            debris:CityTrafficDebrisAuthorityX42.Frame,owner:CityTrafficDebrisAuthorityX42,debrisRun:CityTrafficDebrisAuthorityX42.Run)throws->Frame{
        guard trafficTerrain != nil,owner.matchesCurrent(debris,run:debrisRun,query:query),
              let session,debris.stamp.session==ObjectIdentifier(session)else{throw CityFullTrafficError.stale}
        return try captureBody(query,run:run,paired:debris)
    }
    private func captureBody(_ query:CityTrafficVisualQuery,run:Run,paired:CityTrafficDebrisAuthorityX42.Frame?)throws->Frame {''')
change('''        if trafficTerrain != nil && !query.quiet &&
            history.bursts.contains(where:{b in time-b.at>=0 && time-b.at<=1.25}){
            throw CityFullTrafficError.unavailableDebris
        }''','''        let visibleBursts=history.bursts.filter{b in time-b.at>=0 && time-b.at<=1.25}
        if let paired{
            let d=paired.stamp
            guard stamp.ticks==d.ticks,stamp.clock==d.clock,stamp.warp==d.warp,stamp.x==d.x,stamp.z==d.z,
                  stamp.windowRevision==d.windowRevision else{throw CityFullTrafficError.stale}
            let count=query.quiet ? 0:(query.eco ? 5:10)
            let expected=visibleBursts.flatMap{b in (0..<count).map{(b.id,$0)}}
            guard paired.selection.rows.count==expected.count,
                  zip(paired.selection.rows,expected).allSatisfy({$0.0.id==$0.1.0 && $0.0.fragment==$0.1.1}) else{throw CityFullTrafficError.unavailableDebris}
        }else if trafficTerrain != nil && !query.quiet && !visibleBursts.isEmpty{
            // Unmodified body-only semantics: the original X41 guard
            // still rejects any original active non-quiet fragments.
            throw CityFullTrafficError.unavailableDebris
        }''')
s+='\n'+(q/'BodyDebrisAuthority.swift.txt').read_text()
p.write_text(s)
print('X43 body overlay',sha256(p.read_bytes()).hexdigest())
