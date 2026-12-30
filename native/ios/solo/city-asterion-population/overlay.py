import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='4b71ea9cbd29f63f51e30b2d9d6ffc9ce172d417d3fc10a5f3ff1cb49d733af8'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'source seam '+a);return s.replace(a,b,1)
def pinned(p,h):
 b=p.read_bytes();need(sha(b)==h,'exact pin '+str(p));return b
def facade(s):
 s=edit(s,'enum Lane:Equatable {case base,extra}','enum Lane:Equatable {case base,extra,asterion}')
 s=edit(s,'    let extra:Data','    let extra:Data\n    let asterion:Data?')
 s=edit(s,'private init(base:CityBuildingsVisualPack,extra:Data,residents:[Resident?])','private init(base:CityBuildingsVisualPack,extra:Data,residents:[Resident?],asterion:Data?=nil)')
 s=edit(s,'self.base=base;self.extra=extra;self.residents=residents','self.base=base;self.extra=extra;self.residents=residents;self.asterion=asterion')
 return s+'\n'+(HERE/'FacadeExpansion.swift.txt').read_text()
def plan(s):
 s=edit(s,'clip:[SIMD4<Double>])throws{','clip:[SIMD4<Double>],asterion:Bool=false)throws{')
 s=edit(s,'        let x=input.x,z=input.z,p=input.eye,reach=input.reach','        let x=input.x,z=input.z,p=input.eye,reach=input.reach\n        let owner=try CityTileGrid.owner(x,z)')
 return edit(s,'CityHeliosFacadeSupplement.expandedIDs.contains(Int(floor((x+1080)/120))+18*Int(floor((z+1080)/120))),','(asterion ? (pack.asterion != nil && CityTileGrid.qualifiedAsterionX44IDs.contains(owner)) : CityHeliosFacadeSupplement.expandedIDs.contains(Int(floor((x+1080)/120))+18*Int(floor((z+1080)/120)))),')
def palms(s):
 s=edit(s,'archive.scope == .qualifiedWest,archive.tileIDs==CityTileGrid.qualifiedWestIDs,\n              archive.streetCount==236','((archive.scope == .qualifiedWest && archive.tileIDs==CityTileGrid.qualifiedWestIDs && archive.streetCount==236) ||\n               (archive.scope == .qualifiedAsterionX44 && archive.tileIDs==CityTileGrid.qualifiedAsterionX44IDs && archive.streetCount==1340))')
 return edit(s,'let expectedPhysical:Set<Int>=[6559,6562,6564,6567,6570,6574,6597,6600,6602,6605,6608,6612]','let expectedPhysical:Set<Int>=archive.scope == .qualifiedAsterionX44 ? [6559,6561,6562,6564,6567,6570,6574,6597,6599,6600,6602,6604,6605,6607,6608,6612,6613] : [6559,6562,6564,6567,6570,6574,6597,6600,6602,6605,6608,6612]')
def stage(s):
 s=edit(s,'    let palette:CityAsterionSourcePalette.Value\n    let materialWords','    let palette:CityAsterionSourcePalette.Value\n    let population:CityAsterionPopulationFrame?\n    let materialWords')
 s=edit(s,'        let poseRun:CityAdvancedVehiclePoseBinding.Run\n        var receipt:CityAsterionSourceFrame?','        let poseRun:CityAdvancedVehiclePoseBinding.Run\n        let population:CityAsterionPopulationOwner?\n        var receipt:CityAsterionSourceFrame?')
 s=edit(s,'terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld)throws{','terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld,population:CityAsterionPopulationOwner?)throws{')
 s=edit(s,'self.run=run;self.pose=pose;self.terrain=terrain','self.run=run;self.pose=pose;self.terrain=terrain;self.population=population')
 s=edit(s,'func retire(){receipt=nil;try? camera.retire();try? pose.retire()}','func retire(){receipt=nil;population?.retire();try? camera.retire();try? pose.retire()}')
 s=edit(s,'return .init(owner:id,interval:i,camera:actual,palette:palette,materialWords:words,terrain:bins)','return .init(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s),materialWords:words,terrain:bins)')
 # only the actual new route, not old X43
 s=edit(s,'func openAsterionSource(run request:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool{','func openAsterionSource(run request:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{')
 s=edit(s,'asterionFrameSource=try AsterionFrameSource(run:request,pose:pose,terrain:terrain,world:world);','asterionFrameSource=try AsterionFrameSource(run:request,pose:pose,terrain:terrain,world:world);') if False else s
 s=edit(s,'        asterionFrameSource=try AsterionFrameSource(run:request,pose:pose,terrain:terrain,world:world)','''        guard let physical=recoveryResources else{throw CityHeliosRenderFailureX43.scope}
        let owner=try population.map{try CityAsterionPopulationOwner(assets:$0,session:session,registry:physical.registry,terrain:terrain)}
        asterionFrameSource=try AsterionFrameSource(run:request,pose:pose,terrain:terrain,world:world,population:owner)''')
 s=edit(s,'              receipt.camera.pose.physicalOwner==ObjectIdentifier(session) else{return false}\n        return (try? source.camera.withAccepted(receipt.camera,{_ in true}))==true\n    }\n}\nextension CityHeliosProductSession {\n    func openAsterionSource','''              receipt.camera.pose.physicalOwner==ObjectIdentifier(session) else{return false}
        if let frame=receipt.population{guard source.population?.current(frame)==true else{return false}}
        return (try? source.camera.withAccepted(receipt.camera,{_ in true}))==true
    }
}
extension CityHeliosProductSession {
    func openAsterionSource''')
 s=edit(s,'func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool{','func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{')
 s=edit(s,'return try stage.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles)','return try stage.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:population)')
 return s+'\n'+(HERE/'PopulationOwner.swift.txt').read_text()
def binding(s):
 s=edit(s,'func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {','func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool {')
 return edit(s,'try session.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles)','try session.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:population)')
if __name__=='__main__':
 src,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists(),'fresh output required')
 files={p.name:p.read_bytes() for p in src.iterdir()};need(len(files)==296 and digest(files)==BASE,'exact prior source frame graph')
 for n,fn in [('CityHeliosFacadeSupplement.swift',facade),('CityHeliosFacadeHostPlan.swift',plan),('CityAdvancedPalmCatalogue.swift',palms),('CityPracticeStage.swift',stage),('CityHeliosProductBindingX44.swift',binding)]:files[n]=fn(files[n].decode()).encode()
 out.mkdir()
 for n,b in files.items():(out/n).write_bytes(b)
 print('ASHLEY_ASTERION_POPULATION_GRAPH_PASS inputs=296 graphSHA='+digest(files)+' activation=false',flush=True)
