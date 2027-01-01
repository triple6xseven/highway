#!/usr/bin/env python3
"""Share actual CityStreetResponse pure solver for host-only original pine proof, without changing production scope."""
import sys,hashlib,json
from pathlib import Path
graph,out=map(Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest()
files={p.name:sha(p.read_bytes())for p in graph.iterdir()}
assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
out.mkdir(parents=True,exist_ok=False)
s=(graph/'CityStreetResponse.swift').read_text()
a=s.index('    func candidate(_ input:CityStreetVehicleBody')
b=s.index('        var next=old,p=input,effects=[CityStreetEffect]()',a)
prefix=s[a:b]
assert '_=try window.tile(CityTileGrid.owner(input.support.x,input.support.z))' in prefix
guardPrefix=prefix[prefix.index('        try check(input)'):prefix.index('        // Even a stationary tick')]
suffix=s[b:s.index('\n}\n\n/// Test-only transactional lifecycle.',b)]
authorization=suffix[suffix.index('            // Source footprint was hit,'):suffix.index('            guard try knock(o,time,p.support,&next)')]
# Keep the entire exact production branch. Only extract as a private
# callback so host-only raw source proof can use the same heavy response.
old_auth=authorization.replace('            ','        ',1)
authlines=authorization.splitlines(keepends=True)
old_auth=''.join(line[4:] if line.startswith('    ')else line for line in authlines)
# Separate validation: original candidate still requires actual admitted
# height/collision window BEFORE any contact or maintenance.
prefix+='''        return try evaluate(input,history:old,time:time,dt:dt,
            candidateIDs:{try window.streetCandidateIDs(x:input.support.x,z:input.support.z)},
            collider:{archive.streetCollider($0)},authorize:{try authorizeExisting($0)})
    }
    private func authorizeExisting(_ o:CityStreetCollider)throws{
'''+old_auth+'''    }
    /// The original exact post-wheel arithmetic and history mutation;
    /// all production authority still belongs only to candidate/window.
    private func evaluate(_ input:CityStreetVehicleBody,history old:CityStreetHistory,time:Double,dt:Double,
                          candidateIDs:()throws->[Int],collider:(Int)->CityStreetCollider?,authorize:(CityStreetCollider)throws->Void)throws->CityStreetReceipt{
'''
suffix=suffix.replace('let x=p.support.x,z=p.support.z,ids=try window.streetCandidateIDs(x:x,z:z)','let x=p.support.x,z=p.support.z,ids=try candidateIDs()')
suffix=suffix.replace('guard let o=archive.streetCollider(id)else','guard let o=collider(id)else')
assert suffix.count(authorization)==1;suffix=suffix.replace(authorization,'            try authorize(o)\n')
host='''

    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_PINE_SOURCE_RESPONSE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Raw original pine response proof, never a CityTileWindow, lease,
    /// CityStreetPreparation or vehicle commit. Source-only record read
    /// validates the existing pinned pack each call. The actual guarded134
    /// archive must not own this center or its pine colliders. Any touched
    /// non-pine rejects this synthetic post-wheel fixture atomically.
    struct OriginalPineReceipt {
        let owner:Int,orderedCandidates:[Int]
        let receipt:CityStreetReceipt
    }
    func originalPineSourceCandidate(_ input:CityStreetVehicleBody,history old:CityStreetHistory,time:Double,
                                      dt:Double=CityStreetResponseKernel.dt,source:CityFullCollisionStore)throws->OriginalPineReceipt{
'''+guardPrefix+'''        guard archive.scope == .qualifiedAsterionObservedSouthX50,archive.scope.extraEnabled,
              archive.tileIDs==CityExpandedScopeSeal.observed134.ids,archive.matchedCollisionReceipt != nil,
              source.residentIDs.isEmpty else{throw CityStreetResponseError.unsupportedScope}
        let b=input.support,id=try CityTileGrid.owner(b.x,b.z)
        guard !archive.tileIDs.contains(id)else{throw CityStreetResponseError.unsupportedScope}
        let raw=try source.verifiedTile(id)
        guard raw.id==id,raw.staticRecords.map(\\.serial)==raw.staticNearby else{throw CityStreetResponseError.unsupportedScope}
        let view=CityCollisionSourceProjection(source:raw)
        let ids=try view.streetCandidates(x:b.x,z:b.z)
        guard raw.streetRecords.contains(where:{$0.kind == .pine})else{throw CityStreetResponseError.unsupportedScope}
        let value=try evaluate(input,history:old,time:time,dt:dt,candidateIDs:{ids},
            collider:{view.streetGeometry($0)},authorize:{o in
                guard o.kind=="pine",(6614...7944).contains(o.id),archive.streetCollider(o.id)==nil,
                      o.w==0.22,o.d==0.22,o.mass==97,o.sound=="wood",o.queryRange==5,
                      o.cs==1,o.sn==0,(6...16).contains(o.h),
                      o.yaw==nil,o.radius==nil,o.gx==nil,o.gz==nil,o.zone==nil,
                      o.seed==nil,o.delay==nil,o.across==nil,o.sibling==nil else{throw CityStreetResponseError.unsupportedSite(o.id)}
            })
        return .init(owner:id,orderedCandidates:ids,receipt:value)
    }
    #endif
'''
result=s[:a]+prefix+suffix+host+s[s.index('\n}\n\n/// Test-only transactional lifecycle.',b):]
(out/'CityStreetResponse.swift').write_text(result)
# Exact used DTOs only; actual source kernels tested unmodified except shared
# evaluator above. No alternate wall or support code invented.
wall=(graph/'CityGroundedWallResponse.swift').read_text()
cut=wall.index('/// Pure source response, shared by')
(out/'CityWallSourceProjection.swift').write_text(wall[:cut])
motion=(graph/'PassMotion.swift').read_text();i=motion.index('struct PassMotionProfile {');j=motion.index('\n}',i)+2
(out/'PassMotionProfileSourceProjection.swift').write_text('import Foundation\n'+motion[i:j]+'\n')
print('PINE_SOURCE_OVERLAY',[(p.name,sha(p.read_bytes()))for p in sorted(out.iterdir())])
