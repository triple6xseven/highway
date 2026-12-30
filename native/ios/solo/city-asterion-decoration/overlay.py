"""One exact expanded source/render graph, original additional visual layers."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='cbda81b9e53b24e44a9d7379378d04531d3e95128a721505e994b219f205ce13'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'seam '+a);return s.replace(a,b,1)
def transform(out):
 need(len(out)==303 and digest(out)==BASE,'exact proven core')
 out=dict(out)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityPracticeStage.swift',[
 ('population:try population?.prepare(actual,snapshot:s),biomeAir:particles','population:try population?.prepare(actual,snapshot:s,air:particles),biomeAir:particles'),
 ('    let appearance:ZxcAppearanceSelectionOwner?\n    init(facades:', '    let appearance:ZxcAppearanceSelectionOwner?\n    let decoration:CityAsterionDecorationAssets?\n    init(facades:'),
 ('parked:CityParkedTrafficArchive?=nil,appearance:ZxcAppearanceSelectionOwner?=nil) {','parked:CityParkedTrafficArchive?=nil,appearance:ZxcAppearanceSelectionOwner?=nil,decoration:CityAsterionDecorationAssets?=nil) {'),
 ('self.palms=palms;self.parked=parked;self.appearance=appearance','self.palms=palms;self.parked=parked;self.appearance=appearance;self.decoration=decoration'),
 ('    let parked:CityParkedTrafficAuthority.Frame?\n    var productionAvailable','    let parked:CityParkedTrafficAuthority.Frame?\n    let decoration:CityAsterionDecorationFrame?\n    var productionAvailable'),
 ('    private let parked:CityParkedTrafficAuthority?,parkedRun:CityParkedTrafficAuthority.Run?','    private let parked:CityParkedTrafficAuthority?,parkedRun:CityParkedTrafficAuthority.Run?\n    private let decor:CityAsterionDecorationOwner?'),
 ('self.assets=assets;skyline=CitySkylineSelector(resource:assets.skyline)','self.assets=assets;skyline=CitySkylineSelector(resource:assets.skyline);decor=try assets.decoration.map{try CityAsterionDecorationOwner($0)}'),
 ('func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot)throws->CityAsterionPopulationFrame','func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?)throws->CityAsterionPopulationFrame'),
 ('return .init(facades:facades,skyline:distant,palms:palms,traffic:moving,parked:parkedFrame)','return .init(facades:facades,skyline:distant,palms:palms,traffic:moving,parked:parkedFrame,decoration:try decor?.prepare(camera,s:s,air:air))')])
 patch('CityAsterionParkedSort.swift',[
 ('mutating func order(selection:CityParkedTrafficSelection,clip:[SIMD4<Double>])throws->[Int] {','''mutating func order(selection:CityParkedTrafficSelection,clip:[SIMD4<Double>])throws->[Int] {
        CityParkedTrafficSortSource.sorted(try keys(selection:selection,clip:clip))
    }
    mutating func keys(selection:CityParkedTrafficSelection,clip:[SIMD4<Double>])throws->[CityParkedTrafficSortSource.Key] {'''),
 ('return CityParkedTrafficSortSource.sorted(keys)','return keys')])
 patch('CityParkedTrafficMetal.swift',[
 ('batches:[CityParkedTrafficSelection.Batch],order:[Int],sort:CityAsterionParkedSort','batches:[CityParkedTrafficSelection.Batch],order:[Int],sort:CityAsterionParkedSort\n        fileprivate let keys:[CityParkedTrafficSortSource.Key]'),
 ('let order=try sort.order(selection:f.selection,clip:p.scene.source.camera.view.glClip),batches=f.selection.batches','let keys=try sort.keys(selection:f.selection,clip:p.scene.source.camera.view.glClip),order=CityParkedTrafficSortSource.sorted(keys),batches=f.selection.batches'),
 ('vectors:words,batches:batches,order:order,sort:sort)','vectors:words,batches:batches,order:order,sort:sort,keys:keys)'),
 ('func encodeAsterion(_ encoder:MTLRenderCommandEncoder,plan:AsterionPrepared,source p:CityAsterionCorePacket,current:()->Bool)throws->Int {','''func railInsertionAsterion(_ p:AsterionPrepared,z:Double)throws->Int{
        try CityLandmarkRailSort.insertion(z:z,parked:p.keys)
    }
    func encodeAsterion(_ encoder:MTLRenderCommandEncoder,plan:AsterionPrepared,source p:CityAsterionCorePacket,current:()->Bool,railInsertion:Int?=nil,rail:()throws->Void={})throws->Int {'''),
 ('        if !plan.order.isEmpty {\n            encoder.setRenderPipelineState','''        guard railInsertion.map({(0...plan.order.count).contains($0)}) ?? true else{throw CityParkedTrafficError.source}
        func bind(){
            encoder.setRenderPipelineState'''),
 ('        var calls=0\n        for k in plan.order {\n            guard current() else{throw CityParkedTrafficError.stale}', '''        var calls=0
        if !plan.order.isEmpty{bind()}
        for (i,k) in plan.order.enumerated() {
            if railInsertion==i{try rail();bind()}
            guard current() else{throw CityParkedTrafficError.stale}'''),
 ('        guard current() else{throw CityParkedTrafficError.stale}\n        return calls','        if railInsertion==plan.order.count{try rail()}\n        guard current() else{throw CityParkedTrafficError.stale}\n        return calls')])
 patch('CityLandmarksMetal.swift',[
 ('    private func railDraw(_ words:', '''    func encodeAsterionRail(_ p:CityAsterionScenePacket,on e:MTLRenderCommandEncoder,current:()->Bool)throws->Int {
        guard current(),e.device===device,let d=p.source.population?.decoration else{throw CityHeliosLandmarkError.invalidView}
        if !d.rail.isEmpty{try railDraw(CityLandmarkDrawData.railWords(d.rail),uniform:p.source.camera.view.glClip.map{SIMD4<Float>($0)}+p.material.vectors,height:p.input.height,on:e)}
        guard current() else{throw CityHeliosLandmarkError.invalidView};return d.rail.count
    }
    func encodeAsterionRelics(_ p:CityAsterionScenePacket,on e:MTLRenderCommandEncoder,current:()->Bool)throws->Int {
        guard current(),e.device===device,let d=p.source.population?.decoration else{throw CityHeliosLandmarkError.invalidView}
        if !d.relic.isEmpty{try relicDraw(CityLandmarkDrawData.relicWords(d.relic),uniform:p.source.camera.view.glClip.map{SIMD4<Float>($0)}+p.material.vectors,on:e)}
        guard current() else{throw CityHeliosLandmarkError.invalidView};return d.relic.count
    }
    private func railDraw(_ words:''')])
 patch('CityBuildingsVisualMetal.swift',[
 ('    private let pack:CityBuildingsVisualPack','    private let dynamicPipeline:MTLRenderPipelineState?\n    private let pack:CityBuildingsVisualPack'),
 ('pipeline=try d.makeRenderPipelineState(descriptor:p);let ds=', '''pipeline=try d.makeRenderPipelineState(descriptor:p)
        if let dynamic=library.makeFunction(name:"cityAshleyDynamicFacadeVertex") {
            p.vertexFunction=dynamic;dynamicPipeline=try d.makeRenderPipelineState(descriptor:p)
        }else{dynamicPipeline=nil}
        let ds='''),
 ('        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)\n        let words=p.clip+p.material.vectors','''        let decor=p.source.population?.decoration
        if let decor {
            guard let dynamicPipeline,decor.matrices.count==124 else{throw CityBuildingsVisualError.stale}
            e.setRenderPipelineState(dynamicPipeline)
            decor.matrices.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
        }else{e.setRenderPipelineState(pipeline)}
        e.setDepthStencilState(depthState);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        let words=p.clip+p.material.vectors'''),
 ('            for r in row.runs {\n                e.drawIndexedPrimitives','            for r in (decor==nil ? row.runs:[row.start..<(row.start+row.count)]) {\n                e.drawIndexedPrimitives')])
 patch('CityX34SharedPassTransaction.swift',[
 ('relicDraw:(E)throws->Int={_ in throw CityX33SharedPassFailure.invalidCount})throws','relicDraw:(E)throws->Int={_ in throw CityX33SharedPassFailure.invalidCount},\n        airBefore:Int?=nil,airDraw:(E)throws->Int={_ in throw CityX33SharedPassFailure.invalidCount})throws'),
 ('        for layer in layers {\n            switch layer','''        if let airBefore{guard (0...layers.count).contains(airBefore) else{throw CityX33SharedPassFailure.invalidCount}}
        for (i,layer) in layers.enumerated() {
            if airBefore==i{_ = try draw({try airDraw(encoder)},exact:1)}
            switch layer'''),
 ('        return .init(opaque:counts,streetGlow:g','        if airBefore==layers.count{_ = try draw({try airDraw(encoder)},exact:1)}\n        return .init(opaque:counts,streetGlow:g')])
 patch('CityAsterionSceneMetal.swift',[
 ('var player=0,sky=0,palms=0,parked=0,optics=0','var player=0,sky=0,palms=0,parked=0,optics=0,rail=0,relic=0,building=0,air=0,dynamicIndices=0'),
 ('    private let core:CoreOwners?','''    struct DecorationAssets {
        let data:CityAsterionDecorationAssets,landmarkLibrary,glowLibrary,airLibrary:MTLLibrary
    }
    private struct DecorationOwners {
        let landmarks:CityLandmarksMetal,glow:CityBuildingGlowMetal,air:CityBiomeAirMetal
    }
    private let decoration:DecorationOwners?
    private let core:CoreOwners?'''),
 ('coreLibraries:CoreLibraries?=nil)throws {','coreLibraries:CoreLibraries?=nil,decorationAssets:DecorationAssets?=nil)throws {'),
 ('        if let assets=coreAssets,let libs=coreLibraries {','''        if let a=decorationAssets{
            guard coreAssets != nil,coreLibraries != nil else{throw CityHeliosRenderFailureX43.scope}
            decoration=try .init(landmarks:CityLandmarksMetal(device:d,assets:.init(data:a.data.landmarks,library:a.landmarkLibrary),facadeLibrary:facadeLibrary,shared:facade.shared),
                glow:CityBuildingGlowMetal(device:d,library:a.glowLibrary,pack:a.data.glow),air:CityBiomeAirMetal(device:d,library:a.airLibrary))
        }else{decoration=nil}
        if let assets=coreAssets,let libs=coreLibraries {'''),
 ('            let result=try CityX34SharedPassTransaction.encode','''            let decor=pop.decoration
            guard (decor==nil)==(decoration==nil) else{throw CityHeliosRenderFailureX43.scope}
            let glowPlan:CityBuildingGlowMetal.Prepared?,glowOrder:[CityBuildingGlowLayer]?,airPacket:CityBiomeAirDrawPacket?,insertion:Int?,airBefore:Int?
            if let d=decor,let owners=decoration{
                let view=p.source.camera.view
                let flatten:([SIMD4<Double>])->[Double]={$0.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
                let u=try CityBuildingGlowUniforms(eye:view.eye,reach:i.reach,view:flatten(view.view),glProjection:flatten(view.glProjection),resolution:.init(i.width,i.height))
                glowPlan=try owners.glow.prepare(selection:d.glow,uniforms:u)
                glowOrder=d.order.filter{$0 != .air}.compactMap{CityBuildingGlowLayer(rawValue:$0.rawValue)}
                airPacket=try p.source.biomeAir.map{try CityBiomeAirDrawPacket(sample:$0,view:view)}
                airBefore=d.order.firstIndex(of:.air)
                insertion=try d.railKey.map{try core.parked.railInsertionAsterion(parked,z:$0)}
            }else{glowPlan=nil;glowOrder=nil;airPacket=nil;insertion=nil;airBefore=nil}
            var rail=0,air=0
            let result=try CityX34SharedPassTransaction.encode'''),
 ('case .parked:return try core.parked.encodeAsterion(e,plan:parked,source:full,current:{current()})','''case .parked:return try core.parked.encodeAsterion(e,plan:parked,source:full,current:{current()},railInsertion:insertion,rail:{
                        guard let owners=self.decoration else{throw CityHeliosRenderFailureX43.scope}
                        rail=try owners.landmarks.encodeAsterionRail(p,on:e,current:{current()})
                    })'''),
 ('playerOptics:{e in try core.player.opticsAsterion(e,plan:vehicle,source:full,current:{current()})})','''playerOptics:{e in try core.player.opticsAsterion(e,plan:vehicle,source:full,current:{current()})},
                building:glowOrder.map{($0,decor!.glow.ids.count)},buildingGlow:{e in
                    guard let owners=self.decoration,let glowPlan else{throw CityHeliosRenderFailureX43.scope}
                    return try owners.glow.encode(glowPlan,on:e)
                },landmarks:decor.map{($0.rail.count,$0.relic.count)},railReceipt:{rail},relicDraw:{e in
                    guard let owners=self.decoration else{throw CityHeliosRenderFailureX43.scope}
                    return try owners.landmarks.encodeAsterionRelics(p,on:e,current:{current()})
                },airBefore:airBefore,airDraw:{e in
                    guard let owners=self.decoration,let airPacket else{throw CityHeliosRenderFailureX43.scope}
                    try owners.air.encode(e,packet:airPacket);air=airPacket.count;return 1
                })'''),
 ('count(.buildingsNear)+count(.buildingsFade)==p.expectedFacadeDraws,','count(.buildingsNear)+count(.buildingsFade)==(decor==nil ? p.expectedFacadeDraws:p.facadeRows.count),'),
 ('omittedDynamicIndices:p.omittedDynamicIndices,player:','omittedDynamicIndices:decor==nil ? p.omittedDynamicIndices:0,player:'),
 ('optics:result.playerOptics)','optics:result.playerOptics,rail:result.railInstances,relic:result.relicInstances,building:result.buildingPoints,air:air,dynamicIndices:decor==nil ? 0:p.omittedDynamicIndices)')])
 p=HERE/'CityAsterionDecoration.swift';out[p.name]=p.read_bytes()
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);need(not b.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in result.items():(b/n).write_bytes(v)
 print('ASHLEY_ASTERION_DECOR_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false')
