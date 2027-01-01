"""Private host adapter, not production edits. It uses exact existing
CityContactOwner.bodyOverlap and CityGroundedWallResponseKernel.apply.
The existing candidate/owner/lease authority and response remain unchanged.
"""
from pathlib import Path
import sys,hashlib
g,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=False)
def exact(name,sha):
 b=(g/name).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,name
 return b.decode()
s=exact('CityContact.swift','26981ea2102fc6b8bb7420eb5cb845cad90dc6d7783cd3010d2b631b32cee5d5')
idx=s.index('    private struct Rounded {')
s=s[:idx]+'''    /// Test-only exact source rectangle. The legacy window is borrowed
    /// solely because the actual existing bodyOverlap takes a window for
    /// optional rail; these source-locked records have no rail. This is
    /// not a gameplay query or new source owner capability.
    func northRectComponentProbe(_ r:CityNorthRectSource,x:Double,z:Double,altitude:Double,azimuth:Double,lease:CityTileLease)throws->CityStockWallContact? {
        let w=try live(lease)
        try validAltitude(altitude)
        guard azimuth.isFinite,(-Double.pi...Double.pi).contains(azimuth) else{throw CityContactError.invalidInput}
        return try bodyOverlap(r.hostRectProjection,x,z,altitude,azimuth,w)
    }
'''+s[idx:]
s+='''

// Host-only projection for existing pure bodyOverlap and impulse. The raw
// source record retains flags, owner and exact words in CityNorthRectSource;
// no CityStaticCollider DTO is substituted into a live archive.
extension CityNorthRectSource {
    var hostRectProjection:CityStaticCollider {
        let b=record
        return .init(serial:b.serial,kind:b.kind.rawValue,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,h:b.h,top:b.top,area:b.area,
                     extensionMouth:nil,heliosPost:nil,marketCounter:nil,meetGate:b.meetGate,rail:nil,tapeBeachShelter:nil,shelterId:nil)
    }
}
'''
(out/'CityContact.swift').write_text(s)
s=exact('CityGroundedWallResponse.swift','b9dd1a698649fcf17908a216123ae000dc2bf7a91e085f6f8f1518a076596277')
idx=s.index('    private func apply(')
s=s[:idx]+'''    /// Test-only exact one-record source face. No new candidate/lease
    /// selection; original rounded, trip, flight and actual live owner
    /// guards remain unchanged. No arbitrary geometry input is accepted.
    func northRectComponentProbe(_ old:CityWallState,rect:CityNorthRectSource,geometry:CityContactOwner,lease:CityTileLease)throws->(CityWallState,CityWallStrike?) {
        try validate(old,previousY:old.body.altitude)
        let b=old.body
        guard let hit=try geometry.northRectComponentProbe(rect,x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,lease:lease)else{return (old,nil)}
        guard hit.shape == .faceSAT else{throw CityWallError.unsupportedRounded(rect.rule.serial)}
        var next=old
        let strike=try apply(&next,hit:hit,collider:rect.hostRectProjection)
        return (next,strike)
    }
'''+s[idx:]
(out/'CityGroundedWallResponse.swift').write_text(s)
s=exact('CityFacadeDynamic.swift','b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6')
error=s[s.index('enum CityFacadeDynamicError'):s.index('struct CityFacadeMatrix')]
shade=s[s.index('    struct Shade {'):s.index('    struct Tag:')]
(out/'HostFacade.swift').write_text('import Foundation\n'+error+'enum CityFacadeDynamic {\n'+shade+'}\n')
