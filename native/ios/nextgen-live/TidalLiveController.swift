#if canImport(UIKit) && canImport(MetalKit) && HIGHWAY_TIDAL_LIVE_CANDIDATE
import UIKit
import MetalKit
import QuartzCore

/// Same unified Native Lab slot. It owns exactly one prepared district,
/// one Sport session, one renderer and one MTKView. The menu owner remains
/// the sole owner of mode switch and predecessor retirement.
@MainActor final class TidalLiveController:UIViewController,MTKViewDelegate {
    private let preferences:NativeSoloAppliedPreferences
    private let surface=MTKView(frame:.zero)
    private let hud=TidalLiveHUD(frame:.zero)
    private var session:TidalSportSession?,renderer:TidalLiveMetal?
    private struct Prepared {let district:TidalPreparedDistrict,renderer:TidalLiveMetal,device:MTLDevice}
    private var preparation:Task<Prepared,Error>?
    private var cameraDistrict:TidalPreparedDistrict?
    private var awaitingPreparation=false,closing=false,focused=false,attached=false
    private var firstPresented=false,blocked=false,canRecover=false
    private var epoch=UUID(),clock=TidalLiveClock(),presentation=TidalLivePresentation()
    private var retirement:((NativeEditionRetirementResult)->Void)?
    private var status="Preparing Tidal Switchyard"
    private var rendererDraining=false
    private var diagnostics=TidalLiveDiagnostics()
    var onUnifiedReturn:(()->Void)?
    init(preferences:NativeSoloAppliedPreferences){
        self.preferences=preferences;super.init(nibName:nil,bundle:nil)
    }
    required init?(coder:NSCoder){return nil}
    override var supportedInterfaceOrientations:UIInterfaceOrientationMask{.landscape}
    override var prefersStatusBarHidden:Bool{true}
    override func viewDidLoad(){
        super.viewDidLoad();view.backgroundColor = .black
        surface.translatesAutoresizingMaskIntoConstraints=false;hud.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(surface);view.addSubview(hud)
        NSLayoutConstraint.activate([
            surface.topAnchor.constraint(equalTo:view.topAnchor),surface.bottomAnchor.constraint(equalTo:view.bottomAnchor),
            surface.leadingAnchor.constraint(equalTo:view.leadingAnchor),surface.trailingAnchor.constraint(equalTo:view.trailingAnchor),
            hud.topAnchor.constraint(equalTo:view.topAnchor),hud.bottomAnchor.constraint(equalTo:view.bottomAnchor),
            hud.leadingAnchor.constraint(equalTo:view.leadingAnchor),hud.trailingAnchor.constraint(equalTo:view.trailingAnchor)])
        surface.accessibilityIdentifier="native.tidal.surface"
        surface.colorPixelFormat = .bgra8Unorm_srgb;surface.depthStencilPixelFormat = .depth32Float
        surface.sampleCount=1;surface.framebufferOnly=true;surface.clearDepth=1
        surface.preferredFramesPerSecond=preferences.presentationRate.canyonPreferredFPS
        surface.enableSetNeedsDisplay=false;surface.isPaused=true;surface.delegate=self
        hud.onUserMenu={[weak self] in self?.onUnifiedReturn?()}
        hud.onRecover={[weak self] in self?.recover()}
        hud.onCopyLog={[weak self] in self?.copyLog()}
        hud.setDrivingEnabled(false);hud.configureScale(preferences.interfaceScale);hud.showStatus(status)
        prepare()
    }
    override func viewDidAppear(_ animated:Bool){super.viewDidAppear(animated);attached=true;reconcile()}
    override func viewWillDisappear(_ animated:Bool){super.viewWillDisappear(animated);attached=false;reconcile()}
    private var actualFocus:Bool {
        guard attached,focused,!closing,isViewLoaded,let w=view.window,!view.isHidden else{return false}
        return NativeMenuSceneFocus.canInteract(phaseActive:focused,sceneActive:w.windowScene?.activationState == .foregroundActive)
    }
    private func prepare(){
        guard !closing,preparation==nil,!awaitingPreparation,session==nil else{return}
        awaitingPreparation=true
        let worker=Task.detached(priority:.userInitiated){()throws->Prepared in
            let district=try TidalPreparedDistrict()
            try Task.checkCancellation()
            guard let device=MTLCreateSystemDefaultDevice(),let root=Bundle.main.resourceURL else{throw StageError.resource}
            let world=try Self.library(device,"Tidal"),car=try Self.library(device,"default")
            let render=try TidalLiveMetal(device:device,mesh:district.mesh,districtLibrary:world,carLibrary:car,
                baseURL:root.appendingPathComponent("ZxcMobile.json"),sidecarURL:root.appendingPathComponent("ZxcMobile.materials.json"))
            try Task.checkCancellation()
            return Prepared(district:district,renderer:render,device:device)
        }
        preparation=worker
        // The CPU mesh and contact index are built off the UI thread.
        // Cancellation is not treated as completion: the slot remains
        // retained until the actual preparation task has returned.
        Task { @MainActor [weak self] in
            let result=await worker.result
            guard let self else{return}
            self.preparation=nil;self.awaitingPreparation=false
            if self.closing {self.finishRetirementIfDrained();return}
            do {
                let ready=try result.get()
                let session=try TidalSportSession(prepared:ready.district,road:"sluice-approach",fraction:0)
                self.session=session;self.renderer=ready.renderer;self.cameraDistrict=ready.district;self.surface.device=ready.device
                self.status="Waiting for first Metal frame";self.hud.render(session.snapshot,status:self.status)
                self.reconcile()
            }catch{self.status="Tidal resources unavailable · \(error)";self.blocked=true;self.hud.setDrivingEnabled(false);self.hud.showStatus(self.status);self.showNotice(self.status)}
        }
    }
    private enum StageError:Error {case resource}
    nonisolated private static func library(_ dev:MTLDevice,_ name:String)throws->MTLLibrary {
        guard let url=Bundle.main.url(forResource:name,withExtension:"metallib")else{throw StageError.resource}
        return try dev.makeLibrary(URL:url)
    }
    private lazy var notice:UILabel = {
        let label=UILabel();label.translatesAutoresizingMaskIntoConstraints=false
        label.textColor = .white;label.numberOfLines=0;label.textAlignment = .center
        label.font = .preferredFont(forTextStyle:.callout);label.backgroundColor=UIColor.black.withAlphaComponent(0.82)
        label.isUserInteractionEnabled=false;view.insertSubview(label,belowSubview:hud)
        NSLayoutConstraint.activate([label.centerXAnchor.constraint(equalTo:view.centerXAnchor),label.centerYAnchor.constraint(equalTo:view.centerYAnchor),label.widthAnchor.constraint(lessThanOrEqualTo:view.safeAreaLayoutGuide.widthAnchor,multiplier:0.7)])
        return label
    }()
    private func showNotice(_ text:String?){
        notice.text=text;notice.isHidden=text==nil
    }
    func focus(_ value:Bool){
        guard focused != value else{reconcile();return}
        focused=value;epoch=UUID();firstPresented=false;clock.reset();hud.cancelInput()
        if !value{diagnostics.record(.focusLost)}
        reconcile()
    }
    private func reconcile(){
        guard isViewLoaded else{return}
        if actualFocus && renderer != nil && session != nil && !closing{
            surface.isPaused=false
            // Do not advance physics or accept driving before an actual
            // drawable presentation from this foreground generation.
            if firstPresented && !blocked,let session{try? session.resume(session.lease);hud.setDrivingEnabled(true)}
            hud.setRecoveryEnabled(canRecover && (firstPresented || blocked))
        }else{
            surface.isPaused=true;firstPresented=false;epoch=UUID();clock.reset();hud.cancelInput();hud.setDrivingEnabled(false);hud.setRecoveryEnabled(false)
            if let session{try? session.pause(session.lease)}
        }
    }
    func mtkView(_ view:MTKView,drawableSizeWillChange size:CGSize){
        // Camera projection observes exact drawable pixels; no new GPU
        // mesh or hidden quality downgrade is attached to a layout change.
        guard view===surface else{return}
    }
    func draw(in view:MTKView){
        guard view===surface,actualFocus,let session,let renderer else{return}
        let generation=epoch
        diagnostics.record(.callback)
        if firstPresented && !blocked {
            let advance=clock.advance(at:CACurrentMediaTime())
            diagnostics.committed(0,discarded:advance.discardedSeconds)
            do{
                for _ in 0..<advance.steps{_ = try session.advance(hud.command,lease:session.lease);diagnostics.committed(1,discarded:0)}
            }catch{
                // A genuinely unsupported preview physics path is explicit.
                // This is not a low-FPS safeguard or automatic Recover.
                blocked=true;try? session.pause(session.lease);hud.cancelInput();hud.setDrivingEnabled(false)
                diagnostics.record(.physicsRefused);canRecover=true;hud.setRecoveryEnabled(true);status="Preview contact requires Recover · \(error)"
            }
        }
        let snapshot=session.snapshot,revision=session.revision
        hud.render(snapshot,status:blocked || !firstPresented ? status:nil)
        guard let drawable=view.currentDrawable,let descriptor=view.currentRenderPassDescriptor,
              descriptor.colorAttachments[0].texture === drawable.texture else{diagnostics.record(.missingDrawable);return}
        let width=drawable.texture.width,height=drawable.texture.height
        guard width>0,height>0 else{diagnostics.record(.invalidFrame);return}
        do{
            try session.withFrame(session.lease,tick:snapshot.ticks,revision:revision){_,state in
                guard let frame=presentation.sample(state,revision:revision,width:width,height:height,clearFraction:{[weak self] from,to in self?.cameraClear(from:from,to:to) ?? 1},contactSupport:renderer.contactSupport)else{diagnostics.record(.invalidFrame);return}
                let submission=try renderer.submit(descriptor:descriptor,drawable:drawable,frame:frame,brake:frame.pose.braking){[weak self] event in
                    self?.observed(event,generation:generation)
                }
                diagnostics.record(submission == nil ? .backpressure:.submitted)
            }
        }catch{
            blocked=true;canRecover=false;hud.setRecoveryEnabled(false);try? session.pause(session.lease);hud.setDrivingEnabled(false);hud.cancelInput();diagnostics.record(.failed);status="Metal frame refused · \(error)"
            hud.render(session.snapshot,status:status)
        }
    }
    private var cameraHits=[TidalObstacleField.Hit]()
    private func cameraClear(from:SIMD3<Double>,to:SIMD3<Double>)->Double {
        guard let district=cameraDistrict else{return 1}
        return district.cameraClearFraction(from:from,to:to,hits:&cameraHits)
    }
    private func observed(_ event:TidalLiveMetal.Event,generation:UUID){
        guard !closing,generation==epoch,actualFocus,let session else{return}
        switch event{
        case .presented(_,let presentedAt):
            guard presentedAt.isFinite,presentedAt>0 else{diagnostics.record(.unshown);return}
            diagnostics.record(.presented,time:presentedAt)
            if !firstPresented {
                firstPresented=true;clock.reset();showNotice(nil);if !blocked{status="Tidal · hold here for log"};hud.showStatus(status)
                if !blocked{canRecover=true;try? session.resume(session.lease);hud.setDrivingEnabled(true);hud.setRecoveryEnabled(true)}
            }
        case .failed(_,let detail):
            blocked=true;canRecover=false;hud.setRecoveryEnabled(false);try? session.pause(session.lease);hud.cancelInput();hud.setDrivingEnabled(false);diagnostics.record(.failed);status="Metal command failed · "+detail;hud.render(session.snapshot,status:status)
        case .completed:diagnostics.record(.completed)
        case .unshown:diagnostics.record(.unshown)
        }
    }
    private func recover(){
        guard actualFocus,let session,!closing,canRecover else{return}
        diagnostics.record(.recover);hud.cancelInput();hud.setDrivingEnabled(false);hud.setRecoveryEnabled(false);clock.reset();epoch=UUID();firstPresented=false
        do{
            try session.pause(session.lease);_ = try session.recover(session.lease);presentation.reset();blocked=false
            status="Waiting for recovered frame";hud.render(session.snapshot,status:status)
        }catch{blocked=true;hud.setRecoveryEnabled(canRecover);status="Recover refused · \(error)";hud.render(session.snapshot,status:status)}
    }
    private func copyLog(){
        guard actualFocus,!closing else{return}
        var report=diagnostics.export()
        report["schema"]="highway-tidal-live-v1"
        report["build"]=Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? "unknown"
        report["sourceRevision"]=Bundle.main.object(forInfoDictionaryKey:"HighwaySourceRevision") as? String ?? "unknown"
        report["firstFrameDisplayed"]=firstPresented
        report["status"]=status
        report["committedTick"]=session?.snapshot.ticks ?? 0
        report["renderExtent"]=["width":Int(surface.drawableSize.width),"height":Int(surface.drawableSize.height)]
        report["thermalState"]=ProcessInfo.processInfo.thermalState.rawValue
        report["metalAllocatedBytes"]=surface.device?.currentAllocatedSize ?? 0
        guard let data=try? JSONSerialization.data(withJSONObject:report,options:[.sortedKeys]),let string=String(data:data,encoding:.utf8)else{return}
        UIPasteboard.general.setItems([["public.utf8-plain-text":string]],options:[.localOnly:true])
        hud.showStatus("Local log copied")
    }
    func retireForUnifiedMode(completion:@escaping(NativeEditionRetirementResult)->Void){
        guard retirement==nil,!closing else{completion(.blocked(retryable:false));return}
        retirement=completion;closing=true;epoch=UUID();surface.isPaused=true;surface.delegate=nil;clock.reset()
        hud.cancelInput();hud.retire();preparation?.cancel()
        if let session{do{try session.retire(session.lease)}catch{retirement=nil;completion(.blocked(retryable:false));return}}
        session=nil;cameraDistrict=nil
        if let renderer{
            rendererDraining=true
            renderer.retire{[weak self] in
                guard let self else{return}
                self.renderer=nil;self.rendererDraining=false;self.finishRetirementIfDrained()
            }
        }
        finishRetirementIfDrained()
    }
    private func finishRetirementIfDrained(){
        guard closing,!awaitingPreparation,preparation==nil,!rendererDraining,renderer==nil,session==nil,let done=retirement else{return}
        retirement=nil;surface.device=nil
        done(.drained(.init(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)))
    }
}
#endif
