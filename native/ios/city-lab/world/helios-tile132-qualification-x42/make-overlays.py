"""Disposable host-only scope-4 archive and marble response. No app edit."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
world=q.parent
out=Path(sys.argv[1])
assert out.is_dir()
# The caller first generates the independent exact source-locked X36 loader.
source=out/'CityTileArchiveX36.swift'
raw=source.read_bytes()
assert sha256(raw).hexdigest()=='cb0213a769d8c78d455bdfb9665e0afd383aaf8b7e3f4ba26dd906f55b0a011e'
s=raw.decode()
def change(old,new):
    global s
    assert s.count(old)==1,old
    s=s.replace(old,new,1)
change('    static let qualifiedHeliosX36IDs = [133,134,135,136,151,154,169,170,171,187,188,189,190]',
'''    static let qualifiedHeliosX36IDs = [133,134,135,136,151,154,169,170,171,187,188,189,190]
    static let qualifiedHelios132X42IDs = [132]+qualifiedHeliosX36IDs''')
# Only the already authenticated local window's owner may simplify the
# source hairpin branch for 132. Original phase on this tile is [120,240),
# original hairpin bounds are strictly within (-120,120), so for [120,180)
# the min is always phase-120, otherwise regular grid. No generic exception.
change('fileprivate static func admittedStreetDistance(_ x:Double,_ z:Double,canonicalX:Double)throws->Double{\n        guard abs(wrap(canonicalX+480))>=180 else',
'''fileprivate static func admittedStreetDistance(_ x:Double,_ z:Double,canonicalX:Double,ownerID:Int)throws->Double{
        guard abs(wrap(canonicalX+480))>=180 || ownerID==132 else''')
change('return try admittedStreetDistance(x,z,canonicalX:p.x)','return try admittedStreetDistance(x,z,canonicalX:p.x,ownerID:p.id)')
change('return try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x)','return try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x,ownerID:p.id)')
change('''    fileprivate func validate() throws {
        let f=CityTileGrid.finite
        guard ["tower","sceneProp","portal"].contains(kind),area==4,''',
'''    fileprivate func validate(allowMarble:Bool=false) throws {
        let f=CityTileGrid.finite
        let legacy=["tower","sceneProp","portal"].contains(kind) && area==4
        let marble=allowMarble && kind=="marble" && area==3 && (322...325).contains(serial) &&
            rail==nil && extensionMouth==nil && heliosPost==nil && marketCounter==nil && meetGate==nil
        guard legacy || marble,''')
change('''    fileprivate func validate() throws {
        let f=CityTileGrid.finite
        let kinds=["board","pot","palm","bollard","lamp","railing","bin","bench","signal","phone",''',
'''    fileprivate func validate(allowMarble:Bool=false) throws {
        let f=CityTileGrid.finite
        let kinds=["board","pot","palm","bollard","lamp","railing","bin","bench","signal","phone",''')
change('        guard kinds.contains(kind),f(x,-1080...1079.999999999)',
'''        let marbleShape=allowMarble && (kind=="urn" && [2243,2246,2252,2259,2262].contains(id) || kind=="timber" && id==9464)
        guard kinds.contains(kind) || marbleShape,f(x,-1080...1079.999999999)''')
change('queryRange==(kind=="railing" ? 5.31:5)','queryRange==((kind=="railing" || kind=="timber") ? 5.31:5)')
change('    case legacyFour,qualifiedWest,qualifiedHeliosX36','    case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42')
change('case .qualifiedHeliosX36:return CityTileGrid.qualifiedHeliosX36IDs}', 'case .qualifiedHeliosX36:return CityTileGrid.qualifiedHeliosX36IDs;case .qualifiedHelios132X42:return CityTileGrid.qualifiedHelios132X42IDs}')
for old,new in [(3,4),(67,71),(508,545)]:
    change(f'case .qualifiedHeliosX36:return {old}}}',f'case .qualifiedHeliosX36:return {old};case .qualifiedHelios132X42:return {new}}}')
change('fileprivate var payloadLimit:Int {self == .qualifiedHeliosX36 ? 277524:CityTileArchive.maxPayloadBytes}',
       'fileprivate var payloadLimit:Int {self == .qualifiedHelios132X42 ? 298858:self == .qualifiedHeliosX36 ? 277524:CityTileArchive.maxPayloadBytes}')
change('        let wire:Wire\n        do {wire=try JSONDecoder().decode(Wire.self,from:data)}',
'''        if scope == .qualifiedHelios132X42 {
            guard data.count==298858,CityArchiveDigest.hex(data)=="a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528" else{throw CityTileError.unsupportedSource}
        }
        let wire:Wire
        do {wire=try JSONDecoder().decode(Wire.self,from:data)}''')
change('for s in wire.staticRecords{try s.validate()}\n        for s in wire.streetRecords{try s.validate()}',
       'for s in wire.staticRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42)}\n        for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42)}')
change('Double(t.x)==x,Double(t.z)==z,t.region==4,t.seed==',
       'Double(t.x)==x,Double(t.z)==z,t.region==(t.id==132 ? 3:4),t.seed==')
change('''            if [169,187].contains(t.id) || (scope == .qualifiedHeliosX36 && !CityTileGrid.qualifiedWestIDs.contains(t.id)){
                guard nearby.allSatisfy({$0.kind=="tower" && !$0.requiresMouthSolver})else{throw CityTileError.invalidGeometry}
            }''',
'''            if t.id==132 {
                guard scope == .qualifiedHelios132X42,nearby.map(\\.serial)==[322,323,324,325],
                      nearby.allSatisfy({$0.kind=="marble" && !$0.requiresMouthSolver}) else{throw CityTileError.invalidGeometry}
            }else if [169,187].contains(t.id) || ((scope == .qualifiedHeliosX36 || scope == .qualifiedHelios132X42) && !CityTileGrid.qualifiedWestIDs.contains(t.id)){
                guard nearby.allSatisfy({$0.kind=="tower" && !$0.requiresMouthSolver})else{throw CityTileError.invalidGeometry}
            }''')
(out/'CityTileArchive.swift').write_text(s)
# The contact kernel already implements generic ordinary slab/volume and
# original untrimmed non-tower SAT; do not edit it. Wall *impulse* uses
# .21 in the older tower-only cohort. Mirror original kind-specific trim,
# but preserve rounded/multiple/tip/projection/flight refusals.
raw=(world/'vehicle-wall-response/CityGroundedWallResponse.swift').read_bytes()
assert sha256(raw).hexdigest()=='bdd7ffe6741047089de9581de9161236ca110d395975eb52bc3679f39d20d87e'
s=raw.decode()
change('            guard collider.kind=="tower",collider.rail==nil else{throw CityWallError.unsupportedCollider(id)}',
'''            let marble=archive.scope == .qualifiedHelios132X42 && tile==132 && collider.kind=="marble" && (322...325).contains(id)
            guard (collider.kind=="tower" || marble),collider.rail==nil else{throw CityWallError.unsupportedCollider(id)}''')
change('        let x=CityTileGrid.wrap(p.x-collider.x),z=CityTileGrid.wrap(p.z-collider.z),hw=collider.w*0.5+0.21,hd=collider.d*0.5+0.21',
'''        let trim=collider.kind=="tower" ? 0.21:0
        let x=CityTileGrid.wrap(p.x-collider.x),z=CityTileGrid.wrap(p.z-collider.z),hw=collider.w*0.5+trim,hd=collider.d*0.5+trim''')
(out/'CityGroundedWallResponse.swift').write_text(s)
print('X42 exact host overlays',*(sha256((out/f).read_bytes()).hexdigest() for f in ['CityTileArchive.swift','CityGroundedWallResponse.swift']))
