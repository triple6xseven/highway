"""One real, explicitly experimental City drawable route within Native Lab."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='dc10ed4b94cdd7080e7d8f6ddb2c280c876500667067333ed381a9ee36075d08'
FLAG='HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'seam '+a);return s.replace(a,b,1)
def transform(out,build42):
 need(len(out)==305 and digest(out)==BASE,'exact prior damage-drive graph');out=dict(out)
 need(len(build42)==297 and digest(build42)=='4198a24e218145aebd990c3e100f387837e7ea428c655d711e08825b712d501a','exact published build42 graph')
 # Retain ALL independently delivered Build42 menu focus, old City fast
 # admission/full-street, historical log and resource trace changes.
 for n in ('CanyonModeStageController.swift','CityAdvancedViewAdmission.swift','CityModeStageController.swift','CityPracticeStageAdapter.swift','UnifiedNativeModeApplication.swift','CityResourceTrace.swift','NativeMenuSceneFocus.swift'):
  out[n]=build42[n]
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityVehicleSession.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST\n        let orbitalWitness', '#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW\n        let orbitalWitness')])
 patch('CityPracticeStage.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST\n            if start == .orbital',' #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW\n            if start == .orbital'),
 ('#if !(HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST)\n        guard !orbitalWitness','#if !(HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW)\n        guard !orbitalWitness'),
 ('enum Gate:Equatable {case expandedRendererUnavailable,physicalQualificationOnly}', 'enum Gate:Equatable {case expandedRendererUnavailable,physicalQualificationOnly,asterionDrawablePreview}'),
 ('    private var previousTimestamp:Double?\n    private lazy var input=', '    private var previousTimestamp:Double?\n    private var displayedRun:CityStageRun?\n    private lazy var input='),
 ('    var presentationAvailable:Bool{false}\n    var readout:', '    var presentationAvailable:Bool{gate == .asterionDrawablePreview && run != nil && displayedRun==run}\n    var readout:'),
 ('gate == .physicalQualificationOnly && otherwiseEligible && stage.readout.phase == .running','(gate == .physicalQualificationOnly || presentationAvailable) && otherwiseEligible && stage.readout.phase == .running'),
 ('private func clearRun(){run=nil;previousTimestamp=nil;input.revoke()}','private func clearRun(){run=nil;displayedRun=nil;previousTimestamp=nil;input.revoke()}'),
 ('else{elapsed=previousTimestamp.map{timestamp-$0} ?? 0}\n        previousTimestamp=timestamp','''else if gate == .asterionDrawablePreview {
            switch CityForegroundInterval.classify(previous:previousTimestamp,current:timestamp,cap:CityPracticeStage.maxCallbackGap) {
            case .invalid:elapsed = .nan
            case .step(let seconds,_):elapsed=seconds
            }
        }else{elapsed=previousTimestamp.map{timestamp-$0} ?? 0}
        previousTimestamp=timestamp'''),
 ('guard gate == .physicalQualificationOnly,otherwiseEligible,run==nil else{throw Failure.ineligible}', 'guard gate == .physicalQualificationOnly || gate == .asterionDrawablePreview,otherwiseEligible,run==nil else{throw Failure.ineligible}'),
 # Typed product entry point; no test flag used by the app. Actual seed is exact Orbital.
 ('    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)\n    static func qualificationForDamageMetalTest', '''    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && HIGHWAY_CITY_STAGE_HOST_ONLY
    static func openDrawablePreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
    }
    #endif
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && canImport(CryptoKit)
    static func openDrawablePreview(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
    }
    #endif
    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
    static func qualificationForDamageMetalTest'''),
 ('    @discardableResult func pause(run captured:CityStageRun)->Bool{\n        guard captured==run else{return false}', '''    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    func beginDrawablePreview()throws->CityStageRun {
        guard gate == .asterionDrawablePreview,otherwiseEligible,run==nil,case .paused = stage.readout.phase else{throw Failure.ineligible}
        let current=try stage.resume()
        run=current;displayedRun=nil;previousTimestamp=nil
        return current
    }
    func initialDrawableInterval(run captured:CityStageRun)->CityStageAdvance?{
        guard gate == .asterionDrawablePreview,run==captured,otherwiseEligible,displayedRun==nil else{return nil}
        return stage.advance(seconds:0,run:captured)
    }
    func acceptDrawableStart(_ permit:CityAsterionDisplayedPermit)->Bool {
        guard gate == .asterionDrawablePreview,displayedRun==nil,run==permit.run,otherwiseEligible,
              stage.acceptsDrawableStart(permit) else{return false}
        displayedRun=permit.run
        guard input.start(permit.run)else{displayedRun=nil;stop(reason:.focusLost);return false}
        previousTimestamp=nil;return true
    }
    var onPreviewAudioTick:((CitySessionSnapshot)->Void)? {
        get{stage.onAudioTick}
        set{stage.onAudioTick=newValue}
    }
    func observeDrawableInterval(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .asterionDrawablePreview,run==captured,presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
    func drawableIdentity(_ f:CityAsterionSourceFrame,resourceOwner:UUID)throws->CityStageCommandIdentity {
        guard gate == .asterionDrawablePreview,run==f.interval.run else{throw Failure.staleRun}
        return try stage.drawableIdentity(f,resourceOwner:resourceOwner)
    }
    #endif
    @discardableResult func pause(run captured:CityStageRun)->Bool{
        guard captured==run else{return false}'''),
 ('    func openAsterionSource(run request:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{','''    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    func observeDrawableInterval(run request:CityStageRun,width:Int,height:Int)throws->Bool{
        guard live(request),let source=asterionFrameSource,let i=heliosX43Interval,source.run==request,
              i.run==request,i.stageID==stageID,i.epoch==epoch,i.readout==readout else{return false}
        heliosX43Interval=nil
        acceptingFrame=true;defer{acceptingFrame=false}
        do{
            _=try source.prepare(i,width:width,height:height,draw:false)
            source.receipt=nil;return true
        }catch{x43DropSource();throw error}
    }
    func drawableIdentity(_ f:CityAsterionSourceFrame,resourceOwner:UUID)throws->CityStageCommandIdentity {
        guard acceptingFrame,asterionSceneCurrent(f),asterionFrameSource?.attempted==f.interval.id else{throw CityHeliosRenderFailureX43.stale}
        return .init(id:UUID(),stageID:stageID,ownerID:resourceOwner,frameEpoch:epoch,tick:f.tick,viewID:f.camera.id,presentationRequested:true,materialID:f.sourceID)
    }
    func acceptsDrawableStart(_ p:CityAsterionDisplayedPermit)->Bool {
        guard live(p.run),let f=asterionFrameSource?.receipt,asterionSceneCurrent(f),
              asterionFrameSource?.attempted==f.interval.id else{return false}
        let i=p.shown.identity
        return i.stageID==stageID && i.frameEpoch==epoch && i.tick==readout.snapshot.ticks &&
            i.viewID==f.camera.id && i.materialID==f.sourceID && i.presentationRequested && p.shown.presentedTime>0
    }
    #endif
    func openAsterionSource(run request:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{''')])
 patch('CityPracticeStage.swift',[('func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int)throws->CityAsterionSourceFrame', 'func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,draw:Bool=true)throws->CityAsterionSourceFrame'), ('let bins=try terrain.selection.select(actual.terrainInput)\n                return .init(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s,air:particles),biomeAir:particles,look:try population?.captureLook(),materialWords:words,terrain:bins)', 'let bins=draw ? try terrain.selection.select(actual.terrainInput):[]\n                return .init(owner:id,interval:i,camera:actual,palette:palette,population:draw ? try population?.prepare(actual,snapshot:s,air:particles):nil,biomeAir:particles,look:draw ? try population?.captureLook():nil,materialWords:words,terrain:bins)')])
 # Actual menu remains one exclusive owner; added preview only if explicit product flag.
 patch('NativeModeSwitchOwner.swift',[
 ('enum NativeEditionMode: String, Sendable, CaseIterable { case downhill, city }','''enum NativeEditionMode: String, Sendable, CaseIterable {
    case downhill, city
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    case expandedCity
    #endif
}''')])
 patch('NativeSoloLaunchCatalog.swift',[
 ('    case highway(NativeSoloWorld), city, downhill(NativeSoloPassChoice)','''    case highway(NativeSoloWorld), city, downhill(NativeSoloPassChoice)
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    case expandedCity
    #endif'''),
 ('        case .city:return "city"','        case .city:return "city"\n        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW\n        case .expandedCity:return "city"\n        #endif'),
 ('        case .city:return menuID','        case .city:return menuID\n        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW\n        case .expandedCity:return "city/expanded-preview"\n        #endif'),
 ('        all += [.city]','        all += [.city]\n        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW\n        all += [.expandedCity]\n        #endif')])
 patch('NativeSoloLaunchGate.swift',[
 ('        case restrictedCanyonPractice, boundedCityPreview, qualifiedSolo','''        case restrictedCanyonPractice, boundedCityPreview, qualifiedSolo
        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        case expandedCityPreview
        #endif'''),
 ('            case .boundedCityPreview:return "Bounded City preview"','''            case .boundedCityPreview:return "Bounded City preview"
            #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
            case .expandedCityPreview:return "Expanded native City · experimental"
            #endif'''),
 ('            case .qualifiedSolo: break','''            #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
            case .expandedCityPreview:
                guard choice == .expandedCity,driver.vehicleID==31,driver.handling == .sport,driver.weather == .clear else{throw NativeSoloLaunchFault.invalidSnapshot}
            #endif
            case .qualifiedSolo: break''')])
 patch('NativeSoloEditionMenuPublication.swift',[
 ('            value=try .init(scope:.init(owner:ownerID,revision:revision),sourceRevision:build.sourceRevision,driver:driver,\n                offers:[.city:.boundedCityPreview,.downhill(pass):.restrictedCanyonPractice])','''            var offers:[NativeSoloChoice:NativeSoloLaunchSnapshot.Qualification]=[.city:.boundedCityPreview,.downhill(pass):.restrictedCanyonPractice]
            #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
            offers[.expandedCity] = .expandedCityPreview
            #endif
            value=try .init(scope:.init(owner:ownerID,revision:revision),sourceRevision:build.sourceRevision,driver:driver,offers:offers)'''),
 ('        case (.city,.boundedCityPreview):mode = .city','''        case (.city,.boundedCityPreview):mode = .city
        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        case (.expandedCity,.expandedCityPreview):mode = .expandedCity
        #endif''')])
 patch('NativeSoloMenuController.swift',[
 ('            var launch:[UIView]=[button("Events",id:"native.solo.events"){[weak self] in self?.show(.events)}]','''            var launch:[UIView]=[button("Events",id:"native.solo.events"){[weak self] in self?.show(.events)}]
            #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
            launch.insert(choose(.expandedCity,title:"City · Expanded",detail:"ZXC Sport · experimental native route"),at:0)
            #endif''')])
 patch('UnifiedNativeModeApplication.swift',[
 ('            if let city=slot.controller as? CityDevController{city.focus(focused)}','''            if let city=slot.controller as? CityDevController{city.focus(focused)}
            #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
            if let city=slot.controller as? CityAsterionProductController{city.focus(focused)}
            #endif'''),
 ('                    city.requestInitialCityStart();city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city','''                    city.requestInitialCityStart();city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city
                #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
                case .expandedCity:
                    let city=CityAsterionProductController(preferences:preferences,audio:preferences.permitsAudio(driveAudio))
                    city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city
                #endif'''),
 ('                if let city=slot.controller as? CityDevController{city.focus(false)}','''                if let city=slot.controller as? CityDevController{city.focus(false)}
                #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
                if let city=slot.controller as? CityAsterionProductController{city.focus(false)}
                #endif'''),
 ('                else if let city=slot.controller as? CityDevController,!retry{city.retireForUnifiedMode(completion:done)}\n                else{done(.blocked(retryable:false))}', '''                else if let city=slot.controller as? CityDevController,!retry{city.retireForUnifiedMode(completion:done)}
                else {
                    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
                    if let city=slot.controller as? CityAsterionProductController,!retry{city.retireForUnifiedMode(completion:done)}
                    else{done(.blocked(retryable:false))}
                    #else
                    done(.blocked(retryable:false))
                    #endif
                }''')])
 for n in ('CityAsterionPresentationProof.swift','CityAsterionProductController.swift'):
  out[n]=(HERE/n).read_bytes()
 return out
if __name__=='__main__':
 a,old,b=map(Path,sys.argv[1:]);need(not b.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in a.iterdir()},{p.name:p.read_bytes() for p in old.iterdir()});b.mkdir()
 for n,v in result.items():(b/n).write_bytes(v)
 print('ASHLEY_ASTERION_DRAWABLE_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=explicitPreviewOnly')
