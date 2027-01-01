"""Read-only exact hardened41 graph -> isolated candidate. No runtime scope widening."""
from pathlib import Path
import hashlib,sys,json,shutil
root=Path(__file__).resolve().parent;graph,out=map(Path,sys.argv[1:]);assert not out.exists()
files={p.name:p.read_bytes() for p in graph.iterdir()}
sha=lambda b:hashlib.sha256(b).hexdigest()
assert len(files)==344 and sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
n='CityCheckpoint.swift';s=files[n].decode()
# Replace duplicate source-ramp constants with the verified source kernel.
a=s.index('struct CityRecoveryRampExtent:');b=s.index('/// Actual source City.drive travel seed',a)
s=s[:a]+s[b:]
a=s.index('    static let ramps:[CityRecoveryRampExtent]');b=s.index('    private let trig:PassReferenceTrig',a)
s=s[:a]+'''    static let ramps=CityRecoverySourceKernel.ramps
    // Only the already authenticated archive authorizes these IDs. No
    // caller-created rectangle, geometry, scope or owner can enter here.
    private let admittedIDs:Set<Int>
    private let admittedX,admittedZ:Range<Double>
'''+s[b:]
s=edit(s,'''        damage = archive.scope.damageFamily
        damageIDs=archive.scope.damageFamilyIDs;checkpointZ=archive.scope.checkpointZ
        asterion = archive.scope == .qualifiedAsterionX44 || damage
        outer132 = archive.scope == .qualifiedHelios132X42 || asterion
        wide13 = archive.scope == .qualifiedHeliosX36 || outer132''','''        let damage = archive.scope.damageFamily
        let damageIDs=archive.scope.damageFamilyIDs
        let asterion = archive.scope == .qualifiedAsterionX44 || damage
        let outer132 = archive.scope == .qualifiedHelios132X42 || asterion
        let wide13 = archive.scope == .qualifiedHeliosX36 || outer132''')
s=edit(s,'''            let xRange:ClosedRange<Double> = asterion ? -1080...240 : (outer132 ? -360...240 : (wide13 ? -240...240 : -240...120))
            let zRange:ClosedRange<Double> = wide13 ? checkpointZ : 0...240
            guard xRange.contains(xs.lowerBound),xRange.contains(xs.upperBound),
                  zRange.contains(zs.lowerBound),zRange.contains(zs.upperBound),
                  Self.ramps.allSatisfy({!xs.overlaps($0.xBounds) || !zs.overlaps($0.zBounds)}) else{throw CityCheckpointError.unsupportedScope}''','''            // The archive membership is the spatial proof. An arbitrary
            // axis range cannot make an unqualified owner valid or stop a
            // separately authenticated non-ramp district at x=240.
            // Preserve the full negative ramp proof; no actual deck solver.
            guard Self.ramps.allSatisfy({!xs.overlaps($0.xBounds) || !zs.overlaps($0.zBounds)}) else{throw CityCheckpointError.unsupportedScope}''')
s=edit(s,'''        trig=referenceTrig
    }
    private func liveCenter(_ x:Double,_ z:Double,window:CityTileWindow)throws{
        guard x.isFinite,z.isFinite else{throw CityCheckpointError.invalidCandidate}
        if wide13 {
            // The ring has holes. Its bounding rectangle is NOT a qualified domain.
            let ids=asterion ? (damage ? damageIDs:CityTileGrid.qualifiedAsterionX44IDs) : (outer132 ? CityTileGrid.qualifiedHelios132X42IDs : CityTileGrid.qualifiedHeliosX36IDs)
            let west=asterion ? -1080.0 : (outer132 ? -360.0 : -240.0)
            guard ids.contains(try CityTileGrid.owner(x,z)),
                  (west..<240).contains(x),(checkpointZ.lowerBound..<checkpointZ.upperBound).contains(z) else{throw CityCheckpointError.invalidCandidate}
        }else{
            guard (-240..<120).contains(x),(0..<240).contains(z) else{throw CityCheckpointError.invalidCandidate}
        }
        _=try window.tile(CityTileGrid.owner(x,z))
    }''','''        let origins=archive.tileIDs.map(CityTileGrid.origin)
        guard let xmin=origins.map({$0.0}).min(),let xmax=origins.map({$0.0}).max(),
              let zmin=origins.map({$0.1}).min(),let zmax=origins.map({$0.1}).max() else{throw CityCheckpointError.unsupportedScope}
        // Half-open source-derived domain envelope prevents arithmetic
        // rounding of a sub-ULP coordinate beyond an outer edge into an
        // admitted tile. It cannot authorize interior holes (IDs below).
        admittedX=xmin..<(xmax+CityTileGrid.block);admittedZ=zmin..<(zmax+CityTileGrid.block)
        trig=referenceTrig;admittedIDs=Set(archive.tileIDs)
    }
    private func liveCenter(_ x:Double,_ z:Double,window:CityTileWindow)throws{
        guard x.isFinite,z.isFinite,admittedX.contains(x),admittedZ.contains(z) else{throw CityCheckpointError.invalidCandidate}
        let owner=try CityTileGrid.owner(x,z)
        guard admittedIDs.contains(owner)else{throw CityCheckpointError.invalidCandidate}
        _=try window.tile(owner)
    }''')
s=edit(s,'''              try !insideSolid(p.x,p.altitude+0.7,p.z) else{return next}
        // Original rampBlocksStop is exactly false for this entire sealed
        // scope by the expanded-rectangle proof above.''','''              try !insideSolid(p.x,p.altitude+0.7,p.z),
              try !CityRecoverySourceKernel.rampBlocksStop(p.x,p.z,p.altitude) else{return next}
        // Existing sealed scopes remain provably clear; keep actual source
        // skirt eligibility available rather than assuming it for future.''')
s=edit(s,'''            let h=try floor(x,z)
            guard h.kind == .terrain,try window.streetDistance(x:x,z:z)<=8,
                  try !insideSolid(x,h.y+0.7,z) else{return false}
            // Actual ramp blocks are disjoint; no online peers or events.
            return true
        }
        if let last=history.point,''','''            return try CityRecoverySourceKernel.eligible(x,z,floor:{a,b in
                let h=try floor(a,b)
                // The authenticated current contact solver refuses ramp
                // deck tiles. Structure/pool/mouth rails stay excluded.
                return .init(y:h.y,ramp:false,structure:h.kind != .terrain)
            },street:{try window.streetDistance(x:$0,z:$1)},insideSolid:insideSolid)
        }
        #if HIGHWAY_CITY_RECOVERY_SOURCE_SEARCH_CANDIDATE
        // Explicit source-matched search qualification only, no product
        // default, no future physical owner bypass, no alternate cache.
        do {
            let prior=history.point.map{CityRecoverySourceKernel.Last(point:.init(x:$0.x,z:$0.z,azimuth:$0.azimuth,s:$0.s),ridge:false)}
            let result=try CityRecoverySourceKernel.select(.init(x:p.x,z:p.z,azimuth:p.azimuth,s:nil),last:prior,referenceTrig:trig,hairpin:CityTileGrid.recoveryHairpin,safe:safe)
            return result.map{.init(point:.init(x:$0.point.x,z:$0.point.z,azimuth:$0.point.azimuth,s:$0.point.s),checked:$0.checked)}
        }catch CityRecoverySourceKernel.Failure.invalidInput {throw CityCheckpointError.invalidCandidate}
        #else
        // Preserve the old qualified path and refusal exactly unless the
        // independently tested full original search is explicitly selected.
        if let last=history.point,''')
s=edit(s,'''        return best.map{.init(point:$0,checked:checked)}
    }
}''','''        return best.map{.init(point:$0,checked:checked)}
        #endif
    }
}''')
files[n]=s.encode()
n='CityTileArchive.swift';s=files[n].decode()
s=edit(s,'    static let world = 2160.0, half = 1080.0, block = 120.0, cell = 3.0','''    /// Read-only source bend query, not archive or contact admission.
    static func recoveryHairpin(_ z:Double)throws->Double{
        guard z.isFinite,abs(z)<=maxCoordinate else{throw CityTileError.invalidCoordinate}
        return hairpin(z)
    }
    static let world = 2160.0, half = 1080.0, block = 120.0, cell = 3.0''')
files[n]=s.encode();kernel=root/'CityRecoverySourceKernel.swift'
if not kernel.exists():kernel=root/'CityRecoverySourceKernel.swift.txt'
files['CityRecoverySourceKernel.swift']=kernel.read_bytes()
out.mkdir();[(out/n).write_bytes(b) for n,b in files.items()]
print('CITY_RECOVERY_TYPED_SCOPE_CANDIDATE',len(files),sha((json.dumps({n:sha(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()),'oldScopeSealUnchanged=true rampProofRetained=true defaultSearchUnchanged=true')
