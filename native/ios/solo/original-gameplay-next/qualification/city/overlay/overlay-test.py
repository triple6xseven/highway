#!/usr/bin/env python3
"""Insertion-only actual aggregate Apple offscreen test seams, exact current root 432, private 144 only. No product activation."""
from pathlib import Path
import hashlib,json,sys
sha=lambda x:hashlib.sha256(x).hexdigest();canon=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
FLAG='HIGHWAY_CITY_NORTH_CORRIDOR_144_PRIVATE_SCENE_TEST && HIGHWAY_CITY_AGGREGATE_WET_OFFSCREEN_QUALIFICATION && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_WET_WHALE_SOURCE_INTEGRATION_TEST'
def rep(s,a,b):assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b)
def conditional(s):return f'        #if {FLAG}\n'+s+'        #endif\n'
def main(base,out):
 g={p.name:sha(p.read_bytes()) for p in base.iterdir()};expected=json.loads(Path(__file__).with_name('TestAnchorSHA.json').read_text());assert len(expected)==8 and all(g.get(k)==v for k,v in expected.items()),'stale actual test owner anchors';assert not out.exists();out.mkdir()
 n='CityTileArchive.swift';s=base.joinpath(n).read_text();s=rep(s,'    static var asterionSceneIDs:[Int] {\n','    static var asterionSceneIDs:[Int] {\n'+conditional('        // Private real Stage offscreen qualification, never the product domain/flag.\n        if CityPhysicalArchiveScope.qualifiedAsterionObservedNorthCorridorX53.extraEnabled{return CityExpandedScopeSeal.observedNorthCorridor144.ids}\n'));(out/n).write_text(s)
 n='CityReefShoal.swift';s=base.joinpath(n).read_text();s=rep(s,'    private var pendingReopen=false,broken=false','    private var pendingReopen=false,broken=false\n'+conditional('        var aggregateLatest:CityOriginalReefFaunaFrame?{broken ? nil:last}\n').rstrip());(out/n).write_text(s)
 n='CityPracticeStage.swift';s=base.joinpath(n).read_text();s+='\n#if '+FLAG+'''
extension CityPracticeStage {
    func aggregateFaunaWitness(run request:CityStageRun)->CityOriginalReefFaunaFrame? {
        guard live(request),let source=asterionFrameSource,source.run==request,let f=source.faunaMotion.aggregateLatest, f.physicalOwner==ObjectIdentifier(session),f.tick==session.snapshot.ticks else{return nil}
        return f
    }
}
extension CityHeliosProductSession {
    static func qualifyAggregateWetOffscreen(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain)throws->CityHeliosProductSession {
        guard domain == .observedNorthCorridor144,domain.available,physical.scope==domain.scope,physical.matchedCollisionReceipt != nil,CityExpandedWorldDomain.product == .observed136,CityTileGrid.asterionSceneIDs==domain.tileIDs else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    // Actual old source-only physical refusal lanes do not open the 144
    // renderer, request a drawable or change the product selector.
    static func qualifyAggregateNorthNegative(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain)throws->CityHeliosProductSession {
        guard [.observed136,.observedNorthReef137].contains(domain),domain.available,physical.scope==domain.scope,physical.matchedCollisionReceipt != nil,CityExpandedWorldDomain.product == .observed136 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    func advanceAggregateWet(seconds:Double,run captured:CityStageRun,raw:PassAssistCommand)->CityStageAdvance? {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable,otherwiseEligible,input.currentLease==captured else{return nil}
        let result=stage.advance(seconds:seconds,run:captured,sampleInput:{raw})
        // Preserve the actual product input adapter's refusal lifecycle.
        // The old positive-only command harness never needed this branch.
        if stage.readout.phase != .running || result==nil{clearRun()}
        return result
    }
    func observeAggregateWet(run captured:CityStageRun,width:Int,height:Int)throws->CityOriginalReefFaunaFrame? {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable,try stage.observeDrawableInterval(run:captured,width:width,height:height) else{return nil}
        return stage.aggregateFaunaWitness(run:captured)
    }
    func aggregateFaunaWitness(run captured:CityStageRun)->CityOriginalReefFaunaFrame? {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return nil};return stage.aggregateFaunaWitness(run:captured)
    }
}
#endif
''';(out/n).write_text(s)
 n='CityOriginalReefFaunaMetal.swift';s=base.joinpath(n).read_text();s=rep(s,'        let order:[CityOriginalReefMinusFiveOrder.Kind]\n','        let order:[CityOriginalReefMinusFiveOrder.Kind]\n'+conditional('        fileprivate var aggregateSemantic:WhaleSemanticCapture.Prepared?=nil\n'))
 s=rep(s,'    private var sort=CityOriginalReefMinusFiveOrder(),checkpoint:CityReefShoalPack.Sphere??','''    private var sort=CityOriginalReefMinusFiveOrder(),checkpoint:CityReefShoalPack.Sphere??
'''+conditional('''    private var aggregateProbe:WhaleSemanticCapture?,aggregateReplay=false
    private var aggregatePrepared:WhaleSemanticCapture.Prepared?,aggregateTrace:[String:Any]?
    func configureAggregate(resources:CityOriginalReefFaunaResources,library:MTLLibrary)throws {
        guard aggregateProbe==nil else{throw CityReefShoalError.scope};aggregateProbe=try .init(device:device,semanticLibrary:library,asset:resources.whale)
    }
    func setAggregateReplay(_ value:Bool){aggregateReplay=value;aggregatePrepared=nil;aggregateTrace=nil}
    func aggregateTraceSnapshot()->[String:Any]?{aggregateTrace}
    func aggregateReadback()throws->WhaleSemanticCapture.Readback? {
        guard let aggregatePrepared,let aggregateProbe else{return nil};return try aggregateProbe.readback(aggregatePrepared)
    }
    func encodeAggregateIsolated(_ e:MTLRenderCommandEncoder,tag:Bool,control:WhaleSemanticCapture.IsolatedControl)throws {
        guard let aggregatePrepared,let aggregateProbe else{return}
        if tag{try aggregateProbe.encodeIsolatedTag(e,prepared:aggregatePrepared,replay:aggregateReplay,control:control)}
        else{guard control == .normal else{throw CityReefShoalError.scope};try aggregateProbe.encodeIsolatedIndexed(e,prepared:aggregatePrepared,replay:aggregateReplay)}
    }
''').rstrip())
 s=rep(s,'            return .init(source:scene.source.sourceID,camera:scene.source.camera.id,tick:scene.source.tick,command:command,fish:r,uniform:u,matrices:matrices,whale:w,nextOrder:order,order:keys)','''            var prepared=Prepared(source:scene.source.sourceID,camera:scene.source.camera.id,tick:scene.source.tick,command:command,fish:r,uniform:u,matrices:matrices,whale:w,nextOrder:order,order:keys)
'''+conditional('''            guard let aggregateProbe else{throw CityReefShoalError.scope}
            prepared.aggregateSemantic=try aggregateProbe.encodeCapture(w,scene:scene,command:command,current:current);aggregatePrepared=prepared.aggregateSemantic
            func name(_ k:CityOriginalReefMinusFiveOrder.Kind)->String{switch k{case .far:return "far";case .whale:return "whale";case .shoal:return "shoal"}}
            let farBytes=wraith.far.withActiveBytes{Data($0)},whaleBytes=w.source.words.withUnsafeBytes{Data($0)},fishBytes=matrices.map{Data(bytes:$0.contents(),count:$0.length)} ?? Data()
            aggregateTrace=["minusFiveOrder":keys.map(name),"farCount":wraith.far.count,"whaleCount":w.source.instances,"shoalCount":r.count,"farWords":farBytes.base64EncodedString(),"whaleWords":whaleBytes.base64EncodedString(),"shoalWords":fishBytes.base64EncodedString()]
''')+'''            return prepared''')
 s=rep(s,'        try check(p,scene:scene,command:command,current:current);let n=try whale.encode(e,plan:p.whale,color:color,depth:depth);try check(p,scene:scene,command:command,current:current);guard n==p.expectedWhale else{throw CityReefShoalError.scope};return n','''        try check(p,scene:scene,command:command,current:current)
        let n:Int
'''+conditional('''        if aggregateReplay {
            guard let probe=aggregateProbe,let semantic=p.aggregateSemantic else{throw CityReefShoalError.scope};n=try probe.encodeReplay(e,prepared:semantic,scene:scene,current:current)
            try check(p,scene:scene,command:command,current:current);guard n==p.expectedWhale else{throw CityReefShoalError.scope};return n
        }
''')+'''        n=try whale.encode(e,plan:p.whale,color:color,depth:depth);try check(p,scene:scene,command:command,current:current);guard n==p.expectedWhale else{throw CityReefShoalError.scope};return n''');(out/n).write_text(s)
 n='CityOriginalReefEffectsMetal.swift';s=base.joinpath(n).read_text();s=rep(s,'    private var fauna:CityOriginalReefFaunaMetal?','    private var fauna:CityOriginalReefFaunaMetal?\n'+conditional('''    func configureAggregate(resources:CityOriginalReefFaunaResources,library:MTLLibrary)throws {guard let fauna else{throw CityOriginalReefEnvironment.Failure.missingOwner};try fauna.configureAggregate(resources:resources,library:library)}
    func setAggregateReplay(_ value:Bool){fauna?.setAggregateReplay(value)}
    func aggregateTraceSnapshot()->[String:Any]?{fauna?.aggregateTraceSnapshot()}
    func aggregateReadback()throws->WhaleSemanticCapture.Readback?{try fauna?.aggregateReadback()}
    func encodeAggregateIsolated(_ e:MTLRenderCommandEncoder,tag:Bool,control:WhaleSemanticCapture.IsolatedControl)throws{guard let fauna else{throw CityOriginalReefEnvironment.Failure.missingOwner};try fauna.encodeAggregateIsolated(e,tag:tag,control:control)}
    func aggregateNorthEffects(_ p:Prepared)throws->[String:Any]{
        let w=p.wraith.selection,q=p.plankton.selection
        return ["source":p.scene.uuidString,"camera":p.camera.uuidString,"tick":p.tick,"wraithOrigin":w.origin.map{[$0.x,$0.y,$0.z] as Any} ?? NSNull(),"wraithStation":w.station,"wraithTime":w.tideTime,"farCount":w.far.count,"nearCount":w.near.count,"dustCount":w.dustCount,"planktonVisible":q.visible,"planktonPoints":q.pointCount,"planktonOrder":q.order.map{$0.layer.rawValue},"garden":try garden.aggregateNorthGarden(p.garden)]
    }
''').rstrip());(out/n).write_text(s)
 n='CityOriginalReefGardenMetal.swift';s=base.joinpath(n).read_text()
 s=rep(s,'    private let device:MTLDevice,geometry:MTLBuffer,meshes:[Mesh],tide:MTLTexture','''    private let device:MTLDevice,geometry:MTLBuffer,meshes:[Mesh],tide:MTLTexture
''' +conditional('''    func aggregateNorthGarden(_ p:Prepared)throws->[String:Any]{
        let r=p.plan.receipt,n=r.counts.reduce(0,+)*64
        guard n==(p.matrices?.length ?? 0),r.order.map(\\.id).count==r.drawCalls else{throw CityReefGardenMantaError.scope}
        let bytes=p.matrices.map{Data(bytes:$0.contents(),count:n)} ?? Data()
        return ["counts":r.counts,"order":r.order.map{["id":$0.id,"count":$0.count,"z":$0.z] as [String:Any]},"visible":r.visible,"depth":p.plan.depth,"seconds":p.plan.committedSeconds,"matrixSHA":CityArchiveDigest.hex(bytes),"matrixBytes":n]
    }
''').rstrip());(out/n).write_text(s)
 n='CityOriginalKeepMetal.swift';s=base.joinpath(n).read_text();s=rep(s,'    private var order=CityOriginalKeepSource.Order(),pendingUpload:MTLCommandBuffer?', '    private var order=CityOriginalKeepSource.Order(),pendingUpload:MTLCommandBuffer?\n'+conditional('''    private var aggregateTrace:[String:Any]?
    func aggregateTraceSnapshot()->[String:Any]?{aggregateTrace}
''').rstrip())
 s=rep(s,'        guard current()else{throw Failure.stale}\n        return .init(owner:self,source:f.sourceID',conditional('''        let sites=rows.rows.map{$0.map(\\.site)},selected=Set(sites.flatMap{$0})
        let matrices:[String]=rows.rows.map{r in r.flatMap(\\.words).withUnsafeBytes{Data($0).base64EncodedString()}}
        let opacity:[String]=rows.rows.map{r in r.map(\\.opacity).withUnsafeBytes{Data($0).base64EncodedString()}}
        let serials=resources.source.colliders.filter{selected.contains($0.site)}.map(\\.serial),sprung=f.camera.pose.pose.sprung.columns
        aggregateTrace=["sourceID":f.sourceID.uuidString,"cameraID":c.id.uuidString,"tick":f.tick,"physicalTime":f.sourceReadout.snapshot.pose.time,"planes":i.planes,"eye":[v.eye.x,v.eye.y,v.eye.z],"opaqueOrder":ordered,"selectedSites":sites,"modelMatrices":matrices,"modelOpacity":opacity,"auraVisible":rows.auraVisible,"auraBefore":before.map{$0 as Any} ?? NSNull(),"existingTransparentOrder":decor.order.map(\\.rawValue),"selectedColliderSerials":serials,"sprung":sprung]
''')+ '        guard current()else{throw Failure.stale}\n        return .init(owner:self,source:f.sourceID');(out/n).write_text(s)
 n='CityAsterionSceneMetal.swift';s=base.joinpath(n).read_text();s=rep(s,'    private let keepRenderer:CityOriginalKeepMetal?', '    private let keepRenderer:CityOriginalKeepMetal?\n'+conditional('    func aggregateKeepTrace()->[String:Any]?{keepRenderer?.aggregateTraceSnapshot()}\n    private var aggregateNorthTrace:[String:Any]?=nil\n    func aggregateNorthDrawTrace()->[String:Any]?{aggregateNorthTrace}\n').rstrip());s=rep(s,'    private let reefEffects:CityOriginalReefEffectsMetal?','    private let reefEffects:CityOriginalReefEffectsMetal?\n'+conditional('''    func configureAggregateWhale(resources:CityOriginalReefFaunaResources,library:MTLLibrary)throws{guard let reefEffects else{throw CityHeliosRenderFailureX43.scope};try reefEffects.configureAggregate(resources:resources,library:library)}
    func setAggregateWhaleReplay(_ value:Bool){reefEffects?.setAggregateReplay(value)}
    func aggregateFaunaTrace()->[String:Any]?{reefEffects?.aggregateTraceSnapshot()}
    func aggregateWhaleReadback()throws->WhaleSemanticCapture.Readback?{try reefEffects?.aggregateReadback()}
    func encodeAggregateWhaleIsolated(_ e:MTLRenderCommandEncoder,tag:Bool,control:WhaleSemanticCapture.IsolatedControl)throws{guard let reefEffects else{throw CityHeliosRenderFailureX43.scope};try reefEffects.encodeAggregateIsolated(e,tag:tag,control:control)}
''').rstrip())
 s=rep(s,'            return .init(terrain:count(.terrainInner)+count(.terrainOuter),facade:count(.buildingsNear)+count(.buildingsFade),',conditional('''            let streetRows=rows.batches.map{["kind":$0.model.kind,"ids":$0.ids,"drawCalls":$0.draws] as [String:Any]}
            let palmIDs=pop.palms.physicalIDs+pop.palms.contextIDs
            aggregateNorthTrace=["source":p.source.sourceID.uuidString,"camera":p.source.camera.id.uuidString,"tick":p.source.tick,"opaqueCounts":result.opaque,"streetRows":streetRows,"streetGlowIDs":rows.glowIDs,"movingSedanIDs":pop.traffic.sedanIDs,"movingTruckIDs":pop.traffic.truckIDs,"parkedBatches":full.parked.selection.batches.map(\\.ids),"palmIDs":palmIDs,"pineIDs":pineSelection.rows.map(\\.id),"forestOrder":orderedForest.map(\\.rawValue),"effects":try reefEffects.aggregateNorthEffects(effectsPlan)]
''')+'            return .init(terrain:count(.terrainInner)+count(.terrainOuter),facade:count(.buildingsNear)+count(.buildingsFade),')
 (out/n).write_text(s)
 rows={p.name:sha(p.read_bytes()) for p in out.iterdir()};(out/'AGGREGATE-TEST-OVERLAY.json').write_bytes(canon({'schema':1,'base':sha(canon(g)),'owners':rows,'flags':FLAG.split(' && '),'productActivation':False,'actualGPU':False,'sourceOnly':True}));print('AGGREGATE_WET_OFFSCREEN_TEST_SOURCE_OVERLAY',len(rows))
if __name__=='__main__':main(*[Path(a).resolve() for a in sys.argv[1:]])
