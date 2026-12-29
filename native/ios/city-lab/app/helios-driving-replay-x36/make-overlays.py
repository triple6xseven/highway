"""Private host graph, adds named source-travel starts and explicit guards, not an app edit."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
world=(q/'../../world').resolve()
out=Path(sys.argv[1])
def load(path,digest):
    raw=(world/path).read_bytes()
    assert sha256(raw).hexdigest()==digest,path+' drift'
    return raw.decode()
def change(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
def emit(name,s):
    with (out/name).open('x') as f:f.write(s)
starts=[133,134,135,136,151,154,190]
names=', '.join(f'helios{i}' for i in starts)
cases=', '.join(f'.helios{i}' for i in starts)
s=load('vehicle-session/CityVehicleSession.swift','f9cb13d8fb6c6caba40ce915168805e35d7586f8466c398ee8cf0d7f33dfab35')
s=change(s,'    case recoverArmedAcross,recoverTower','    case recoverArmedAcross,recoverTower\n    case '+names)
poses=[]
for i in starts:
    x=i%18*120-1020
    z=i//18*120-1020
    poses.append(f'        case .helios{i}:return ({x+(56 if x==180 else -56)},{z},0,0)')
s=change(s,'        case .orbital:return (archive.spawn.x,archive.spawn.z,archive.spawn.heading,0)','        case .orbital:return (archive.spawn.x,archive.spawn.z,archive.spawn.heading,0)\n'+'\n'.join(poses))
s=change(s,'    private let bridge:CityVehicleMotionBridge','    private let trafficGround:CityTrafficOnlyTerrain?\n    private let bridge:CityVehicleMotionBridge')
s=change(s,'recoverPolicy:CitySessionRecoverPolicy = .readOnly)throws{','recoverPolicy:CitySessionRecoverPolicy = .readOnly,trafficGround:CityTrafficOnlyTerrain?=nil)throws{')
s=change(s,'        switch start {\n        case .westNorthCross','''        let expanded = archive.scope == .qualifiedHeliosX36
        if expanded {
            // No generic pose setter/travel API; all source effects active.
            guard trafficGround != nil,referenceTrig == .node24LinuxX64,
                  capacity == 4,case .qualifiedTowerFaces=wallPolicy,
                  case .qualifiedLocalProps=streetPolicy,case .qualifiedLocal=trafficPolicy,
                  greenStartPolicy == .qualifiedLocalStock,checkpointPolicy == .qualifiedLocalStock,
                  recoverPolicy == .qualifiedLocalStock else{throw CityTileError.unsupportedSource}
            switch start{
            case '''+cases+''':break
            default:throw CityTileError.unsupportedSource
            }
        }else if trafficGround != nil {throw CityTileError.unsupportedSource}
        self.trafficGround=trafficGround
        switch start {
        case '''+cases+''':
            guard expanded else{throw CityTileError.unsupportedSource}
        case .westNorthCross''')
s=change(s,'            guard archive.scope == .qualifiedWest else{throw CityTrafficError.unsupportedScope}','            guard archive.scope == .qualifiedWest || expanded else{throw CityTrafficError.unsupportedScope}')
s=change(s,'            guard archive.scope == .qualifiedWest,trafficKernel != nil,wall != nil','            guard archive.scope == .qualifiedWest || expanded,trafficKernel != nil,wall != nil')
s=change(s,'warp:start == .orbital ? 0:1)','warp:start == .orbital ? 0:1,physicalScope:archive.scope)')
s=change(s,'clock:prepared.time,dt:dt,window:activeWindow)','clock:prepared.time,dt:dt,window:activeWindow,trafficGround:trafficGround)')
emit('CityVehicleSession.swift',s)
s=load('vehicle-green-start/CityGreenStart.swift','2727c24049fb2fd5f950572152dae44a5ee537155bf1e722ae73ce333e857e3c')
# Preserve the conservative local gate; bind the NEW named domain only
# from the owner's actual authenticated archive. Do not edit the junction
# table, clock, reward, source branch decisions or physical support.
s=change(s,'    private let warp:Int','    private let warp:Int\n    private let physicalScope:CityPhysicalArchiveScope')
s=change(s,'referenceTrig:PassReferenceTrig,warp:Int)throws{','referenceTrig:PassReferenceTrig,warp:Int,physicalScope:CityPhysicalArchiveScope = .qualifiedWest)throws{')
s=change(s,'(0...1).contains(warp) else','(0...1).contains(warp),physicalScope != .legacyFour else')
s=change(s,'        trig=referenceTrig;self.warp=warp','        trig=referenceTrig;self.warp=warp;self.physicalScope=physicalScope')
s=change(s,'private init(trig:PassReferenceTrig,warp:Int){self.trig=trig;self.warp=warp}','private init(trig:PassReferenceTrig,warp:Int,physicalScope:CityPhysicalArchiveScope){self.trig=trig;self.warp=warp;self.physicalScope=physicalScope}')
s=change(s,'return .init(trig:trig,warp:warp+1)','return .init(trig:trig,warp:warp+1,physicalScope:physicalScope)')
s=change(s,'CityTileGrid.qualifiedWestIDs.contains(try CityTileGrid.owner(p.x,p.z)),','(physicalScope == .qualifiedWest ? CityTileGrid.qualifiedWestIDs:CityTileGrid.qualifiedHeliosX36IDs).contains(try CityTileGrid.owner(p.x,p.z)),')
emit('CityGreenStart.swift',s)
# Existing exact source fidelity checks -- no tolerance changes.
s=load('vehicle-session/tests/CityVehicleSessionChecks.swift','f1afbbf10006d9f12a23004437c090a422e3268d566192f9702a5fd52912dc84')
assert s.count('@main struct CityVehicleSessionChecks')==1
emit('ReplayChecks.swift',s.split('@main struct CityVehicleSessionChecks')[0]+(q/'ReplayMain.swift.txt').read_text())
