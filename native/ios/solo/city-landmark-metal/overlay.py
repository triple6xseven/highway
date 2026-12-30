"""Optional actual Stage graph, built after the City glow candidate. No release."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='e49b65aa6418cc38b6d15fb033af18440be21f931a3e477b6555606250a5f31e'
PINS={
'CityX34SharedPassTransaction.swift':'8d2ebe921a8a87ac4cbae8a6bcab0685b53c898d02b5a2ab567e9c7ad055094e',
'CityStageAdvancedMetalResources.swift':'0f77d400d5fb3cf77f8e3a4922cf46c7a47fb2d6c93315eda4a6849143d19323',
'CityPracticeStage.swift':'e18f8b8fe11ec80a32b779d55ccff10727cad7d34bfd8af546f4a22953ed22ac',
'CityX34PopulationMetalResources.swift':'126decb9f0bb779203c820298168ba02c374e5de9324cc432d6fd6353db731c7',
'CityParkedTrafficMetal.swift':'6eb523fbb367537ae954b96737a545f65b0354c81a022940bf1e8b30b4044c67'}
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'owner seam drift '+a)
 return s.replace(a,b,1)
def transaction(s):
 s=edit(s,'    let buildingPoints:Int','    let buildingPoints:Int\n    let railInstances,relicInstances:Int')
 s=edit(s,'buildingGlow:(E)throws->Int={_ in throw CityX33SharedPassFailure.invalidCount})','buildingGlow:(E)throws->Int={_ in throw CityX33SharedPassFailure.invalidCount},\n        landmarks:(rail:Int,relic:Int)?=nil,railReceipt:()->Int={0},relicDraw:(E)throws->Int={_ in throw CityX33SharedPassFailure.invalidCount})')
 s=edit(s,'        try check();try preflight();try check()','''        if let landmarks {
            guard (0...72).contains(landmarks.rail),(0...70).contains(landmarks.relic) else{throw CityX33SharedPassFailure.invalidCount}
        }
        try check();try preflight();try check()''')
 s=edit(s,'        for layer in CityX34OpaqueLayer.allCases {','''        var rail=0,relic=0
        for layer in CityX34OpaqueLayer.allCases {
            if layer == .terrainInner,let landmarks {
                // Relic MeshBasicMaterial order zero after moving traffic
                // and before the original terrain inner order one.
                relic=try draw({try relicDraw(encoder)},exact:landmarks.relic)
            }''')
 s=edit(s,'            counts.append(try draw({try opaque(layer,encoder)},exact:exact))','''            counts.append(try draw({try opaque(layer,encoder)},exact:exact))
            if layer == .parked,let landmarks {
                // Rail shares the parked facade sort family. The actual
                // renderer inserts it BETWEEN the appropriate parked batches.
                rail=try draw({railReceipt()},exact:landmarks.rail)
            }''')
 return edit(s,'buildingPoints:b,glowOrder:layers','buildingPoints:b,railInstances:rail,relicInstances:relic,glowOrder:layers')
def parked(s):
 s=edit(s,'    /// The coordinator owns viewport/scissor, clear, order, exact validated','''    func railInsertion(_ v:Validated,z:Double,clip:[SIMD4<Double>])throws->Int{
        _=try check(v.plan,command:v.command,descriptor:v.descriptor)
        let keys=try CityParkedTrafficSortSource.keys(glClipColumns:clip,selection:v.plan.source.frame.selection)
        guard CityParkedTrafficSortSource.sorted(keys)==v.plan.drawOrder else{throw CityParkedTrafficError.stale}
        return try CityLandmarkRailSort.insertion(z:z,parked:keys)
    }
    /// The coordinator owns viewport/scissor, clear, order, exact validated''')
 s=edit(s,'validated v:Validated,current:@MainActor ()->Bool)throws->Receipt {','validated v:Validated,current:@MainActor ()->Bool,railInsertion:Int?=nil,rail:()throws->Void={})throws->Receipt {')
 s=edit(s,'        // Consume once before any commands;','''        guard railInsertion.map({(0...order.count).contains($0)}) ?? true else{throw CityParkedTrafficError.source}
        func insertRail()throws {
            guard current(),p.isCurrent(),v.plan.orderOwner.matches(v.plan.ordering) else{throw CityParkedTrafficError.stale}
            try rail()
            guard current(),p.isCurrent(),v.plan.orderOwner.matches(v.plan.ordering) else{throw CityParkedTrafficError.stale}
        }
        // Consume once before any commands;''')
 s=edit(s,'        if batches.allSatisfy({$0.ids.isEmpty}) {','        if batches.allSatisfy({$0.ids.isEmpty}) {\n            if railInsertion==0{try insertRail()}')
 start=s.index('        encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth);')
 end=s.index('            let b=batches[k]',start)
 old=s[start:end]
 need(old.endswith('        for k in order {\n'),'parked encode loop drift')
 binding=old.removesuffix('        for k in order {\n')
 s=s[:start]+'''        func bindParked(){
'''+binding+'''        }
        bindParked()
        for (i,k) in order.enumerated() {
            if railInsertion==i{try insertRail();bindParked()}
'''+s[end:]
 return edit(s,'        guard current(),p.isCurrent(),v.plan.orderOwner.matches(v.plan.ordering) else{throw CityParkedTrafficError.stale}\n        return .init(ids:batches.map(\\.ids),drawOrder:order,indices:total','        if railInsertion==order.count{try insertRail()}\n        guard current(),p.isCurrent(),v.plan.orderOwner.matches(v.plan.ordering) else{throw CityParkedTrafficError.stale}\n        return .init(ids:batches.map(\\.ids),drawOrder:order,indices:total')
def population(s):
 s=edit(s,'    private let buildingsPack:CityBuildingsVisualPack','    var sharedFacade:CityBuildingsSharedFacadeTextures {buildings.shared}\n    private let buildingsPack:CityBuildingsVisualPack')
 s=edit(s,'    func encode(_ layer:CityX34OpaqueLayer,','''    func railInsertion(_ p:Prepared,z:Double,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool)throws->Int{
        guard current(),p.stamp==accepted.stamp else{throw Failure.stale}
        return try parked.railInsertion(p.parked,z:z,clip:accepted.glClipColumns)
    }
    func encode(_ layer:CityX34OpaqueLayer,''')
 s=edit(s,'accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool)throws->Int {\n        guard current(),plan.stamp','accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,railInsertion:Int?=nil,rail:(MTLRenderCommandEncoder)throws->Void={_ in})throws->Int {\n        guard current(),plan.stamp')
 return edit(s,'parked.encode(encoder,validated:plan.parked,current:current).drawCalls','parked.encode(encoder,validated:plan.parked,current:current,railInsertion:railInsertion,rail:{try rail(encoder)}).drawCalls')
def resources(s):
 s=edit(s,'    private let buildingGlow:CityBuildingGlowFrameMetal?','    private let buildingGlow:CityBuildingGlowFrameMetal?\n    private let landmarks:CityLandmarksMetal?')
 s=edit(s,'buildingGlow:CityBuildingGlowFrameMetal?=nil)throws {','buildingGlow:CityBuildingGlowFrameMetal?=nil,landmarks:CityLandmarksMetal?=nil)throws {')
 s=edit(s,'self.buildingGlow=buildingGlow','self.buildingGlow=buildingGlow;self.landmarks=landmarks')
 s=edit(s,'            let building=glow.map{(order:$0.order,count:$0.count)}','''            let building=glow.map{(order:$0.order,count:$0.count)}
            let landmark=try self.landmarks?.prepare(accepted:accepted,current:current,command:command)
            let railInsertion:Int?
            if let key=landmark?.railKey{railInsertion=try self.population.railInsertion(populated,z:key,accepted:accepted,current:current)}else{railInsertion=nil}
            var railDrawn=0''')
 s=edit(s,'                if let owner=self.buildingGlow,let glow {try owner.validate(glow,accepted:accepted,current:current,command:command)}','''                if let owner=self.buildingGlow,let glow {try owner.validate(glow,accepted:accepted,current:current,command:command)}
                if let owner=self.landmarks,let landmark{try owner.validate(landmark,accepted:accepted,current:current,command:command)}''')
 s=edit(s,'                case .parked,.buildingsNear,.palms,.buildingsFade,.skyline:','''                case .parked:
                    return try self.population.encode(layer,e,plan:populated,accepted:accepted,current:current,railInsertion:railInsertion,rail:{ e in
                        guard let owner=self.landmarks,let landmark else{throw Failure.stale}
                        railDrawn=try owner.encodeRail(landmark,e,accepted:accepted,current:current,command:command)
                    })
                case .buildingsNear,.palms,.buildingsFade,.skyline:''')
 return edit(s,'return try owner.encode(glow,on:e,accepted:accepted,current:current,command:command)\n            })','''return try owner.encode(glow,on:e,accepted:accepted,current:current,command:command)
            },landmarks:landmark.map{(rail:$0.railInstances,relic:$0.relicInstances)},railReceipt:{railDrawn},relicDraw:{e in
                guard let owner=self.landmarks,let landmark else{throw Failure.stale}
                return try owner.encodeRelics(landmark,e,accepted:accepted,current:current,command:command)
            })''')
def stage(s):
 s=edit(s,'buildingGlowAssets:CityBuildingGlowFrameMetal.Assets?=nil,','buildingGlowAssets:CityBuildingGlowFrameMetal.Assets?=nil,landmarkAssets:CityLandmarksMetal.Assets?=nil,')
 return edit(s,'buildingGlow:try buildingGlowAssets.map{try CityBuildingGlowFrameMetal(device:device,assets:$0)})','''buildingGlow:try buildingGlowAssets.map{try CityBuildingGlowFrameMetal(device:device,assets:$0)},
                              landmarks:try landmarkAssets.map{try CityLandmarksMetal(device:device,assets:$0,facadeLibrary:populationLibraries.buildings,shared:population.sharedFacade)})''')
def transform(files):
 need(len(files)==289 and digest(files)==BASE,'exact glow candidate required')
 out=dict(files)
 for n,f in [('CityX34SharedPassTransaction.swift',transaction),('CityStageAdvancedMetalResources.swift',resources),('CityPracticeStage.swift',stage),('CityX34PopulationMetalResources.swift',population),('CityParkedTrafficMetal.swift',parked)]:
  need(sha(files[n])==PINS[n],n+' drift');out[n]=f(files[n].decode()).encode()
 for n in ('CityLandmarkDrawData.swift','CityLandmarksMetal.swift'):
  need(n not in out,'duplicate source');out[n]=(HERE/n).read_bytes()
 return out
if __name__=='__main__':
 source,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists() and source not in out.parents,'fresh candidate')
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()};need(len(files)==len(list(source.iterdir())),'nonregular source')
 result=transform(files);out.mkdir()
 for n,b in result.items():(out/n).write_bytes(b)
 print('ASHLEY_CITY_LANDMARK_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false',flush=True)
