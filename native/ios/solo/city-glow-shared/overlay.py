"""Authenticated optional source integration, never change the working product graph."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='d2f6dbdd572a70ad56d2fd91333b13143027e403d9ecd57ea8785453b34de61a'
PINS={
 'CityX34SharedPassTransaction.swift':'5a67a507d6ba5801de58a06bcb9333f95b8ac653dd043d4a1543867d1c8a102e',
 'CityStageAdvancedMetalResources.swift':'84b077bbb74bfcfa79bf4b2ef1a17a73250e5e3acab30b1c5e8b915a11ea4614',
 'CityPracticeStage.swift':'273d4bdd436c978a4a448e338ae33800c0761f22f105beb0d28e2b49b0dd60aa',
}
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'owner seam drift '+a)
 return s.replace(a,b,1)
def transaction(s):
 s=edit(s,'    let streetGlow,playerOptics:Int','    let streetGlow,playerOptics:Int\n    let buildingPoints:Int\n    let glowOrder:[CityBuildingGlowLayer]')
 s=edit(s,'opaque:(CityX34OpaqueLayer,E)throws->Int,streetGlow:(E)throws->Int,playerOptics:(E)throws->Int)throws->CityX34SharedPassCounts {','opaque:(CityX34OpaqueLayer,E)throws->Int,streetGlow:(E)throws->Int,playerOptics:(E)throws->Int,\n        building: (order:[CityBuildingGlowLayer], count:Int)?=nil, buildingGlow:(E)throws->Int={_ in throw CityX33SharedPassFailure.invalidCount})throws->CityX34SharedPassCounts {')
 s=edit(s,'        try check();try preflight();try check()','''        if let building {
            try CityBuildingGlowOrder.validate(building.order,legacy:transparentOrder)
            guard (0...CityBuildingGlowPack.count).contains(building.count) else{throw CityX33SharedPassFailure.invalidCount}
        }
        try check();try preflight();try check()''')
 s=edit(s,'''        let g:Int,o:Int
        switch transparentOrder {
        case .glowThenOptics:
            g=try draw({try streetGlow(encoder)});o=try draw({try playerOptics(encoder)},exact:1)
        case .opticsThenGlow:
            o=try draw({try playerOptics(encoder)},exact:1);g=try draw({try streetGlow(encoder)})
        }
        return .init(opaque:counts,streetGlow:g,playerOptics:o)''','''        var g=0,o=0,b=0
        let layers=building?.order ?? (transparentOrder == .glowThenOptics ? [.street,.optics] : [.optics,.street])
        for layer in layers {
            switch layer {
            case .street:g=try draw({try streetGlow(encoder)})
            case .optics:o=try draw({try playerOptics(encoder)},exact:1)
            case .building:
                guard let building else{throw CityX33SharedPassFailure.invalidCount}
                b=try draw({try buildingGlow(encoder)},exact:building.count)
            }
        }
        return .init(opaque:counts,streetGlow:g,playerOptics:o,buildingPoints:b,glowOrder:layers)''')
 return s
def resources(s):
 s=edit(s,'    private let population:CityX34PopulationMetalResources','    private let population:CityX34PopulationMetalResources\n    private let buildingGlow:CityBuildingGlowFrameMetal?')
 s=edit(s,'streetOwner:CityStreetDrawMetal,population:CityX34PopulationMetalResources)throws {','streetOwner:CityStreetDrawMetal,population:CityX34PopulationMetalResources,buildingGlow:CityBuildingGlowFrameMetal?=nil)throws {')
 s=edit(s,'self.order=order;self.population=population','self.order=order;self.population=population;self.buildingGlow=buildingGlow')
 s=edit(s,'            let counts=try CityX34SharedPassTransaction.encode','''            let glow=try self.buildingGlow?.prepare(accepted:accepted,legacy:transparentOrder,current:current,command:command)
            let building=glow.map{(order:$0.order,count:$0.count)}
            let counts=try CityX34SharedPassTransaction.encode''')
 s=edit(s,'                try self.population.validate(populated,accepted:accepted,current:current,command:command,descriptor:pass,color:color,depth:depth)','''                try self.population.validate(populated,accepted:accepted,current:current,command:command,descriptor:pass,color:color,depth:depth)
                if let owner=self.buildingGlow,let glow {try owner.validate(glow,accepted:accepted,current:current,command:command)}''')
 s=edit(s,'try self.player.encodeAdvancedOptics(e,prepared:playerPlan,current:current)\n            })','try self.player.encodeAdvancedOptics(e,prepared:playerPlan,current:current)\n            },building:building,buildingGlow:{e in\n                guard let owner=self.buildingGlow,let glow else{throw Failure.stale}\n                return try owner.encode(glow,on:e,accepted:accepted,current:current,command:command)\n            })')
 return s
def stage(s):
 s=edit(s,'populationAssets:CityX34PopulationAssets,populationLibraries:CityX34PopulationLibraries,\n             completion:', 'populationAssets:CityX34PopulationAssets,populationLibraries:CityX34PopulationLibraries,\n             buildingGlowAssets:CityBuildingGlowFrameMetal.Assets?=nil,\n             completion:')
 return edit(s,'terrainOwner:terrainOwner,streetOwner:streetOwner,population:population)','terrainOwner:terrainOwner,streetOwner:streetOwner,population:population,\n                              buildingGlow:try buildingGlowAssets.map{try CityBuildingGlowFrameMetal(device:device,assets:$0)})')
def transform(files,owner):
 need(len(files)==286 and digest(files)==BASE,'exact orbit-qualified 286-source graph required')
 out=dict(files)
 for name,fn in [('CityX34SharedPassTransaction.swift',transaction),('CityStageAdvancedMetalResources.swift',resources),('CityPracticeStage.swift',stage)]:
  need(sha(files[name])==PINS[name],'owner drift '+name);out[name]=fn(files[name].decode()).encode()
 for name in ['CityBuildingGlowOrder.swift','CityBuildingGlowFrameMetal.swift','CityBuildingGlowMetal.swift']:
  need(name not in files,'duplicate source');p=HERE/name if name!='CityBuildingGlowMetal.swift' else owner/'native/ios/city-lab/frame/helios-product-glow-x42'/name
  out[name]=p.read_bytes()
  if name=='CityBuildingGlowMetal.swift':need(sha(out[name])==METAL_PIN,'original Metal source drift')
 return out
METAL_PIN='ee1ed27f68ffb3ea8ebeb237df835e25067773dff5bd4366fb840612dc810393'
if __name__=='__main__':
 source,owner,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists() and source not in out.parents and owner not in out.parents,'fresh isolated candidate required')
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()};need(len(files)==len(list(source.iterdir())),'nonregular source')
 result=transform(files,owner);out.mkdir()
 for n,b in result.items():(out/n).write_bytes(b)
 print('ASHLEY_CITY_GLOW_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false',flush=True)
