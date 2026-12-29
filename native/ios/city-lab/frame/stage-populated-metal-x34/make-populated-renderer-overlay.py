"""Generate one populated shared renderer from exact X33 owner, no duplicate
terrain/street or legacy GPU instances. Does not modify tracked source."""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'stage-advanced-metal-x33/CityStageAdvancedMetalResources.swift'
PIN='e76f38c44744a097e6b1a138d12a20ce11209c4955236898fdaad181d2a4081e'
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('exact X33 seam drift '+a[:120])
    return s.replace(a,b)
def main():
    if len(sys.argv)!=2:raise ValueError('fresh disposable Swift output required')
    d=Path(sys.argv[1]);b=OLD.read_bytes()
    if d.exists() or d.resolve()==OLD.resolve() or hashlib.sha256(b).hexdigest()!=PIN:raise ValueError('source/target drift')
    s=b.decode()
    s=replace(s,'    private let order:CityX33TransparentOrderOwner','    private let order:CityX33TransparentOrderOwner\n    private let population:CityX34PopulationMetalResources')
    s=replace(s,'resources:CityComposedVisualResources,player:NativeCityVehicleDraw,sky:CityAdvancedSkyMetal,order:CityX33TransparentOrderOwner)throws {',
      '''resources:CityComposedVisualResources,player:NativeCityVehicleDraw,sky:CityAdvancedSkyMetal,order:CityX33TransparentOrderOwner,
         terrainOwner:CityTerrainContextMetal,streetOwner:CityStreetDrawMetal,population:CityX34PopulationMetalResources)throws {''')
    s=replace(s,'        self.player=player;self.sky=sky;self.order=order\n        terrain=try CityTerrainContextMetal(queue:queue,library:terrainLibrary,mesh:resources.terrain)',
      '''        self.player=player;self.sky=sky;self.order=order;self.population=population
        guard try terrainOwner.materialTextures().device===d,streetOwner.sharedAdvertMetal.texture.device===d else{throw Failure.incompatibleTarget}
        terrain=terrainOwner''')
    s=replace(s,'        street=try CityStreetDrawMetal(device:d,library:streetLibrary,mesh:resources.street,atlas:resources.adverts)','        street=streetOwner')
    s=replace(s,'throws->CityX33SharedPassCounts?','throws->CityX34SharedPassCounts?')
    start=s.index('            let counts=try CityX33SharedPassTransaction.encode')
    end=s.index('            guard current(),command.status == .notEnqueued',start)
    s=s[:start]+'''            let populated=try self.population.prepare(accepted:accepted,current:current,command:command,descriptor:pass,color:color,depth:depth)
            let counts=try CityX34SharedPassTransaction.encode(current:{current()},preflight:{
                try self.terrain.validateComposed(terrainPlan,color:color,depth:depth)
                try self.traffic.validate(command:command,descriptor:pass,plan:trafficPlan)
                try self.street.validate(color:color,depth:depth,plan:streetPlan)
                try self.player.validateAdvanced(playerPlan,current:current,command:command,descriptor:pass)
                try self.sky.validate(skyPlan,accepted:accepted,color:color,depth:depth,current:current)
                try self.population.validate(populated,accepted:accepted,current:current,command:command,descriptor:pass,color:color,depth:depth)
            },transparentOrder:transparentOrder,open:{
                guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.allocation}
                e.setViewport(MTLViewport(originX:0,originY:0,width:Double(input.width),height:Double(input.height),znear:0,zfar:1))
                e.setScissorRect(MTLScissorRect(x:0,y:0,width:input.width,height:input.height));return e
            },close:{$0.endEncoding()},opaque:{layer,e in
                switch layer {
                case .playerOpaque:return try self.player.encodeAdvancedOpaque(e,prepared:playerPlan,current:current)
                case .streetOpaque:return try self.street.encodeOpaque(e,plan:streetPlan)
                case .movingTraffic:return try self.traffic.encode(e,descriptor:pass,plan:trafficPlan).drawCalls
                case .terrainInner,.terrainOuter:
                    return try self.terrain.encodeComposedLane(terrainPlan,outer:layer == .terrainOuter,encoder:e,color:color,depth:depth)
                case .sky:return try self.sky.encode(skyPlan,accepted:accepted,encoder:e,color:color,depth:depth,current:current)
                case .parked,.buildingsNear,.palms,.buildingsFade,.skyline:
                    return try self.population.encode(layer,e,plan:populated,accepted:accepted,current:current)
                }
            },streetGlow:{e in
                try self.street.encodeGlow(e,plan:streetPlan)
            },playerOptics:{e in
                try self.player.encodeAdvancedOptics(e,prepared:playerPlan,current:current)
            })
'''+s[end:]
    d.write_text(s);print(d.name,hashlib.sha256(d.read_bytes()).hexdigest())
if __name__=='__main__':main()
