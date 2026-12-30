#if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && canImport(UIKit) && canImport(Metal) && !targetEnvironment(simulator)
import UIKit
import Metal
import QuartzCore

/// Same existing Native Lab application, alternative explicitly named City
/// preview. No second window, no extra mode owner, no runtime source traces.
@MainActor private struct CityAsterionProductResources {
    let source:CityX33PreviewResources,physical:CityHeliosProductAssets
    let population:CityAsterionPopulationAssets,placements:CityX44StreetPlacements
    let coreAssets:CityAsterionSceneMetal.CoreAssets,coreLibraries:CityAsterionSceneMetal.CoreLibraries
    let decorationAssets:CityAsterionSceneMetal.DecorationAssets
    init(bundle:Bundle,device:MTLDevice)throws {
        guard let root=bundle.resourceURL else{throw CityX33PreviewResources.Failure.missingResource}
        let initial=try NativeGarageInitialAppearance.read(directory:NativeGarageInitialAppearance.applicationDirectory())
        let stock=try device.makeDefaultLibrary(bundle:bundle)
        let loaded=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:stock,initialAppearance:initial)
        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true))
        let archive=try CityTileArchive(data:p.terrain,scope:.qualifiedAsterionX44)
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:loaded.populationAssets.buildings,
             priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let palms=try CityAdvancedPalmCatalogue.load(data:loaded.populationAssets.palmPlacements,archive:archive)
        let parked=try CityParkedTrafficArchive(data:loaded.populationAssets.parkedMeshes,registry:try CityTrafficRegistry(data:p.registry))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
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
        population = .init(facades:facades,skyline:loaded.populationAssets.skyline,palms:palms,parked:parked,appearance:loaded.appearance,decoration:decor)
        placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        coreAssets = .init(sky:loaded.skyGeometry,palm:loaded.populationAssets.palmPack,palmCatalogue:palms,parked:parked,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json"))
        coreLibraries = .init(player:loaded.player,sky:loaded.sky,palm:loaded.populationLibraries.palm,parked:loaded.populationLibraries.parked)
        decorationAssets = try .init(data:decor,landmarkLibrary:library("Landmarks"),glowLibrary:library("BuildingGlow"),airLibrary:library("BiomeAir"))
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
    private var audio:NativeDriveAudioOwner?,audioLease:NativeDriveAudioOwner.Lease?
    var onUnifiedReturn:(()->Void)?
    private let controls=NativeArrowTouchSurface(frame:.zero)
    private var surface:CityPracticeSurface?,resources:CityAsterionProductResources?,session:CityHeliosProductSession?
    private var queue:MTLCommandQueue?,gpu:CityAsterionSceneMetal?,upload:MTLCommandBuffer?
    private var gpuID=UUID(),proof=CityAsterionPresentationProof()
    private var depth:MTLTexture?,layout:CityPracticeLayout?,configuredExtent:CityPracticeDrawableExtent?
    private var link:CADisplayLink?,focused=false,closing=false,attached=false,initialRequested=true,stockAccepted=false
    private var retirement:((NativeEditionRetirementResult)->Void)?
    private var lastStatusAt = -Double.infinity,notice="Preparing Expanded City"
    private var metrics=CityX33PreviewMetrics(),diagnostics=CityX33PreviewDiagnostics()
    private var resourceTrace=CityResourceTrace()
    private let hud=UIStackView(),label=UILabel(),play=UIButton(type:.system),reset=UIButton(type:.system),
        recover=UIButton(type:.system),record=UIButton(type:.system),copyLog=UIButton(type:.system),back=UIButton(type:.system)
    private let build=CityX33PreviewBuild(version:Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String,
        build:Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String,sourceRevision:Bundle.main.object(forInfoDictionaryKey:"HighwaySourceRevision") as? String)
    init(preferences:NativeSoloAppliedPreferences,audio:NativeDriveAudioOwner?){
        self.preferences=preferences;scale=NativeDrivingHUDScale(preferences);self.audio=audio;super.init(nibName:nil,bundle:nil)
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
        guard actualFocus,attached,layout != nil,let session,session.activeRun==nil,proof.pending==nil,!uploadPending,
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
            (reset,"Restart","city.expanded.restart",#selector(restart)),(record,"Record","city.expanded.record",#selector(toggleRecording)),
            (copyLog,"Copy log","city.expanded.copy",#selector(copyReport)),(back,"Modes","native.edition.return",#selector(returnModes))]
        for (b,title,id,action) in items{
            b.setTitle(title,for:.normal);b.accessibilityIdentifier=id;b.widthAnchor.constraint(greaterThanOrEqualToConstant:scale.target(48)).isActive=true
            b.titleLabel?.font = .systemFont(ofSize:scale.size(12),weight:.semibold);b.titleLabel?.adjustsFontSizeToFitWidth=true;b.titleLabel?.minimumScaleFactor=0.72
            b.addTarget(self,action:action,for:.touchUpInside);hud.addArrangedSubview(b)
        }
        play.isEnabled=false;reset.isEnabled=false;recover.isEnabled=false
        view.addSubview(hud);hud.translatesAutoresizingMaskIntoConstraints=false
        let preferred=hud.widthAnchor.constraint(equalToConstant:max(590,scale.cityMinimumWidth));preferred.priority = .defaultHigh
        NSLayoutConstraint.activate([preferred,hud.centerXAnchor.constraint(equalTo:view.safeAreaLayoutGuide.centerXAnchor),
            hud.topAnchor.constraint(equalTo:view.safeAreaLayoutGuide.topAnchor,constant:3),
            hud.widthAnchor.constraint(lessThanOrEqualTo:view.safeAreaLayoutGuide.widthAnchor,constant:-8),hud.heightAnchor.constraint(equalToConstant:scale.cityHeight)])
        do{
            guard let device=MTLCreateSystemDefaultDevice(),let q=device.makeCommandQueue() else{throw CityX33PreviewResources.Failure.missingResource}
            let r=try CityAsterionProductResources(bundle:.main,device:device)
            let s=try CityHeliosProductSession.openDrawablePreview(r.source.stage.stageAssets,physical:r.physical)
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
            notice=requiresStock ? "Saved look unavailable · Stock": "Expanded City · experimental"
            diagnostics.phase(.pausedInitial)
        }catch{
            notice="Expanded City unavailable: "+String(String(describing:error).prefix(85));diagnostics.phase(.assetsUnavailable)
        }
        refresh()
    }
    override func viewDidAppear(_ animated:Bool){super.viewDidAppear(animated);view.setNeedsLayout();view.layoutIfNeeded()}
    override func viewDidLayoutSubviews(){
        super.viewDidLayoutSubviews()
        guard !closing,let surface,let session,let queue,attached else{return}
        let candidate=CityPracticeLayout.measure(root:view,surface:surface,controls:controls,occupiedHUD:[hud],heading:nil)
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
        pause("Orientation changed")
        super.viewWillTransition(to:size,with:c)
    }
    func focus(_ value:Bool){
        guard !closing else{return}
        focused=value
        if !value{initialRequested=false;pause("Paused · focus lost")}
        session?.setFocused(actualFocus)
        if isViewLoaded{view.setNeedsLayout();refresh()}
    }
    private func stopAudio(){audio?.stop(audioLease);audioLease=nil}
    private func pause(_ message:String){
        link?.invalidate();link=nil;stopAudio()
        if let run=session?.activeRun{_=session?.pause(run:run)}
        proof.stop();metrics.phase(running:false);notice=message;diagnostics.phase(.pausedUser);refresh()
    }
    @objc private func toggle(){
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
            guard proof.begin(run,tick:session.readout.snapshot.ticks,owner:gpuID),
                  try session.openAsterionSource(run:run,terrain:resources.source.composed.terrain,obstacles:resources.source.obstacles,population:resources.population)else{throw CityHeliosRenderFailureX43.scope}
            metrics.phase(running:true);diagnostics.phase(.running)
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
        if diagnostics.recording{resourceTrace.observe(at:CACurrentMediaTime()){NativePracticeDeviceSampler.sample(device:queue.device)}}
        do{
            let first = !proof.canDrive
            if first {
                switch proof.poll(run,time:d.timestamp,uploadReady:upload?.status == .completed){
                case .wait:return
                case .draw:break
                case .drive:break
                case .uploadTimeout,.displayTimeout,.invalidClock:pause("First City display unavailable · Copy log");return
                }
                guard let baseline=session.initialDrawableInterval(run:run),baseline.committed==0,baseline.due==0 else{throw CityHeliosRenderFailureX43.stale}
            }else{
                guard let step=session.advance(at:d.timestamp,run:run),step.readout.phase == .running else{
                    pause("Route limited · Restart or Modes");return
                }
                if proof.pending != nil{
                    guard try session.observeDrawableInterval(run:run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}
                    return
                }
            }
            let started=CACurrentMediaTime()
            guard let f=try session.prepareAsterionSource(run:run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}
            guard let submitted=try session.withAsterionScene(f,{p,authority,r,current -> Submission in
                let layer=surface.metalLayer
                guard current(),layer.device===queue.device,layer.pixelFormat == .bgra8Unorm_srgb,layer.allowsNextDrawableTimeout,
                      layer.drawableSize.width==CGFloat(depth.width),layer.drawableSize.height==CGFloat(depth.height)else{throw CityHeliosRenderFailureX43.stale}
                let drawable=try CityHeliosTargetAttemptX43.acquire(current:current,next:{layer.nextDrawable()})
                guard drawable.layer===layer,drawable.texture.width==depth.width,drawable.texture.height==depth.height,
                      let cmd=queue.makeCommandBuffer()else{throw CityHeliosRenderFailureX43.drawableUnavailable}
                _=try gpu.encode(p,authority:authority,run:r,command:cmd,color:drawable.texture,depth:depth,current:current)
                guard current(),cmd.status == .notEnqueued else{throw CityHeliosRenderFailureX43.stale}
                let identity=try session.drawableIdentity(f,resourceOwner:gpuID)
                return .init(identity:identity,command:cmd,drawable:drawable)
            })else{throw CityHeliosRenderFailureX43.stale}
            let i=submitted.identity
            guard proof.submit(i,run:run,view:f.camera.id,tick:f.tick) else{throw CityHeliosRenderFailureX43.stale}
            metrics.submitted(key(i));diagnostics.submitted(key(i))
            let cpu=(CACurrentMediaTime()-started)*1000
            metrics.renderTiming(key(i),milliseconds:cpu);diagnostics.recordWorldCPU(key(i),milliseconds:cpu)
            submitted.command.addCompletedHandler{[weak self] command in
                let value=CityStageCommandCompletion(identity:i,status:command.status == .completed ? .completed:.failed,
                    gpuStartTime:command.gpuStartTime,gpuEndTime:command.gpuEndTime)
                Task{@MainActor in self?.completed(value)}
            }
            submitted.drawable.addPresentedHandler{[weak self] drawable in
                let value=CityStageDrawablePresentation(identity:i,presentedTime:drawable.presentedTime)
                Task{@MainActor in self?.presented(value)}
            }
            submitted.command.present(submitted.drawable);submitted.command.commit()
            if d.timestamp-lastStatusAt>=0.25{lastStatusAt=d.timestamp;refresh()}
        }catch CityHeliosRenderFailureX43.drawableUnavailable{
            notice="Waiting for City drawable";diagnostics.issue(.drawableUnavailable);refresh()
        }catch{pause("City render: "+String(String(describing:error).prefix(65)));diagnostics.issue(.stageUnavailable)}
    }
    private func completed(_ event:CityStageCommandCompletion){
        let result=proof.complete(event)
        if result.matched{
            metrics.terminal(key(event.identity),success:event.completed,gpuMilliseconds:event.gpuMilliseconds)
            diagnostics.terminal(key(event.identity),success:event.completed,gpuMilliseconds:event.gpuMilliseconds)
        }
        if result.failed{pause("City GPU command failed");diagnostics.issue(.gpuFailed)}
        else{consume(result)}
        if closing{finishRetirementIfDrained()}
        else if isViewLoaded,layout==nil{view.setNeedsLayout();refresh()}
    }
    private func presented(_ event:CityStageDrawablePresentation){consume(proof.presented(event))}
    private func consume(_ result:CityAsterionPresentationProof.Completion){
        guard !closing else{return}
        if let shown=result.shown{
            metrics.presented(key(shown.identity),at:shown.presentedTime);diagnostics.presented(key(shown.identity),at:shown.presentedTime)
        }
        if let permit=result.permit{
            guard actualFocus,layout != nil,session?.acceptDrawableStart(permit)==true else{pause("First display receipt expired");return}
            audioLease=audio?.begin(.city);notice="Expanded City · driving";refresh()
        }
    }
    @objc private func recoverPosition(){
        guard let session,let run=session.activeRun,proof.canDrive,proof.pending==nil else{return}
        do{_=try session.recover(run:run);pause("Recovered · Resume")}
        catch{notice="Recover unavailable here";refresh()}
    }
    @objc private func restart(){
        guard let session,session.activeRun==nil,proof.pending==nil,!uploadPending,actualFocus else{return}
        do{
            try session.restart()
            // The new physical owner cannot inherit renderer-bound sort
            // state. Old terminal GPU work was checked above.
            gpu=nil;upload=nil;gpuID=UUID();notice="Restarted · Resume";diagnostics.restart();refresh()
        }catch{notice="Restart unavailable";refresh()}
    }
    @objc private func toggleRecording(){
        guard proof.pending==nil else{return}
        pause("Paused · diagnostics")
        if diagnostics.recording{
            sampleResources();resourceTrace.stop();diagnostics.stop(performance:metrics.summary(at:CACurrentMediaTime(),requireFresh:false))
        }else{resourceTrace.begin(at:CACurrentMediaTime());sampleResources();diagnostics.start(sourceRevision:build.sourceRevision,version:build.version,build:build.build)}
        refresh()
    }
    private func sampleResources(){
        resourceTrace.observe(at:CACurrentMediaTime(),force:true){NativePracticeDeviceSampler.sample(device:queue?.device)}
    }
    @objc private func copyReport(){
        let perf=metrics.summary(at:CACurrentMediaTime(),requireFresh:false)
        pause("Paused · Copy log")
        if diagnostics.recording {sampleResources();resourceTrace.stop();diagnostics.stop(performance:perf)}
        do{
            let data=try diagnostics.hasReport ? diagnostics.export():diagnostics.immediateReport(build:build,performance:perf)
            let payload=try JSONSerialization.jsonObject(with:data)
            var report:[String:Any]=["mode":"cityExpanded","physicalScope":"36-owner-clear-stock-eco-experimental","diagnostics":payload,
                "ticks":session?.readout.snapshot.ticks ?? 0]
            if let e=configuredExtent{report["cityRenderExtent"]=["width":e.width,"height":e.height,"scale":Double(e.scale)]}
            if resourceTrace.totalSamples>0,let data=try? JSONEncoder().encode(resourceTrace),let object=try? JSONSerialization.jsonObject(with:data){report["cityResources"]=object}
            report["metalAllocatedBytes"]=queue?.device.currentAllocatedSize ?? 0
            let encoded=try JSONSerialization.data(withJSONObject:report,options:[.sortedKeys])
            UIPasteboard.general.string=String(decoding:encoded,as:UTF8.self);notice="City log copied locally"
        }catch{notice="No City log available"}
        refresh()
    }
    @objc private func returnModes(){onUnifiedReturn?()}
    private func refresh(){
        guard isViewLoaded,!closing else{return}
        let run=session?.activeRun,state=session?.inputStatus,s=session?.readout.snapshot
        let fps=metrics.summary(at:CACurrentMediaTime(),requireFresh:true).presentedFPS.map{String(format:"%.0f FPS",$0)} ?? "— FPS"
        let speed=s.map{Int(($0.pose.body.v*3.6).rounded())} ?? 0
        label.text="\(notice)\n\(speed) km/h · \(fps) · tick \(s?.ticks ?? 0)"
        play.setTitle(run != nil ? "Pause":requiresStock ? "Stock":"Resume",for:.normal)
        play.isEnabled=run != nil || canStart
        reset.isEnabled=session != nil && run==nil && proof.pending==nil && !uploadPending && actualFocus
        recover.isEnabled=run != nil && proof.canDrive && proof.pending==nil
        record.setTitle(diagnostics.recording ? "Stop":"Record",for:.normal)
        controls.present(acceptsInput:state?.accepting==true,gasLocked:state?.gasLocked==true,gasLockArming:state?.gasLockArming==true,gasLockProgress:state?.gasLockProgress ?? 0)
    }
    func retireForUnifiedMode(completion:@escaping(NativeEditionRetirementResult)->Void){
        guard !closing else{completion(.blocked(retryable:false));return}
        closing=true;retirement=completion;link?.invalidate();link=nil;stopAudio();proof.stop()
        session?.setFocused(false);controls.detach();attached=false;layout=nil
        finishRetirementIfDrained()
    }
    private func finishRetirementIfDrained(){
        guard closing,let done=retirement,proof.pending==nil,!uploadPending else{return}
        do{try session?.retire()}catch{retirement=nil;done(.blocked(retryable:false));return}
        session=nil;resources=nil;gpu=nil;upload=nil;queue=nil;depth=nil;configuredExtent=nil
        controls.removeFromSuperview();surface?.detachAfterDrain();surface=nil;audio=nil;retirement=nil;onUnifiedReturn=nil
        done(.drained(.init(preparationSettled:true,callbacksRetired:link==nil,inputRetired:!attached,
            submittedWorkDrained:proof.pending==nil,ownedResourcesReleased:session==nil && gpu==nil && surface==nil && resources==nil)))
    }
}
#endif
