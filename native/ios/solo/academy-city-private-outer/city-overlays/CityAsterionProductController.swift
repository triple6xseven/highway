#if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && canImport(UIKit) && canImport(Metal) && !targetEnvironment(simulator)
import UIKit
import Metal
import QuartzCore

/// Same existing Native Lab application, alternative explicitly named City
/// preview. No second window, no extra mode owner, no runtime source traces.
@MainActor private struct CityAsterionProductResources {
    let source:CityX33PreviewResources,physical:CityHeliosProductAssets
    let domain:CityExpandedWorldDomain
    let population:CityAsterionPopulationAssets,placements:CityX44StreetPlacements
    let coreAssets:CityAsterionSceneMetal.CoreAssets,coreLibraries:CityAsterionSceneMetal.CoreLibraries
    let decorationAssets:CityAsterionSceneMetal.DecorationAssets
    let crestSupport:CityCrestVisualSupport?
    init(bundle:Bundle,device:MTLDevice)throws {
        guard let root=bundle.resourceURL else{throw CityX33PreviewResources.Failure.missingResource}
        #if HIGHWAY_NATIVE_ORIGINAL_GARAGE_STRIPE
        let allowOriginalStripe=true
        #else
        let allowOriginalStripe=false
        #endif
        #if HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE
        let allowOriginalPlate=true
        #else
        let allowOriginalPlate=false
        #endif
        let initial=try NativeGarageInitialAppearance.read(directory:NativeGarageInitialAppearance.applicationDirectory(),allowOriginalStripe:allowOriginalStripe,allowOriginalPlate:allowOriginalPlate)
        let stock=try device.makeDefaultLibrary(bundle:bundle)
        let loaded=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:stock,initialAppearance:initial)
        let selected=CityExpandedWorldDomain.product
        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),domain:selected,
            heightRoot:selected != .base36 ? root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true):nil)
        let archive:CityTileArchive
        let admittedHeightRoot=p.scope.extraSeal != nil ? p.heightRoot:nil
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let receipt=p.matchedCollisionReceipt {
            guard p.scope.requiresMatchedCollision else{throw CityHeliosRenderFailureX43.scope}
            archive=try CityTileArchive(data:p.terrain,scope:p.scope,heightRoot:admittedHeightRoot,matchedCollision:receipt)
        }else{
            guard !p.scope.requiresMatchedCollision else{throw CityHeliosRenderFailureX43.scope}
            archive=try CityTileArchive(data:p.terrain,scope:p.scope,heightRoot:admittedHeightRoot)
        }
        #else
        archive=try CityTileArchive(data:p.terrain,scope:p.scope,heightRoot:admittedHeightRoot)
        #endif
        domain=selected
        let facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:loaded.populationAssets.buildings,bundleRoot:root)
        let palms=try CityAdvancedPalmCatalogue.load(data:loaded.populationAssets.palmPlacements,archive:archive)
        let parked=try CityParkedTrafficArchive(data:loaded.populationAssets.parkedMeshes,registry:try CityTrafficRegistry(data:p.registry))
        let landmarkFiles=try CityLandmarkBundlePaths.resolve(root:root)
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:landmarkFiles.source))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        // This preview renders source pickups but must not mutate progress
        // until its gameplay collection owner is separately admitted.
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let folder=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
        func library(_ n:String)throws->MTLLibrary {
            guard let url=bundle.url(forResource:n,withExtension:"metallib")else{throw CityX33PreviewResources.Failure.missingResource}
            return try device.makeLibrary(URL:url)
        }
        source=loaded;physical=p
        var populationCandidate=CityAsterionPopulationAssets(facades:facades,skyline:loaded.populationAssets.skyline,palms:palms,parked:parked,appearance:loaded.appearance,decoration:decor)
        var coreCandidate=CityAsterionSceneMetal.CoreAssets(sky:loaded.skyGeometry,palm:loaded.populationAssets.palmPack,palmCatalogue:palms,parked:parked,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json"))
        #if HIGHWAY_CITY_FULL_FOREST_SOURCE_CANDIDATE
        let forest=try CityOriginalForestResources.load(root:root.appendingPathComponent(CityOriginalForestResources.directory),archive:archive)
        populationCandidate.forest=forest;coreCandidate.forest=forest
        #endif
        #if HIGHWAY_CITY_FULL_ORIGINAL_INK_SOURCE_CANDIDATE
        coreCandidate.fullOriginalInk=try CityOriginalInkResource.load(root:root.appendingPathComponent(CityOriginalInkResource.directory))
        #endif
        #if HIGHWAY_CITY_WET_REEF_EFFECTS_SOURCE_CANDIDATE
        coreCandidate.reefEffects=try CityOriginalReefEffectsResources.load(root:root.appendingPathComponent(CityOriginalReefEffectsResources.directory))
        #endif
        #if HIGHWAY_CITY_WET_FAUNA_SOURCE_CANDIDATE
        coreCandidate.reefFauna=try CityOriginalReefFaunaResources.load(root:root.appendingPathComponent(CityOriginalReefFaunaResources.directory))
        #endif
        #if HIGHWAY_CITY_ORIGINAL_KEEP_SOURCE_CANDIDATE
        coreCandidate.keep=try CityOriginalKeepResources.load(root:root.appendingPathComponent(CityOriginalKeepResources.directory),archive:archive)
        #endif
        population=populationCandidate;coreAssets=coreCandidate
        placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        crestSupport=try CityTerrainCrestFlight.enabled && selected.scope.supportsWave48PhysicalCapabilities ? CityCrestVisualSupport.load(base:folder.appendingPathComponent("geometry.json"),sidecar:folder.appendingPathComponent("materials.json"),catalogRoot:folder.deletingLastPathComponent().deletingLastPathComponent()):nil
        var libraryCandidate=CityAsterionSceneMetal.CoreLibraries(player:loaded.player,sky:loaded.sky,palm:loaded.populationLibraries.palm,parked:loaded.populationLibraries.parked)
        #if HIGHWAY_CITY_WET_CORE_SOURCE_CANDIDATE
        libraryCandidate.reefFacadeLibrary=try library("BuildingsReef")
        libraryCandidate.reefParkedLibrary=try library("CityParkedTrafficReef")
        #endif
        #if HIGHWAY_CITY_WET_REEF_EFFECTS_SOURCE_CANDIDATE
        libraryCandidate.reefGardenLibrary=try library("CityReefGardenManta")
        libraryCandidate.reefWraithLibrary=try library("CityReefWraith")
        libraryCandidate.reefParticulateLibrary=try library("CityReefParticulate")
        #endif
        #if HIGHWAY_CITY_WET_FAUNA_SOURCE_CANDIDATE
        libraryCandidate.reefShoalLibrary=try library("CityReefShoal")
        libraryCandidate.reefWhaleLibrary=try library("CityReefWhale")
        #endif
        #if HIGHWAY_CITY_ORIGINAL_KEEP_SOURCE_CANDIDATE
        libraryCandidate.keepLibrary=try library("CityOriginalKeep")
        #endif
        coreLibraries=libraryCandidate
        var decorationCandidate=try CityAsterionSceneMetal.DecorationAssets(data:decor,landmarkLibrary:device.makeLibrary(URL:landmarkFiles.library),glowLibrary:library("BuildingGlow"),airLibrary:library("BiomeAir"))
        #if HIGHWAY_CITY_DRY_REEF_BOUNDARY_SOURCE_CANDIDATE
        decorationCandidate.reefBoundaryLibrary=try library("ReefBoundary")
        #endif
        decorationAssets=decorationCandidate
    }
    func makeGPU(queue:MTLCommandQueue,upload:MTLCommandBuffer)throws->CityAsterionSceneMetal {
        try .init(queue:queue,upload:upload,resources:source.composed,facades:population.facades,placements:placements,distant:population.skyline,
                  terrainLibrary:source.terrain,facadeLibrary:source.populationLibraries.buildings,trafficLibrary:source.traffic,streetLibrary:source.street,
                  skylineLibrary:source.populationLibraries.skyline,coreAssets:coreAssets,coreLibraries:coreLibraries,decorationAssets:decorationAssets)
    }
}
@MainActor private final class CityAsterionPulse:NSObject {
    weak var owner:CityAsterionProductController?
    let run:CityStageRun
    init(_ owner:CityAsterionProductController,run:CityStageRun){self.owner=owner;self.run=run}
    @objc func tick(_ link:CADisplayLink){owner?.tick(link,run:run)}
}

@MainActor final class CityAsterionProductController:UIViewController {
    private let preferences:NativeSoloAppliedPreferences,scale:NativeDrivingHUDScale
    private var drawCadence:NativeDrawCadence
    private var audio:NativeDriveAudioOwner?,audioLease:NativeDriveAudioOwner.Lease?
    var onUnifiedReturn:(()->Void)?
    #if HIGHWAY_TIDAL_LIVE_CANDIDATE
    var onUnifiedTidalRoute:(()->Bool)?
    #endif
    #if HIGHWAY_CITY_EXPANDED_RELICS
    var localRelicProgress:NativeCityRelicProgress?
    #endif
    private let controls=NativeArrowTouchSurface(frame:.zero)
    private var mapAdmission=NativeCityMapAdmission()
    private var mapOverlay:NativeCityMapOverlay?
    private var streetGuide=NativeCityStreetGuideOwner()
    private var guideFeedback:(message:String,untilTick:Int)?
    private let mapButton=UIButton(type:.system)
    private var surface:CityPracticeSurface?,resources:CityAsterionProductResources?,session:CityHeliosProductSession?
    private var queue:MTLCommandQueue?,gpu:CityAsterionSceneMetal?,upload:MTLCommandBuffer?
    private var gpuID=UUID(),proof=CityAsterionPresentationProof()
    private var depth:MTLTexture?,layout:CityPracticeLayout?,configuredExtent:CityPracticeDrawableExtent?
    private var link:CADisplayLink?,focused=false,closing=false,attached=false,initialRequested=true,stockAccepted=false
    private var retirement:((NativeEditionRetirementResult)->Void)?
    private var lastStatusAt = -Double.infinity,notice="Preparing City"
    private var metrics=CityX33PreviewMetrics(),diagnostics=CityX33PreviewDiagnostics()
    private var budget=CityFrameBudgetWitness(),lastPresentedTick:Int?
    private var renderFailure=CityRenderFailureEvidence(),renderPhase=CityRenderFailureEvidence.Phase.baseline
    private func renderFailed(_ error:Error,first:Bool){
        let reason:CityRenderFailureEvidence.Reason
        if let e=error as? CityHeliosFacadeError{reason=e == .view ? .facadeView:.facadeOther}
        else if let e=error as? CitySkylineError{reason=e == .invalidQuery ? .skylineQuery:.skylineOther}
        else if let e=error as? CityAdvancedSkyError{reason=e == .invalidSource ? .skySource:.skyOther}
        else if let e=error as? CityTrafficComposedError{switch e{case .incompatible:reason = .trafficIncompatible;case .stale:reason = .trafficStale;case .allocation:reason = .trafficAllocation}}
        else if error is CityDrawableContractFailure{reason = .drawableContract}
        else if let e=error as? CityHeliosRenderFailureX43{switch e{
        case .stale:reason = .stale;case .scope:reason = .scope;case .sourceDiscontinuity:reason = .sourceDiscontinuity
        case .typedMaterialUnavailable:reason = .materialUnavailable;case .productBlocked:reason = .productBlocked
        case .invalidSharedReceipt:reason = .invalidReceipt;case .drawableUnavailable:reason = .drawableUnavailable;case .encoderUnavailable:reason = .encoderUnavailable}}
        else{reason = .other}
        renderFailure.failed(phase:renderPhase,reason:reason,tick:session?.readout.snapshot.ticks ?? 0,
            width:configuredExtent?.width ?? 0,height:configuredExtent?.height ?? 0,firstFrame:first)
    }
    private var drawableWait=CityDrawableWaitSamples()
    private var commandLatency=CityCommandLatency()
    // One retained observation; proof.pending is still the sole gate.
    private var observedCommand:(identity:CityStageCommandIdentity,command:MTLCommandBuffer)?
    #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
    private struct LateTarget:Equatable {
        let layout:CityPracticeLayout,owner:UUID
    }
    private var latePresentation=CityLatePresentationSlot<CityStageRun,CityStageCommandIdentity,LateTarget>()
    #endif
    private var resourceTrace=CityResourceTrace()
    private var routeStopTrail=CityRouteStopTrail()
    private let hud=UIStackView(),label=UILabel(),play=UIButton(type:.system),reset=UIButton(type:.system),
        recover=UIButton(type:.system),record=UIButton(type:.system),copyLog=UIButton(type:.system),back=UIButton(type:.system)
    #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
    private var originalChrome:NativeOriginalStageChrome?
    private var originalPause:NativeOriginalStagePause?
    private var cityDrivingMode:CityChaseMode = .stockReducedNoOptics
    #endif
    private let build=CityX33PreviewBuild(version:Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String,
        build:Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String,sourceRevision:Bundle.main.object(forInfoDictionaryKey:"HighwaySourceRevision") as? String)
    init(preferences:NativeSoloAppliedPreferences,audio:NativeDriveAudioOwner?){
        self.preferences=preferences;scale=NativeDrivingHUDScale(preferences);drawCadence = .init(preferences.presentationRate);self.audio=audio;super.init(nibName:nil,bundle:nil)
    }
    required init?(coder:NSCoder){return nil}
    override var supportedInterfaceOrientations:UIInterfaceOrientationMask{.landscape}
    override var prefersStatusBarHidden:Bool{true}
    private var actualFocus:Bool {
        guard focused,!closing,isViewLoaded,let w=view.window,!view.isHidden,view.alpha>=0.01 else{return false}
        return NativeMenuSceneFocus.canInteract(phaseActive:focused,sceneActive:w.windowScene?.activationState == .foregroundActive)
    }
    private var uploadPending:Bool{upload.map{$0.status != .completed && $0.status != .error} ?? false}
    private var requiresStock:Bool{resources?.source.startupAppearance == .unavailable && !stockAccepted}
    private var canStart:Bool{
        guard mapAdmission.ticket==nil,mapOverlay==nil,actualFocus,attached,layout != nil,let session,session.activeRun==nil,proof.pending==nil,!uploadPending,
              case .paused = session.readout.phase,session.readout.phase != .paused(.materialUnavailable) else{return false}
        return true
    }
    override func viewDidLoad(){
        super.viewDidLoad();view.backgroundColor = .black
        hud.axis = .horizontal;hud.spacing=scale.cityGap;hud.alignment = .fill;hud.backgroundColor=UIColor.black.withAlphaComponent(0.78);hud.layer.cornerRadius=7
        label.textColor = .white;label.numberOfLines=2;label.font = .monospacedDigitSystemFont(ofSize:scale.size(11),weight:.medium)
        label.adjustsFontSizeToFitWidth=true;label.minimumScaleFactor=0.72;label.textAlignment = .center;label.accessibilityIdentifier="city.expanded.status";label.isAccessibilityElement=true
        hud.addArrangedSubview(label)
        let items:[(UIButton,String,String,Selector)]=[
            (play,"Resume","city.expanded.run",#selector(toggle)),(recover,"Recover","city.expanded.recover",#selector(recoverPosition)),
            (reset,"Restart","city.expanded.restart",#selector(restart)),(mapButton,"Map","city.expanded.map",#selector(openMap)),(record,"Record","city.expanded.record",#selector(toggleRecording)),
            (copyLog,"Copy log","city.expanded.copy",#selector(copyReport)),(back,"Modes","native.edition.return",#selector(returnModes))]
        for (b,title,id,action) in items{
            b.setTitle(title,for:.normal);b.accessibilityIdentifier=id;b.widthAnchor.constraint(greaterThanOrEqualToConstant:scale.target(48)).isActive=true
            b.titleLabel?.font = .systemFont(ofSize:scale.size(12),weight:.semibold);b.titleLabel?.adjustsFontSizeToFitWidth=true;b.titleLabel?.minimumScaleFactor=0.72
            b.addTarget(self,action:action,for:.touchUpInside);hud.addArrangedSubview(b)
        }
        // Preserve the landscape HUD footprint and existing Copy behavior without an extra column.
        copyLog.removeTarget(self,action:#selector(copyReport),for:.touchUpInside)
        copyLog.setTitle("Logs",for:.normal);copyLog.accessibilityLabel="Ride logs"
        copyLog.menu=UIMenu(children:[
            UIAction(title:"Copy log"){[weak self] _ in self?.copyReport()},
            UIAction(title:"Send log"){[weak self] _ in self?.sendReport()}])
        copyLog.showsMenuAsPrimaryAction=true
        play.isEnabled=false;reset.isEnabled=false;recover.isEnabled=false;mapButton.isEnabled=false
        view.addSubview(hud);hud.translatesAutoresizingMaskIntoConstraints=false
        let preferred=hud.widthAnchor.constraint(equalToConstant:max(590,scale.cityMinimumWidth));preferred.priority = .defaultHigh
        NSLayoutConstraint.activate([preferred,hud.centerXAnchor.constraint(equalTo:view.safeAreaLayoutGuide.centerXAnchor),
            hud.topAnchor.constraint(equalTo:view.safeAreaLayoutGuide.topAnchor,constant:3),
            hud.widthAnchor.constraint(lessThanOrEqualTo:view.safeAreaLayoutGuide.widthAnchor,constant:-8),hud.heightAnchor.constraint(equalToConstant:scale.cityHeight)])
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let shortcut:(()->Void)? = {[weak self] in self?.openOriginalPause(initialTab:.camera)}
        #else
        let shortcut:(()->Void)?=nil
        #endif
        originalChrome=NativeOriginalStageChrome(in:view,title:"City",interfaceScale:preferences.interfaceScale,thumbPreferences:preferences.thumbPreferences,map:{[weak self] in self?.openMap()},recover:{[weak self] in self?.recoverPosition()},menu:{[weak self] in self?.openOriginalPause()},camera:shortcut)
        hud.isHidden=true
        #endif
        do{
            guard let device=MTLCreateSystemDefaultDevice(),let q=device.makeCommandQueue() else{throw CityX33PreviewResources.Failure.missingResource}
            let r=try CityAsterionProductResources(bundle:.main,device:device)
            let s=try CityHeliosProductSession.openSelectedDrawablePreview(r.source.stage.stageAssets,physical:r.physical,domain:r.domain)
            #if HIGHWAY_CITY_EXPANDED_RELICS
            if let progress=localRelicProgress {
                guard s.installExpandedRelicProgress(progress)else{throw CityHeliosProductSession.Failure.invalidStage}
            }
            #endif
            queue=q;resources=r;session=s
            let layer=CityPracticeSurface(device:device);surface=layer
            controls.configureDrivingHUDScale(scale)
            for child in [layer as UIView,controls as UIView]{
                view.insertSubview(child,belowSubview:hud);child.frame=view.bounds;child.autoresizingMask=[.flexibleWidth,.flexibleHeight]
            }
            guard let h=s.handlers(),s.confirmAttachment(controls.attach(to:view,handlers:h)) else{throw CityHeliosProductSession.Failure.invalidAttachment}
            attached=true
            s.onPreviewAudioTick={[weak self] snapshot in
                guard let self,let lease=self.audioLease else{return}
                self.audio?.sample(NativeDriveAudioProjection.city(snapshot),lease:lease)
            }
            notice=requiresStock ? "Saved look unavailable · Stock": "City"
            diagnostics.phase(.pausedInitial)
        }catch{
            notice="City unavailable: "+String(String(describing:error).prefix(85));diagnostics.phase(.assetsUnavailable)
        }
        refresh()
    }
    override func viewDidAppear(_ animated:Bool){super.viewDidAppear(animated);view.setNeedsLayout();view.layoutIfNeeded()}
    override func viewDidLayoutSubviews(){
        super.viewDidLayoutSubviews()
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        originalChrome?.layout(in:view)
        guard originalPause==nil else{return}
        #endif
        guard !closing,mapAdmission.ticket==nil,mapOverlay==nil,let surface,let session,let queue,attached else{return}
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        let occupied=originalChrome?.directViews ?? [hud]
        #else
        let occupied=[hud]
        #endif
        let candidate=CityPracticeLayout.measure(root:view,surface:surface,controls:controls,occupiedHUD:occupied,heading:nil)
        guard let candidate,controls.updateLayout(safe:candidate.safe,occupied:candidate.obstacles,heading:candidate.heading) else {
            layout=nil;session.certifyLayout(false);pause("Controls/layout unavailable");return
        }
        if configuredExtent != candidate.extent{
            if proof.pending != nil {layout=nil;session.certifyLayout(false);pause("Resizing City");return}
            if session.activeRun != nil{pause("City resized")}
            guard let d=surface.configure(candidate.extent,device:queue.device)else{layout=nil;session.certifyLayout(false);pause("Drawable unavailable");return}
            depth=d;configuredExtent=candidate.extent
        }
        layout=candidate;session.certifyLayout(true);session.setFocused(actualFocus)
        refresh()
        if initialRequested,canStart,!requiresStock{initialRequested=false;start()}
    }
    override func viewWillTransition(to size:CGSize,with c:UIViewControllerTransitionCoordinator){
        revokeMap();pause("Orientation changed")
        super.viewWillTransition(to:size,with:c)
    }
    func focus(_ value:Bool){
        guard !closing else{return}
        focused=value
        if !value{initialRequested=false;revokeMap();pause("Paused · focus lost")}
        session?.setFocused(actualFocus)
        if isViewLoaded{view.setNeedsLayout();refresh()}
    }
    private func stopAudio(){audio?.stop(audioLease);audioLease=nil}
    private func pause(_ message:String){
        #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
        latePresentation.cut()
        #endif
        link?.invalidate();link=nil;stopAudio()
        if let run=session?.activeRun{_=session?.pause(run:run)}
        proof.stop();metrics.phase(running:false);notice=message;diagnostics.phase(.pausedUser);refresh()
    }
    #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
    #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
    private var canOpenCameraMenu:Bool {
        guard actualFocus,attached,layout != nil,mapAdmission.ticket==nil,mapOverlay==nil,originalPause==nil,let session else{return false}
        if session.activeRun != nil {return session.readout.phase == .running}
        if case .paused = session.readout.phase{return session.readout.phase != .paused(.materialUnavailable)}
        return false
    }
    #endif
    private func openOriginalPause(initialTab:NativeOriginalOptionsCard.Tab = .drive){
        guard actualFocus,!closing,mapAdmission.ticket==nil,mapOverlay==nil,originalPause==nil else{return}
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        if initialTab == .camera,!canOpenCameraMenu{return}
        #endif
        initialRequested=false
        if session?.activeRun != nil {pause("Paused")}
        guard session?.activeRun==nil else{return}
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        let current:NativeSoloSettings?=nil
        #if HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE
        let applied:NativeRideAppliedPresentation? = .init(preferences:preferences,camera:.sharedChase,gasLock:true)
        #else
        let applied:NativeRideAppliedPresentation? = .init(preferences:preferences,camera:.citySourceChase,gasLock:true)
        #endif
        #else
        var current=NativeSoloSettings();current.interfaceScale=preferences.interfaceScale;current.effects=preferences.vehicleEffects
        switch preferences.presentationRate {case .automatic:current.graphics.target = .auto;case .fps30:current.graphics.target = .f30;case .fps60:current.graphics.target = .f60}
        let applied:NativeRideAppliedPresentation?=nil
        #endif
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let camera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)? = (
            selected:{[weak self] in self?.cityDrivingMode == .stockReducedCloseNoOptics ? "Close":"Chase"},
            enabled:{[weak self] in self?.canStart == true},
            choose:{[weak self] choice in
                guard let self,self.originalPause != nil,self.canStart else{return false}
                switch choice {
                case "Chase":self.cityDrivingMode = .stockReducedNoOptics
                case "Close":self.cityDrivingMode = .stockReducedCloseNoOptics
                default:return false
                }
                self.notice="Camera selected for Resume";self.refresh();return true
            })
        #else
        let camera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?=nil
        #endif
        originalChrome?.setAccessibilityHidden(true);controls.accessibilityElementsHidden=true
        originalPause=NativeOriginalStagePause(in:view,settings:current,liveThumb:preferences.thumbPreferences,resume:{[weak self] in
            guard let self,self.actualFocus,self.play.isEnabled else{return}
            self.closeOriginalPause();self.view.setNeedsLayout();self.view.layoutIfNeeded();self.toggle()
        },exit:{[weak self] in self?.closeOriginalPause();self?.returnModes()},restart:{[weak self] in self?.restart()},
        record:{[weak self] in self?.toggleRecording()},copy:{[weak self] in self?.copyReport()},send:{[weak self] in self?.sendReport()},appliedRide:applied,cityCamera:camera,initialTab:initialTab)
        refresh()
    }
    private func closeOriginalPause(){
        originalPause?.remove();originalPause=nil
        originalChrome?.setAccessibilityHidden(false);controls.accessibilityElementsHidden=false
    }
    #endif
    @objc private func toggle(){
        guard mapAdmission.ticket==nil else{return}
        initialRequested=false
        if session?.activeRun != nil{pause("Paused");return}
        if requiresStock,canStart{stockAccepted=true}
        start()
    }
    private func start(){
        guard canStart,!requiresStock,let session,let resources,let queue else{return}
        do{
            if gpu==nil{
                guard let command=queue.makeCommandBuffer()else{throw CityHeliosRenderFailureX43.encoderUnavailable}
                let candidate=try resources.makeGPU(queue:queue,upload:command)
                gpu=candidate;gpuID=UUID();upload=command
                command.addCompletedHandler{[weak self] _ in Task{@MainActor in self?.uploadFinished()}}
                command.commit()
            }
            if upload?.status == .error{throw CityHeliosRenderFailureX43.encoderUnavailable}
            let run=try session.beginDrawablePreview()
            #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            let mount=cityDrivingMode
            #else
            let mount=CityChaseMode.stockReducedNoOptics
            #endif
            guard proof.begin(run,tick:session.readout.snapshot.ticks,owner:gpuID),
                  try session.openAsterionSource(run:run,terrain:resources.source.composed.terrain,obstacles:resources.source.obstacles,population:resources.population,crestSupport:resources.crestSupport,drivingMode:mount)else{throw CityHeliosRenderFailureX43.scope}
            routeStopTrail.beginRun()
            #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
            latePresentation.begin(run)
            #endif
            drawCadence.reset();budget = .init();drawableWait.reset();commandLatency.reset();observedCommand=nil;lastPresentedTick=nil;metrics.phase(running:true);diagnostics.phase(.running)
            let d=CADisplayLink(target:CityAsterionPulse(self,run:run),selector:#selector(CityAsterionPulse.tick(_:)))
            link=d;d.add(to:.main,forMode:.common);notice="Preparing first frame";refresh()
        }catch{pause("Start failed: "+String(String(describing:error).prefix(65)))}
    }
    private func uploadFinished(){
        if closing{finishRetirementIfDrained();return}
        if upload?.status == .error{pause("City GPU upload failed")}
        else{refresh()}
    }
    private func key(_ i:CityStageCommandIdentity)->CityDevFrameKey{
        .init(command:i.id,stage:i.stageID,owner:i.ownerID,epoch:i.frameEpoch,tick:i.tick,view:i.viewID,material:i.materialID,presentationRequested:i.presentationRequested)
    }
    private struct Submission {let identity:CityStageCommandIdentity,command:MTLCommandBuffer,drawable:CAMetalDrawable}
    fileprivate func tick(_ d:CADisplayLink,run:CityStageRun){
        guard !closing,d === link,let session,session.activeRun==run,actualFocus,let layout,let surface,
              layout.stillAttached(root:view,surface:surface,controls:controls),let depth,let gpu,let queue else{
            if d === link{pause("City surface or run lost")};return
        }
        diagnostics.callback(at:d.timestamp)
        let capturePacing=diagnostics.recording
        if capturePacing {
            diagnostics.pacingEnter(at:CACurrentMediaTime(),pending:uploadPending ? .upload : proof.pending != nil ? .presentation : .none)
        }
        defer {if capturePacing {diagnostics.pacingExit(at:CACurrentMediaTime())}}
        if diagnostics.recording{resourceTrace.observe(at:CACurrentMediaTime()){NativePracticeDeviceSampler.sample(device:queue.device)}}
        renderPhase = .baseline
        let firstAttempt = !proof.canDrive
        do{
            #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
            switch latePresentation.beforeAdvance(run:run,extent:.init(layout:layout,owner:gpuID),tick:session.readout.snapshot.ticks) {
            case .noSlot:break
            case .observe:
                guard try session.observeDrawableInterval(run:run,width:layout.extent.width,height:layout.extent.height) else{throw CityHeliosRenderFailureX43.stale}
            case .render,.revoked:throw CityHeliosRenderFailureX43.stale
            }
            #endif
            let first = !proof.canDrive
            if first {
                switch proof.poll(run,time:d.timestamp,uploadReady:upload?.status == .completed){
                case .wait:budget.record(.waitingFirst);return
                case .draw:break
                case .drive:break
                case .uploadTimeout,.displayTimeout,.invalidClock:budget.record(.interrupted);pause("First City display unavailable · Copy log");return
                }
                budget.record(.attemptedFirst)
                guard let baseline=session.initialDrawableInterval(run:run),baseline.committed==0,baseline.due==0 else{throw CityHeliosRenderFailureX43.stale}
            }else{
                guard let step=session.advance(at:d.timestamp,run:run),step.readout.phase == .running else{
                    budget.record(.interrupted)
                    if let stop=session.routeStopEvidence{routeStopTrail.record(stop,priorPresentedTick:lastPresentedTick)}
                    pause(session.routeStopEvidence?.notice ?? "City run interrupted · Copy log")
                    return
                }
                if step.committed>0{observeStreetGuide(step.readout.snapshot)}
                let busy=proof.pending != nil
                let permitted = !busy && drawCadence.permit(at:d.timestamp)
                if !permitted {
                    budget.record(busy ? .gpuBusy : .rateLimited)
                    if busy {
                        if let tracked=observedCommand,tracked.identity==proof.pending {
                            switch tracked.command.status {
                            case .notEnqueued,.enqueued,.committed:commandLatency.skipped(.queued)
                            case .scheduled:commandLatency.skipped(.scheduled)
                            case .completed,.error:commandLatency.skipped(.terminal)
                            @unknown default:commandLatency.skipped(.unavailable)
                            }
                        }else{commandLatency.skipped(.unavailable)}
                    }
                    #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
                    if busy,let tracked=observedCommand,tracked.identity==proof.pending,
                       latePresentation.offer(run:run,command:tracked.identity,extent:.init(layout:layout,owner:gpuID),tick:session.readout.snapshot.ticks,
                                              nominal:d.timestamp,target:d.targetTimestamp,ready:CACurrentMediaTime(),
                                              allowed:preferences.presentationRate != .fps30){return}
                    #endif
                    guard try session.observeDrawableInterval(run:run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}
                    return
                }
                budget.record(.attemptedDriving)
            }
            try renderCurrent(run:run,timestamp:d.timestamp,first:first)
        }catch CityHeliosRenderFailureX43.drawableUnavailable{
            budget.drawableUnavailable();notice="Waiting for City drawable";diagnostics.issue(.drawableUnavailable);refresh()
        }catch{renderFailed(error,first:firstAttempt);budget.failed();pause("City render: "+String(String(describing:error).prefix(240)));diagnostics.issue(.stageUnavailable)}
    }
    private func renderCurrent(run:CityStageRun,timestamp:Double,first:Bool)throws {
        renderPhase = .baseline
        guard !closing,actualFocus,proof.pending==nil,let session,session.activeRun==run,let layout,let surface,
              layout.stillAttached(root:view,surface:surface,controls:controls),let depth,let gpu,let queue else{
            throw CityHeliosRenderFailureX43.stale
        }
            let started=CACurrentMediaTime()
            renderPhase = .sourceFrame
            guard let f=try session.prepareAsterionSource(run:run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}
            renderPhase = .scenePacket
            guard let submitted=try session.withAsterionScene(f,{p,authority,r,current -> Submission in
                renderPhase = .layerValidation
                let layer=surface.metalLayer
                guard current(),layer.device===queue.device,layer.pixelFormat == .bgra8Unorm_srgb,layer.allowsNextDrawableTimeout,
                      layer.drawableSize.width==CGFloat(depth.width),layer.drawableSize.height==CGFloat(depth.height)else{throw CityHeliosRenderFailureX43.stale}
                renderPhase = .drawableAcquire
                let drawable=try CityHeliosTargetAttemptX43.acquire(current:current,next:{
                    let started=CACurrentMediaTime()
                    defer {self.drawableWait.record(seconds:CACurrentMediaTime()-started)}
                    return layer.nextDrawable()
                })
                renderPhase = .drawableContract
                let color=drawable.texture
                guard drawable.layer===layer,color.device===queue.device,layer.framebufferOnly,color.isFramebufferOnly,
                      CityDrawableAttachmentPolicy.color(color),color.width==depth.width,color.height==depth.height else{throw CityDrawableContractFailure(description:"Expanded City drawable: \(CityDrawableAttachmentPolicy.facts(color)), expected \(depth.width)x\(depth.height)")}
                renderPhase = .commandCreate
                guard let cmd=queue.makeCommandBuffer()else{throw CityHeliosRenderFailureX43.encoderUnavailable}
                renderPhase = .encode
                _=try gpu.encode(p,authority:authority,run:r,command:cmd,color:color,depth:depth,discardDepthAfterPass:true,current:current)
                guard current(),cmd.status == .notEnqueued else{throw CityHeliosRenderFailureX43.stale}
                renderPhase = .identity
                let identity=try session.drawableIdentity(f,resourceOwner:gpuID)
                return .init(identity:identity,command:cmd,drawable:drawable)
            })else{throw CityHeliosRenderFailureX43.stale}
            let i=submitted.identity
            renderPhase = .submitReceipt
            guard proof.submit(i,run:run,view:f.camera.id,tick:f.tick) else{throw CityHeliosRenderFailureX43.stale}
            metrics.submitted(key(i));diagnostics.submitted(key(i))
            let cpu=(CACurrentMediaTime()-started)*1000
            metrics.renderTiming(key(i),milliseconds:cpu);diagnostics.recordWorldCPU(key(i),milliseconds:cpu)
            observedCommand=(i,submitted.command)
            // Timestamp before registration/present/commit, NOT an exact driver queue-entry time.
            let issuedAt=CACurrentMediaTime()
            submitted.command.addCompletedHandler{[weak self] command in
                let arrivedAt=CACurrentMediaTime()
                let gpuStart=command.gpuStartTime,gpuEnd=command.gpuEndTime
                let value=CityStageCommandCompletion(identity:i,status:command.status == .completed ? .completed:.failed,
                    gpuStartTime:gpuStart,gpuEndTime:gpuEnd)
                Task{@MainActor in self?.completed(value,issuedAt:issuedAt,gpuStart:gpuStart,gpuEnd:gpuEnd,arrivedAt:arrivedAt)}
            }
            submitted.drawable.addPresentedHandler{[weak self] drawable in
                let value=CityStageDrawablePresentation(identity:i,presentedTime:drawable.presentedTime)
                Task{@MainActor in self?.presented(value)}
            }
            submitted.command.present(submitted.drawable);submitted.command.commit()
            #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
            if !first{latePresentation.observedCPU(run:run,start:started,end:CACurrentMediaTime())}
            #endif
            if timestamp-lastStatusAt>=0.25{lastStatusAt=timestamp;refresh()}
    }
    #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
    /// One actual prior command has completed. Only an unobserved, exact
    /// interval with live layout/run/owner and measured conservative headroom
    /// can use the normal renderer path; otherwise consume observe-only.
    private func finishLate(_ event:CityStageCommandCompletion,matched:Bool){
        guard matched,latePresentation.slot != nil else{return}
        let currentSession=session
        let live = !closing && actualFocus && proof.canDrive && proof.pending==nil &&
            currentSession?.activeRun==proof.run && configuredExtent==layout?.extent
        let layoutSnapshot=layout.map{LateTarget(layout:$0,owner:gpuID)}
        let decision=latePresentation.terminal(run:live ? currentSession?.activeRun:nil,command:event.identity,
                                                extent:live ? layoutSnapshot:nil,tick:live ? currentSession?.readout.snapshot.ticks:nil,
                                                success:event.completed,consumed:CACurrentMediaTime(),eligible:live)
        renderPhase = .baseline
        do{
            switch decision {
            case .noSlot:return
            case .revoked:
                if live{pause("City source interval expired")}
            case .observe(let slot):
                guard let session=currentSession,let layout,try session.observeDrawableInterval(run:slot.run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}
            case .render(let slot):
                guard let session=currentSession,let layout else{throw CityHeliosRenderFailureX43.stale}
                if drawCadence.permit(at:slot.nominal){
                    budget.reclassifyLateAttempt()
                    try renderCurrent(run:slot.run,timestamp:slot.nominal,first:false)
                }else{
                    guard try session.observeDrawableInterval(run:slot.run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}
                }
            }
        }catch CityHeliosRenderFailureX43.drawableUnavailable{
            budget.drawableUnavailable();notice="Waiting for City drawable";diagnostics.issue(.drawableUnavailable);refresh()
        }catch{renderFailed(error,first:false);budget.failed();pause("City render: "+String(String(describing:error).prefix(240)));diagnostics.issue(.stageUnavailable)}
    }
    #endif
    private func completed(_ event:CityStageCommandCompletion,issuedAt:Double,gpuStart:Double,gpuEnd:Double,arrivedAt:Double){
        let consumedAt=CACurrentMediaTime()
        let result=proof.complete(event)
        if result.matched{
            if observedCommand?.identity==event.identity{
                commandLatency.matchedTerminal(commit:issuedAt,gpuStart:gpuStart,gpuEnd:gpuEnd,handler:arrivedAt,consumed:consumedAt,success:event.completed)
                observedCommand=nil
            }
            metrics.terminal(key(event.identity),success:event.completed,gpuMilliseconds:event.gpuMilliseconds)
            diagnostics.terminal(key(event.identity),success:event.completed,gpuMilliseconds:event.gpuMilliseconds)
        }
        if result.failed{pause("City GPU command failed");diagnostics.issue(.gpuFailed)}
        else{consume(result)}
        #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
        finishLate(event,matched:result.matched)
        #endif
        if closing{finishRetirementIfDrained()}
        else if isViewLoaded,layout==nil{view.setNeedsLayout();refresh()}
        else if result.matched,session?.activeRun==nil{refresh()}
    }
    private func presented(_ event:CityStageDrawablePresentation){consume(proof.presented(event))}
    private func consume(_ result:CityAsterionPresentationProof.Completion){
        guard !closing else{return}
        if let shown=result.shown{
            lastPresentedTick=shown.identity.tick
            metrics.presented(key(shown.identity),at:shown.presentedTime);diagnostics.presented(key(shown.identity),at:shown.presentedTime)
        }
        if let permit=result.permit{
            guard actualFocus,layout != nil,session?.acceptDrawableStart(permit)==true else{pause("First display receipt expired");return}
            renderFailure.acceptedFirstPresentation()
            audioLease=audio?.begin(.city);notice="City · driving";refresh()
        }
    }
    @objc private func recoverPosition(){
        guard mapAdmission.ticket==nil,let session,let run=session.activeRun,proof.canDrive,proof.pending==nil else{return}
        do{_=try session.recover(run:run);clearStreetGuide();pause("Recovered · Resume")}
        catch{notice="Recover unavailable here";refresh()}
    }
    @objc private func restart(){
        guard mapAdmission.ticket==nil,let session,session.activeRun==nil,proof.pending==nil,!uploadPending,actualFocus else{return}
        do{
            try session.restart()
            renderFailure.restarted()
            clearStreetGuide()
            // The new physical owner cannot inherit renderer-bound sort
            // state. Old terminal GPU work was checked above.
            gpu=nil;upload=nil;gpuID=UUID();lastPresentedTick=nil;notice="Restarted · Resume";diagnostics.restart();refresh()
        }catch{notice="Restart unavailable";refresh()}
    }
    @objc private func toggleRecording(){
        guard mapAdmission.ticket==nil,proof.pending==nil else{return}
        pause("Paused · diagnostics")
        if diagnostics.recording{
            sampleResources();resourceTrace.stop();diagnostics.stop(performance:metrics.summary(at:CACurrentMediaTime(),requireFresh:false))
        }else{resourceTrace.begin(at:CACurrentMediaTime());sampleResources();diagnostics.start(sourceRevision:build.sourceRevision,version:build.version,build:build.build)}
        refresh()
    }
    private func sampleResources(){
        resourceTrace.observe(at:CACurrentMediaTime(),force:true){NativePracticeDeviceSampler.sample(device:queue?.device)}
    }
    private let nativeRideSender=NativeRideLogSend()
    @objc private func sendReport(){
        guard actualFocus,!closing else{return}
        nativeRideSender.present(from:self,make:{[weak self] in
            guard let self,self.actualFocus,!self.closing else{return nil}
            var result:Data?;self.captureExplicitReport(forSend:true){result=$0};return result
        },status:{[weak self] text in self?.notice=text;self?.refresh()})
    }
    @objc private func copyReport(){
        captureExplicitReport(forSend:false){data in UIPasteboard.general.string=String(decoding:data,as:UTF8.self)}
    }
    private func captureExplicitReport(forSend:Bool,_ accept:(Data)->Void){
        guard mapAdmission.ticket==nil else{return}
        let perf=metrics.summary(at:CACurrentMediaTime(),requireFresh:false)
        let startupNotice=notice,shown=lastPresentedTick != nil,observedTick=lastPresentedTick,committedTick=session?.readout.snapshot.ticks ?? 0
        let actualBudget=budget,tail=metrics.exportTail(),wait=drawableWait.export(),latency=commandLatency.export()
        // Explicit Copy log only; use one sample even when opt-in recording is off.
        let copyTime=CACurrentMediaTime(),healthAtCopy=NativePracticeDeviceSampler.sample(device:queue?.device)
        pause(forSend ? "Paused · Send log" : "Paused · Copy log")
        if diagnostics.recording {resourceTrace.observe(at:copyTime,force:true){healthAtCopy};resourceTrace.stop();diagnostics.stop(performance:perf)}
        do{
            let data=try diagnostics.hasReport ? diagnostics.export():diagnostics.immediateReport(build:build,performance:perf)
            guard let basePayload=try JSONSerialization.jsonObject(with:data) as? [String:Any] else{throw CityHeliosRenderFailureX43.invalidSharedReceipt}
            let payload=try renderFailure.attaching(to:basePayload)
            var report:[String:Any]=["mode":"cityExpanded","physicalScope":(resources?.domain.label ?? "unavailable")+"-clear-stock-eco-experimental","diagnostics":payload,
                "ticks":committedTick,"cityStartup":["status":startupNotice,"firstFrameDisplayed":shown,"committedTick":committedTick]]
            if let observedTick{report["cityLastPresentedTick"]=observedTick}
            if let stop=session?.routeStopEvidence,let bytes=try? JSONEncoder().encode(stop),let object=try? JSONSerialization.jsonObject(with:bytes){report["cityRouteStop"]=object}
            else if let phase=session?.readout.phase{report["cityLastPhase"]=String(describing:phase)}
            if actualBudget.valid,let bytes=try? JSONEncoder().encode(actualBudget),let obj=try? JSONSerialization.jsonObject(with:bytes){report["frameBudgetLastRun"]=obj}
            if let bytes=try? JSONEncoder().encode(wait),let obj=try? JSONSerialization.jsonObject(with:bytes){report["drawableAcquireLast60"]=obj}
            if let bytes=try? JSONEncoder().encode(tail),let obj=try? JSONSerialization.jsonObject(with:bytes){report["frameTailLast60"]=obj}
            if let bytes=try? JSONEncoder().encode(latency),let obj=try? JSONSerialization.jsonObject(with:bytes){report["commandLatencyLastRun"]=obj}
            if let e=configuredExtent{report["cityRenderExtent"]=["width":e.width,"height":e.height,"scale":Double(e.scale)]}
            if resourceTrace.totalSamples>0,let data=try? JSONEncoder().encode(resourceTrace),let object=try? JSONSerialization.jsonObject(with:data){report["cityResources"]=object}
            if let bytes=try? JSONEncoder().encode(healthAtCopy),let object=try? JSONSerialization.jsonObject(with:bytes){report["cityHealthAtCopy"]=object}
            if !routeStopTrail.entries.isEmpty,let bytes=try? JSONEncoder().encode(routeStopTrail),let object=try? JSONSerialization.jsonObject(with:bytes){report["cityRouteStopTrail"]=object}
            report["metalAllocatedBytes"]=queue?.device.currentAllocatedSize ?? 0
            report["requestedPresentationFPS"]=preferences.presentationRate.logValue
            let encoded=try JSONSerialization.data(withJSONObject:report,options:[.sortedKeys])
            accept(encoded);notice=forSend ? "City log prepared" : "City log copied locally"
        }catch{notice="No City log available"}
        refresh()
    }
    private func guideMotion(_ s:CitySessionSnapshot)->NativeCityGuideMotion?{
        guard let warp=s.recoveryWarp else{return nil}
        let b=s.pose.body
        return .init(point:.init(b.x,b.z),altitude:b.altitude,heading:b.azimuth,groundY:s.ground.y,
                     airborne:b.airborne,terrain:s.ground.kind == .terrain && s.ground.rampID==nil,tick:s.ticks,warp:warp)
    }
    private func clearStreetGuide(){streetGuide.clear();guideFeedback=nil}
    private func observeStreetGuide(_ snapshot:CitySessionSnapshot){
        guard streetGuide.guide != nil else{return}
        guard let motion=guideMotion(snapshot)else{clearStreetGuide();return}
        if let (_,message)=streetGuide.update(motion,stage:gpuID){
            // Independent visual hint, never a route-stop/physics/log event.
            guideFeedback=(message,motion.tick>Int.max-360 ? Int.max:motion.tick+360)
        }
    }
    @objc private func openMap(){
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        guard originalPause==nil else{return}
        #endif
        guard actualFocus,!uploadPending,mapOverlay==nil,mapAdmission.ticket==nil,let session,let resources else{return}
        initialRequested=false
        // Explicit map action stops the live clock, revokes driving input
        // and audio. A pending Metal frame may drain normally; the map
        // does not change or allocate render surfaces.
        pause("Map · Paused")
        guard session.activeRun==nil,session.readout.phase != .retired,
              let atlas=NativeCityMapAtlas.shared else{notice="City map unavailable";refresh();return}
        let readout=session.readout,b=readout.snapshot.pose.body
        guard let frozen=try? NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:readout.snapshot.ticks,
                sealed:resources.domain.tileIDs,resident:readout.physicsTileIDs,atlas:atlas),
              let ticket=mapAdmission.begin(focused:actualFocus,paused:session.activeRun==nil) else{
            notice="City map unavailable · paused";refresh();return
        }
        // This is the current paused Stage/resource owner and exact display ticket.
        // Authenticated route grants are minted here, never by chart selection.
        var authority:NativeCityChartAuthority?
        let guidePose=guideMotion(readout.snapshot)
        let shownGuide=guidePose.flatMap{streetGuide.current(stage:gpuID,motion:$0)}
        if let catalog=NativeCityChartCatalog.shared {
            let identity=NativeCityChartIdentity(mapTicket:ticket,stageOwner:gpuID,revision:UInt64(frozen.tick),pose:frozen)
            var offers=session.namedTravelStops().map{
                NativeCityChartOffer(id:UUID(),identity:identity,key:.site($0.rawValue),verb:.travel)
            }
            if let motion=guidePose,let world=NativeCityStreetGuideWorld.shared,let scope=NativeCityGuideScope(frozen.sealed),resources.physical.heightRoot != nil {
                // Actual original roadside/vista guide, not a challenge or travel grant.
                for id in streetGuide.offerIDs(stage:gpuID,motion:motion,scope:scope,world:world,catalog:catalog){
                    offers.append(.init(id:UUID(),identity:identity,key:.site(id),verb:.guide))
                }
            }
            #if HIGHWAY_TIDAL_LIVE_CANDIDATE
            if onUnifiedTidalRoute != nil,case .paused = session.readout.phase {
                offers.append(.init(id:UUID(),identity:identity,key:.tidal,verb:.startDistrict))
            }
            #endif
            var remaining:[Int]?
            #if HIGHWAY_CITY_EXPANDED_RELICS
            if let hunt=localRelicProgress?.visualHunt{remaining=(0..<9).map{hunt.remaining(zone:$0)}}
            #endif
            let ownerView=NativeCityChartOwnerView(identity:identity,offers:offers,knownPassIDs:[],completedStopIDs:[],
                discoveredNoteIDs:[],relicRemainingByZone:remaining,challengeEnabled:nil,activeSiteID:nil,weather:nil,daily:nil,
                drivers:[],records:nil)
            authority=NativeCityChartAuthority(view:ownerView,catalog:catalog,displayedPose:frozen,
                isCurrent:{[weak self,weak session] candidate in
                    guard let self,let session,self.session === session,self.actualFocus,!self.uploadPending,
                          self.mapAdmission.ticket==ticket,candidate==identity,self.gpuID==identity.stageOwner,
                          session.activeRun==nil,case .paused = session.readout.phase,
                          session.readout.snapshot==readout.snapshot,session.readout.physicsTileIDs==frozen.resident else{return false}
                    return true
                },perform:{[weak self,weak session] offer in
                    if offer.verb == .guide {
                        func refused(_ message:String)->NativeCityChartAuthority.Receipt{.init(grantID:offer.id,identity:identity,outcome:.refused,message:message)}
                        guard let self,let session,self.session === session,self.actualFocus,self.mapAdmission.ticket==ticket,
                              session.activeRun==nil,session.readout.snapshot==readout.snapshot,let motion=self.guideMotion(session.readout.snapshot),
                              let world=NativeCityStreetGuideWorld.shared,let heightRoot=self.resources?.physical.heightRoot,
                              let scope=NativeCityGuideScope(frozen.sealed) else{return refused("Street guide no longer available")}
                        let choice=self.streetGuide.choose(offer,identity:identity,actualStage:self.gpuID,motion:motion,world:world,catalog:catalog,height:{
                            // Isolated, authenticated map-click-only lattice reader.
                            // No live Stage/cache/physics mutation, no I/O while driving.
                            guard let store=try? CityFullHeightStore(fileURL:heightRoot.appendingPathComponent("height.bin"),manifestURL:heightRoot.appendingPathComponent("height.json"))else{return nil}
                            let sampler=NativeCityGuideHeightSampler(scope:scope,read:store.verifiedTile)
                            return sampler.height
                        })
                        guard choice != .refused else{return refused("No covered street route from here · Join a regular avenue or choose another stop")}
                        self.guideFeedback=nil;self.notice=choice == .cleared ? "Street guide cleared · Resume":"Street route ready · Resume"
                        return .init(grantID:offer.id,identity:identity,outcome:.committed,message:self.notice)
                    }
                    if case .site(let id)=offer.key,offer.verb == .travel,let stop=CityNamedTravelStop(rawValue:id) {
                        func refused(_ message:String)->NativeCityChartAuthority.Receipt {
                            .init(grantID:offer.id,identity:identity,outcome:.refused,message:message)
                        }
                        guard let self,let session,self.session === session,self.actualFocus,
                              self.mapAdmission.ticket==ticket,self.proof.pending==nil,!self.uploadPending,
                              session.activeRun==nil else{return refused("Frame still pending · reopen map to retry")}
                        do {
                            _=try session.travelNamedStop(stop)
                            self.clearStreetGuide()
                            // Same physical owner; no new renderer or frame.
                            // The old displayed tick is not an arrival proof.
                            self.revokeMap();self.lastPresentedTick=nil
                            self.notice=stop.title+" · Travel ready · Resume"
                            self.refresh()
                            return .init(grantID:offer.id,identity:identity,outcome:.committed,message:"Travel ready · Resume")
                        } catch {return refused("This stop is not available in the current district")}
                    }
                    var accepted=false
                    #if HIGHWAY_TIDAL_LIVE_CANDIDATE
                    if offer.key == .tidal,offer.verb == .startDistrict {
                        accepted=self?.onUnifiedTidalRoute?()==true
                    }
                    #endif
                    // The coordinator validates its live lease and retires the
                    // old Stage before allocating/starting the next one.
                    if accepted{self?.clearStreetGuide();self?.revokeMap()}
                    return .init(grantID:offer.id,identity:identity,
                        outcome:accepted ? .acceptedForPreparation:.refused,
                        message:accepted ? "Preparing Tidal Switchyard":"Route no longer available")
                })
        }
        let panel=NativeCityMapOverlay(atlas:atlas,snapshot:frozen,interfaceScale:scale.factor,authority:authority,streetGuide:shownGuide,onClose:{[weak self] in self?.closeMap(ticket)})
        mapOverlay=panel;panel.frame=view.bounds;panel.autoresizingMask=[.flexibleWidth,.flexibleHeight]
        hud.accessibilityElementsHidden=true;controls.accessibilityElementsHidden=true
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        originalChrome?.setAccessibilityHidden(true)
        #endif
        view.addSubview(panel);view.bringSubviewToFront(panel)
        UIAccessibility.post(notification:.screenChanged,argument:panel)
        refresh()
    }
    private func closeMap(_ ticket:UUID){
        guard mapAdmission.close(ticket)else{return}
        removeMap()
        if case .paused = session?.readout.phase,session?.readout.phase != .paused(.materialUnavailable){
            if !notice.hasPrefix("Street route ready") && !notice.hasPrefix("Street guide cleared"){notice="Map closed · Resume"}
        }
        else{notice="Map closed · Restart required"}
        view.setNeedsLayout();refresh()
    }
    private func removeMap(){
        mapOverlay?.revokeAuthority();mapOverlay?.removeFromSuperview();mapOverlay=nil
        hud.accessibilityElementsHidden=false;controls.accessibilityElementsHidden=false
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        originalChrome?.setAccessibilityHidden(false)
        #endif
    }
    private func revokeMap(){mapAdmission.revoke();removeMap()}
    @objc private func returnModes(){guard mapAdmission.ticket==nil else{return};onUnifiedReturn?()}
    private func refresh(){
        guard isViewLoaded,!closing else{return}
        let run=session?.activeRun,state=session?.inputStatus,s=session?.readout.snapshot
        let fps=metrics.summary(at:CACurrentMediaTime(),requireFresh:true).presentedFPS.map{String(format:"%.0f FPS",$0)} ?? "— FPS"
        let speed=s.map{Int(($0.pose.body.v*3.6).rounded())} ?? 0
        label.text="\(notice)\n\(speed) km/h · \(fps) · tick \(s?.ticks ?? 0)"
        #if HIGHWAY_CITY_EXPANDED_RELICS
        if let status=session?.expandedRelicStatus {label.text=(label.text ?? "")+" · "+status.label}
        #endif
        play.setTitle(run != nil ? "Pause":requiresStock ? "Stock":"Resume",for:.normal)
        mapButton.isEnabled=actualFocus && session != nil && !uploadPending && mapAdmission.ticket==nil
        play.isEnabled=mapAdmission.ticket==nil && (run != nil || canStart)
        reset.isEnabled=mapAdmission.ticket==nil && session != nil && run==nil && proof.pending==nil && !uploadPending && actualFocus
        recover.isEnabled=mapAdmission.ticket==nil && run != nil && proof.canDrive && proof.pending==nil
        record.setTitle(diagnostics.recording ? "Stop":"Record",for:.normal)
        controls.present(acceptsInput:state?.accepting==true,gasLocked:state?.gasLocked==true,gasLockArming:state?.gasLockArming==true,gasLockProgress:state?.gasLockProgress ?? 0)
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        var bannerTitle="City",bannerDetail:String?="Map ›"
        #endif
        if let s {
            controls.presentNitro(tank:s.controls.assists.tank)
            if let motion=guideMotion(s),let guide=streetGuide.current(stage:gpuID,motion:motion),let world=NativeCityStreetGuideWorld.shared {
                let hint=guide.banner(motion,world:world)
                #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
                bannerTitle=hint.title;bannerDetail=hint.detail
                #else
                originalChrome?.setBanner(title:hint.title,detail:hint.detail)
                #endif
            }else if let atlas=NativeCityMapAtlas.shared {
                let b=s.pose.body
                if b.x.isFinite,b.z.isFinite,abs(b.x)<=1e7,abs(b.z)<=1e7 {
                    #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
                    bannerTitle=atlas.pocket(b.x,b.z) ?? atlas.district(b.x,b.z);bannerDetail="Map ›"
                    #else
                    originalChrome?.setBanner(title:atlas.pocket(b.x,b.z) ?? atlas.district(b.x,b.z),detail:"Map ›")
                    #endif
                }
            }
        }
        if let f=guideFeedback,let tick=s?.ticks,tick>=f.untilTick{guideFeedback=nil}
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        originalChrome?.apply(.init(title:bannerTitle,detail:bannerDetail,speed:s?.pose.body.v,reverse:s?.pose.reverse==true,running:run != nil,
            status:run != nil && notice=="City · driving" ? (guideFeedback?.message ?? fps):notice,canMap:mapButton.isEnabled,canRecover:recover.isEnabled))
        #else
        originalChrome?.update(speed:s?.pose.body.v,reverse:s?.pose.reverse==true,running:run != nil,
            status:run != nil && notice=="City · driving" ? (guideFeedback?.message ?? fps):notice,canMap:mapButton.isEnabled,canRecover:recover.isEnabled)
        #endif
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        originalChrome?.setCameraAvailable(canOpenCameraMenu)
        #endif
        originalPause?.update(canResume:play.isEnabled,canRestart:reset.isEnabled,resumeTitle:requiresStock ? "Stock":"Resume",status:notice,recording:diagnostics.recording)
        #endif
    }
    func retireForUnifiedMode(completion:@escaping(NativeEditionRetirementResult)->Void){
        nativeRideSender.retire()
        guard !closing else{completion(.blocked(retryable:false));return}
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        closeOriginalPause()
        #endif
        closing=true;clearStreetGuide();revokeMap();retirement=completion;link?.invalidate();link=nil;stopAudio();proof.stop()
        #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT
        latePresentation.cut()
        #endif
        session?.setFocused(false);controls.detach();attached=false;layout=nil
        finishRetirementIfDrained()
    }
    private func finishRetirementIfDrained(){
        guard closing,let done=retirement,proof.pending==nil,!uploadPending else{return}
        do{try session?.retire()}catch{retirement=nil;done(.blocked(retryable:false));return}
        #if HIGHWAY_CITY_EXPANDED_RELICS
        localRelicProgress=nil
        #endif
        session=nil;resources=nil;gpu=nil;upload=nil;queue=nil;depth=nil;configuredExtent=nil
        controls.removeFromSuperview();surface?.detachAfterDrain();surface=nil;audio=nil;retirement=nil;onUnifiedReturn=nil
        done(.drained(.init(preparationSettled:true,callbacksRetired:link==nil,inputRetired:!attached,
            submittedWorkDrained:proof.pending==nil,ownedResourcesReleased:session==nil && gpu==nil && surface==nil && resources==nil)))
    }
}
#endif
