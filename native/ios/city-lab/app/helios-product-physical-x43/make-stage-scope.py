"""Generate exact prospective Stage/physics/binding sources, never edit prior owners.

Both the old 13 and new 14 scope remain explicit. This is a private
physical-only qualification path; expanded visual/product gates stay shut.
"""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
out=Path(sys.argv[1])
def load(path,pins):
    global s
    raw=Path(path).read_bytes()
    if isinstance(pins,str): pins=(pins,)
    if sha256(raw).hexdigest() not in pins:raise ValueError("unreviewed source "+str(path))
    s=raw.decode()
def change(old,new):
    global s
    if s.count(old)!=1:raise ValueError("missing or nonunique anchor: "+old[:100])
    s=s.replace(old,new,1)
def emit(name): (out/name).write_text(s)
# The X42 native physical owner allowed only 133 for the first route probe.
# Add exactly the two already qualified named starts; no general pose API.
load(out/'CityVehicleSession.swift','618579aa0b71cab813ac22f461a6f1b91c02e5af9e9a50c8fdc5de4d4c3bef88')
change('        if outer132 && start != .helios133 {throw CityTileError.unsupportedSource}',
       '        if outer132 && ![CitySessionStart.helios133,.helios134,.helios135].contains(start) {throw CityTileError.unsupportedSource}')
emit('CityVehicleSession.swift')

# Exact plain host and exact populated actual product Stage outputs of the
# X41 generator are both supported. Never replace the original Stage.
load(out/'CityPracticeStageX41.swift',('22a274dc54d616121c2dec4f425a4e56866b91ec369144233b3fddeb982e08cb',
                                     'ef17325d71a6f6908c3fb23e8c0c6d78ffdedee54d3ae9c0446210a5b578b554'))
change('            archive=try CityTileArchive(data:helios.terrain,scope:.qualifiedHeliosX36)',
'''            guard [.qualifiedHeliosX36,.qualifiedHelios132X42].contains(helios.scope) else{throw CityStageError.unsupportedScope}
            archive=try CityTileArchive(data:helios.terrain,scope:helios.scope)''')
change('''            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            case .helios133:initial=133 // actual fail-closed outer footprint negative
            #endif''','''            case .helios133:
                #if !HIGHWAY_CITY_STAGE_HOST_ONLY
                guard recovery.archive.scope == .qualifiedHelios132X42 else{throw CityStageError.unsupportedScope}
                #endif
                initial=133''')
change('''    case heliosNorthWest,heliosNorth
    fileprivate var start:CitySessionStart {self == .heliosNorthWest ? .helios134:.helios135}
    var sourceTileID:Int {self == .heliosNorthWest ? 134:135}''','''    case heliosOuterWest,heliosNorthWest,heliosNorth
    fileprivate var start:CitySessionStart {
        switch self{case .heliosOuterWest:return .helios133;case .heliosNorthWest:return .helios134;case .heliosNorth:return .helios135}
    }
    var sourceTileID:Int {
        switch self{case .heliosOuterWest:return 133;case .heliosNorthWest:return 134;case .heliosNorth:return 135}
    }''')
change('''struct CityHeliosProductAssets {
    let terrain,registry:Data
    let npcGround:CityTrafficOnlyTerrain
}''','''struct CityHeliosProductAssets {
    let terrain,registry:Data
    let npcGround:CityTrafficOnlyTerrain
    let scope:CityPhysicalArchiveScope
    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope = .qualifiedHeliosX36){
        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope
    }
}''')
# Named 133 is selectable only with the exact new scope. Preserve the
# previous host-only boundaryForHost raw .helios133 negative.
for owner in ('openHeliosPhysicalHost','openHeliosPhysicalProduct'):
    a='        let actual=try CityPracticeStage.'+owner+'(a,physical:physical,start:route.start'
    # host route and blocked-product host both use identical anchors.
    if s.count(a)!=(2 if owner.endswith('Host') else 1):raise ValueError(owner)
    s=s.replace(a,'        guard route != .heliosOuterWest || physical.scope == .qualifiedHelios132X42 else{throw Failure.invalidStage}\n'+a)
emit('CityPracticeStage.swift')

# The new binding is additive, not a rewrite or activation of the old
# X42 shell. It owns exactly the new package and its explicit scope.
old=q.parent/'helios-product-binding-x42'/'CityHeliosProductBindingX42.swift'
load(old,'b654582ea251729252bc15f2fd6e950eea506528cf4b4a6fa2663992dc401b91')
s=s.replace('X42','X43').replace('--highway-helios-x42','--highway-helios-x43')
change('        case "--highway-helios-x43-134":return .route(.heliosNorthWest)',
       '        case "--highway-helios-x43-133":return .route(.heliosOuterWest)\n        case "--highway-helios-x43-134":return .route(.heliosNorthWest)')
change('("terrain-helios-13.json",277524,"deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529")',
       '("terrain-helios-14.json",298858,"a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528")')
change('        var payloads:[Data]=[]',
'''        guard Set(try FileManager.default.contentsOfDirectory(atPath:root.path))==Set(leaves.map(\\.name)) else{throw Failure.invalidRoot}
        var payloads:[Data]=[]''')
change('return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc)',
       'return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:.qualifiedHelios132X42)')
for name in ['qualificationForHost','blockedProductForHost']:
    a='        try .init(CityHeliosProductSession.'+name+'(a,physical:physical,route:route,streamDigest:streamDigest,digest:digest))'
    change(a,'        guard physical.scope == .qualifiedHelios132X42 else{throw Failure.invalidStage}\n        return'+a[7:])
change('''    static func boundaryForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,
        streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductBindingX43{
        try .init(CityHeliosProductSession.boundaryForHost(a,physical:physical,streamDigest:streamDigest,digest:digest))
    }
''','')
emit('CityHeliosProductBindingX43.swift')
print('X43 Stage physical scope and separate blocked binder',*(sha256((out/f).read_bytes()).hexdigest() for f in ['CityVehicleSession.swift','CityPracticeStage.swift','CityHeliosProductBindingX43.swift']))
