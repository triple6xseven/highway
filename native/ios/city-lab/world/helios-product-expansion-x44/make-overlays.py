"""Generate exact Asterion 37 source-only physics, without touching prior owners."""
from pathlib import Path
from hashlib import sha256
import struct,json,sys
q=Path(__file__).resolve().parent
out=Path(sys.argv[1])
raw=(q/'terrain-asterion-36.json').read_bytes()
assert len(raw)==722350 and sha256(raw).hexdigest()=='d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055'
wire=json.loads(raw);ids=[t['id'] for t in wire['tiles']]
asterion=[t['id'] for t in wire['tiles'] if t['region']==3]
static=[r['serial'] for r in wire['staticRecords'] if r['area']==3]
urn=[r['id'] for r in wire['streetRecords'] if r['kind']=='urn'];timber=[r['id'] for r in wire['streetRecords'] if r['kind']=='timber']
def array(a):return '['+','.join(map(str,a))+']'
def load(name,pin):
    global s
    raw=(out/name).read_bytes()
    assert sha256(raw).hexdigest()==pin,name
    s=raw.decode()
def change(old,new):
    global s
    assert s.count(old)==1,old
    s=s.replace(old,new,1)
def emit(name): (out/name).write_text(s)
load('CityTileArchive.swift','1de6d0291a759f251843001aa865eaedfc1da42a868841da65cefa6078a78ea1')
bends=(q/'bends-f32.bin').read_bytes()
assert len(bends)==2880 and sha256(bends).hexdigest()=='2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8'
words=struct.unpack('<720I',bends)
# Only an authenticated resident new source region tile can call the true
# hairpin branch; the static public four tile API remains unchanged.
change('    static let qualifiedHelios132X42IDs = [132]+qualifiedHeliosX36IDs',
'''    static let qualifiedHelios132X42IDs = [132]+qualifiedHeliosX36IDs
    static let qualifiedAsterionX44IDs = '''+array(ids)+'''
    static let asterionOwnerIDs = '''+array(asterion)+'''
    static let asterionStaticIDs = '''+array(static)+'''
    private static let asterionBendWords:[UInt32] = [
'''+',\n'.join('        '+','.join('0x%08x'%w for w in words[j:j+12]) for j in range(0,len(words),12))+'''
    ]
    private static func hairpin(_ z:Double)->Double{
        let v=(wrap(z)+half)/cell,j=Int(floor(v))
        let a=Double(Float(bitPattern:asterionBendWords[j%720])),b=Double(Float(bitPattern:asterionBendWords[(j+1)%720]))
        return a+(b-a)*(v-Double(j))
    }''')
change('''        guard abs(wrap(canonicalX+480))>=180 || ownerID==132 else{throw CityTileError.unavailableTile}
        return min(abs(x-block*floor(x/block+0.5)),abs(z-block*floor(z/block+0.5)))''',
'''        let phase=wrap(x+480)
        if abs(phase)<180 && asterionOwnerIDs.contains(ownerID) && ownerID != 132{
            let dx=min(abs(phase-hairpin(z)),abs(abs(phase)-120))
            return min(dx,abs(z-block*floor(z/block+0.5)))
        }
        guard abs(wrap(canonicalX+480))>=180 || ownerID==132 else{throw CityTileError.unavailableTile}
        return min(abs(x-block*floor(x/block+0.5)),abs(z-block*floor(z/block+0.5)))''')
# Keep old schema gates intact; exact added serials represent only source
# ordinary boxes (marble, column, sceneProp), not any special shape.
change('''    fileprivate func validate(allowMarble:Bool=false) throws {
        let f=CityTileGrid.finite
        let legacy''','''    fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false) throws {
        let f=CityTileGrid.finite
        let legacy''')
change('''        guard legacy || marble,''','''        let ordinary=allowAsterion && area==3 && ["marble","column","sceneProp"].contains(kind) &&
            CityTileGrid.asterionStaticIDs.contains(serial) && rail==nil && extensionMouth==nil && heliosPost==nil && marketCounter==nil && meetGate==nil
        guard legacy || marble || ordinary,''')
change('''    fileprivate func validate(allowMarble:Bool=false) throws {
        let f=CityTileGrid.finite
        let kinds''','''    fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false) throws {
        let f=CityTileGrid.finite
        let kinds''')
change('''        guard kinds.contains(kind) || marbleShape,f(x,-1080...1079.999999999)''','''        let asterionShape=allowAsterion && (kind=="urn" && '''+array(urn)+'''.contains(id) || kind=="timber" && '''+array(timber)+'''.contains(id))
        guard kinds.contains(kind) || marbleShape || asterionShape,f(x,-1080...1079.999999999)''')
change('    case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42','    case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44')
for old,new in [('CityTileGrid.qualifiedHelios132X42IDs','CityTileGrid.qualifiedAsterionX44IDs'),(4,5),(71,142),(545,1340)]:
    change(f'case .qualifiedHelios132X42:return {old}}}',f'case .qualifiedHelios132X42:return {old};case .qualifiedAsterionX44:return {new}}}')
change('fileprivate var payloadLimit:Int {self == .qualifiedHelios132X42 ? 298858:',
       'fileprivate var payloadLimit:Int {self == .qualifiedAsterionX44 ? 722350:self == .qualifiedHelios132X42 ? 298858:')
change('        let wire:Wire\n        do {wire=try JSONDecoder().decode(Wire.self,from:data)}',
'''        if scope == .qualifiedAsterionX44 {
            guard data.count==722350,CityArchiveDigest.hex(data)=="d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055" else{throw CityTileError.unsupportedSource}
        }
        let wire:Wire
        do {wire=try JSONDecoder().decode(Wire.self,from:data)}''')
change('for s in wire.staticRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42)}\n        for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42)}',
       'for s in wire.staticRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44)}\n        for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44)}')
change('''Double(t.z)==z,t.region==(t.id==132 ? 3:4),t.seed==(cx+660)/120+12*(cz+660)/120,t.floorRamps.isEmpty,''',
'''Double(t.z)==z,t.region==(CityTileGrid.asterionOwnerIDs.contains(t.id) ? 3:4),
                  t.seed==(max(abs(cx),abs(cz))<720 ? (cx+660)/120+12*(cz+660)/120:144+Double(t.id)),t.floorRamps.isEmpty,''')
change('''            if t.id==132 {
                guard scope == .qualifiedHelios132X42,nearby.map(\\.serial)==[322,323,324,325],
                      nearby.allSatisfy({$0.kind=="marble" && !$0.requiresMouthSolver}) else{throw CityTileError.invalidGeometry}
            }else if [169,187].contains(t.id) || ((scope == .qualifiedHeliosX36 || scope == .qualifiedHelios132X42) && !CityTileGrid.qualifiedWestIDs.contains(t.id)){''',
'''            if scope == .qualifiedAsterionX44 && CityTileGrid.asterionOwnerIDs.contains(t.id) {
                guard nearby.allSatisfy({$0.area==3 && ["marble","column","sceneProp"].contains($0.kind) &&
                    CityTileGrid.asterionStaticIDs.contains($0.serial) && !$0.requiresMouthSolver}) else{throw CityTileError.invalidGeometry}
            }else if t.id==132 {
                guard scope == .qualifiedHelios132X42,nearby.map(\\.serial)==[322,323,324,325],
                      nearby.allSatisfy({$0.kind=="marble" && !$0.requiresMouthSolver}) else{throw CityTileError.invalidGeometry}
            }else if [169,187].contains(t.id) || ((scope == .qualifiedHeliosX36 || scope == .qualifiedHelios132X42 || scope == .qualifiedAsterionX44) && !CityTileGrid.qualifiedWestIDs.contains(t.id)){''')
emit('CityTileArchive.swift')
load('CityGroundedWallResponse.swift','0b9d7dc0d4fe865c454bffd2bca348484b53b17234d15efe5ceffe15a0f5272a')
change('''            guard (collider.kind=="tower" || marble),collider.rail==nil else{throw CityWallError.unsupportedCollider(id)}''',
'''            let ordinary=archive.scope == .qualifiedAsterionX44 && CityTileGrid.asterionOwnerIDs.contains(tile) && collider.area==3 &&
                CityTileGrid.asterionStaticIDs.contains(id) && ["marble","column","sceneProp"].contains(collider.kind)
            guard (collider.kind=="tower" || marble || ordinary),collider.rail==nil else{throw CityWallError.unsupportedCollider(id)}''')
emit('CityGroundedWallResponse.swift')
print('X44 physical overlays',*(sha256((out/f).read_bytes()).hexdigest() for f in ['CityTileArchive.swift','CityGroundedWallResponse.swift']))
