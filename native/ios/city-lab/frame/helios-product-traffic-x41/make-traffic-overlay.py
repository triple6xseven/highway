"""X41 host/SDK overlay: typed same-source NPC terrain + exact live receipt.
No change to the original authority file or any active application target.
"""
from pathlib import Path
from hashlib import sha256
import sys
here=Path(__file__).resolve().parent
city=here.parent.parent
source=city/'world/vehicle-traffic-composed-metal/CityTrafficFullContextAuthority.swift'
raw=source.read_bytes()
assert sha256(raw).hexdigest()=='66176fa2af9eee923a58e9f9facd819dc3b301ac7aab1a2cad5cb5f2cf58a051'
out=Path(sys.argv[1]);s=raw.decode()
def change(a,b):
    global s
    if s.count(a)!=1:raise ValueError('X41 source seam drift: '+a[:120])
    s=s.replace(a,b)
change('enum CityFullTrafficError:Error {case source, stale, invalidQuery, invalidHistory, retired}',
       'enum CityFullTrafficError:Error {case source, stale, invalidQuery, invalidHistory, retired, unavailablePlayerWindow, unavailableDebris}')
change('struct Stamp:Equatable {let ticks:Int,clock:Double,warp:Int,x,z:Double}',
       'struct Stamp:Equatable {let ticks:Int,clock:Double,warp:Int,x,z:Double;let windowRevision:UInt64?}')
change('    private let heightField:Data','    private let heightField:Data?\n    private let trafficTerrain:CityTrafficOnlyTerrain?')
change('        heightField=resource.heightField\n        _=try live()\n    }','''        heightField=resource.heightField;trafficTerrain=nil
        _=try live()
    }
    /// The compact source-locked global base lattice is not a player world.
    /// One exact typed sampler for original moving center and four axles.
    /// Legacy visual-context callers retain their existing resource path.
    init(session:CityVehicleSession,registry:CityTrafficRegistry,trafficTerrain:CityTrafficOnlyTerrain)throws {
        self.session=session;self.lease=session.lease;self.registry=registry
        self.heightField=nil;self.trafficTerrain=trafficTerrain
        _=try live()
    }''')
change('        return (.init(ticks:n.ticks,clock:traffic.clock,warp:warp,x:p.x,z:p.z),traffic)','''        let revision:UInt64?
        if trafficTerrain != nil{
            guard let own=session.trafficWindowRevisionX41,
                  session.tileIDs.contains(try CityTileGrid.owner(p.x,p.z)) else{throw CityFullTrafficError.unavailablePlayerWindow}
            revision=own
        }else{revision=nil}
        return (.init(ticks:n.ticks,clock:traffic.clock,warp:warp,x:p.x,z:p.z,windowRevision:revision),traffic)''')
change('        var rows=[Row](),sedan=[SIMD4<Float>](),truck=[SIMD4<Float>](),sids=[Int](),tids=[Int](),counts=[Int](repeating:0,count:6)\n        try heightField.withUnsafeBytes { bytes in','''        // Source moving-body pass has no debris meshes yet. The original
        // renderer emits a full group for every active burst, not an
        // approximate visual or optional invisibility. Refuse the FULL
        // typed render capture unless original quiet mode suppresses them.
        if trafficTerrain != nil && !query.quiet &&
            history.bursts.contains(where:{b in time-b.at>=0 && time-b.at<=1.25}){
            throw CityFullTrafficError.unavailableDebris
        }
        var rows=[Row](),sedan=[SIMD4<Float>](),truck=[SIMD4<Float>](),sids=[Int](),tids=[Int](),counts=[Int](repeating:0,count:6)
        func collect(_ height:(Double,Double)throws->Double)throws {''')
change('let y=Self.elevation(bytes,x,z)','let y=try height(x,z)')
change('let a=Self.elevation(bytes,x-half,z+front),b=Self.elevation(bytes,x+half,z+front)','let a=try height(x-half,z+front),b=try height(x+half,z+front)')
change('let c=Self.elevation(bytes,x-half,z+rear),d=Self.elevation(bytes,x+half,z+rear)','let c=try height(x-half,z+rear),d=try height(x+half,z+rear)')
change('        let sequence=UUID()\n        let f=Frame','''        // Both readers are privately closed. No caller-supplied height
        // function, mutable cache, fabricated row or visual floor fallback.
        if let source=trafficTerrain{
            try collect{try source.baseElevation(x:$0,z:$1)}
        }else if let bytes=heightField{
            try bytes.withUnsafeBytes{raw in try collect{Self.elevation(raw,$0,$1)}}
        }else{throw CityFullTrafficError.source}
        let sequence=UUID()
        let f=Frame''')
out.write_text(s)
print('X41_TRAFFIC_OVERLAY',sha256(out.read_bytes()).hexdigest())
