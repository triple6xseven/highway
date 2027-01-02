#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit

@MainActor final class NativeOriginalStageChrome {
    let banner=UIButton(type:.system),status=UILabel(),tools=UIStackView(),speed=UILabel(),menu=UIButton(type:.system)
    private let recover:UIButton?
    private let camera:UIButton?
    private var cameraAvailable=false
    private let hasMap:Bool
    private let fontScale:CGFloat
    private let thumbPreferences:NativeOriginalThumbPreferences?
    private var retired=false
    private var reading:Int?
    private var lastReverse=false
    private var lastRunning:Bool?
    private var lastSafe:CGRect?,lastViewport:CGRect?
    var directViews:[UIView]{[banner,status,tools,speed]}
    init(in root:UIView,title:String,interfaceScale:Int=100,thumbPreferences:NativeOriginalThumbPreferences?=nil,map:(()->Void)?,recover:(()->Void)?,menu:@escaping()->Void,camera:(()->Void)?=nil){
        hasMap=map != nil;fontScale=CGFloat(interfaceScale)/100;self.thumbPreferences=thumbPreferences
        typealias S=NativeOriginalDriveStyle
        self.recover=recover.map{ _ in UIButton(type:.system) };self.camera=camera.map{_ in UIButton(type:.system)}
        banner.accessibilityIdentifier="original.hud.route"
        banner.titleLabel?.font=S.font(14*fontScale);banner.titleLabel?.numberOfLines=2;banner.titleLabel?.textAlignment = .left
        banner.contentHorizontalAlignment = .leading;banner.contentEdgeInsets=UIEdgeInsets(top:3,left:12,bottom:3,right:8)
        banner.titleLabel?.adjustsFontSizeToFitWidth=true;banner.titleLabel?.minimumScaleFactor=0.76
        banner.setTitle(title+(map != nil ? "\nMap ›":""),for:.normal);banner.setTitleColor(S.ink,for:.normal)
        banner.setTitleColor(S.ink,for:.disabled);banner.backgroundColor=S.color(0x100d2c,0.85)
        banner.layer.cornerRadius=12;banner.layer.borderWidth=1;banner.layer.borderColor=S.color(0x6afff8,0.63).cgColor
        if let map {banner.addAction(UIAction{[weak self] _ in guard self?.retired==false else{return};map()},for:.touchUpInside)}else{banner.isEnabled=false;banner.isUserInteractionEnabled=false}
        status.font=S.font(11*fontScale,bold:false);status.textColor=S.ink;status.numberOfLines=2;status.textAlignment = .right
        status.adjustsFontSizeToFitWidth=true;status.minimumScaleFactor=0.72;status.isUserInteractionEnabled=false
        status.accessibilityIdentifier="original.hud.status"
        status.layer.shadowOpacity=0.85;status.layer.shadowRadius=3;status.layer.shadowOffset=CGSize(width:0,height:1)
        speed.font=S.font(30*fontScale,italic:true);speed.textColor=S.ink;speed.textAlignment = .center
        speed.adjustsFontSizeToFitWidth=true;speed.minimumScaleFactor=0.7;speed.isUserInteractionEnabled=false
        speed.layer.shadowOpacity=0.9;speed.layer.shadowRadius=3;speed.layer.shadowOffset=CGSize(width:0,height:1)
        speed.accessibilityIdentifier="original.hud.speed";speed.accessibilityLabel="Speed"
        tools.axis = .horizontal;tools.spacing=8;tools.distribution = .fillEqually
        func round(_ b:UIButton,image:UIImage?,label:String,action:@escaping()->Void){
            b.accessibilityLabel=label;b.backgroundColor=S.color(0x130e2f,0.62);b.layer.cornerRadius=22
            b.layer.borderWidth=1.5;b.layer.borderColor=S.color(0xeceaff,0.46).cgColor
            b.setImage(image,for:.normal);b.imageView?.contentMode = .scaleAspectFit
            b.imageEdgeInsets=UIEdgeInsets(top:9,left:9,bottom:9,right:9)
            b.addAction(UIAction{[weak self] _ in guard self?.retired==false else{return};action()},for:.touchUpInside)
        }
        // Genuine Recover is shown only when the stage actually owns it.
        if let recover,let b=self.recover {round(b,image:S.glyph(.recover,stroke:S.ink),label:"Recover car",action:recover);b.accessibilityIdentifier="original.hud.recover";tools.addArrangedSubview(b)}
        if let camera,let b=self.camera {
            let icon=UIImage(systemName:"camera")
            round(b,image:icon,label:"Camera"){[weak self,weak b] in
                guard let self,let b,!self.retired,!self.tools.isHidden,!b.isHidden,b.isEnabled else{return};camera()
            }
            b.tintColor=S.ink;b.accessibilityIdentifier="original.hud.camera";b.accessibilityHint="Opens the paused driving camera choices"
            if icon==nil {b.setTitle("Cam",for:.normal);b.setTitleColor(S.ink,for:.normal);b.titleLabel?.font=S.font(12)}
            b.isHidden=true;b.isEnabled=false;tools.addArrangedSubview(b)
        }
        round(self.menu,image:S.glyph(.pause,stroke:S.ink),label:"Pause",action:menu)
        self.menu.accessibilityIdentifier="original.hud.pause";tools.addArrangedSubview(self.menu)
        for v in directViews {root.addSubview(v)}
        setBanner(title:title,detail:map != nil ? "Map ›":nil)
        update(speed:nil,reverse:false,running:false,status:"",canMap:false,canRecover:false)
    }
    func layout(in root:UIView) {
        let local=root.safeAreaInsets,outer=root.window?.safeAreaInsets ?? .zero
        let insets=UIEdgeInsets(top:max(local.top,outer.top)+8,left:max(local.left,outer.left)+12,bottom:max(local.bottom,outer.bottom)+8,right:max(local.right,outer.right)+12)
        let safe=root.layoutMarginsGuide.layoutFrame.intersection(root.bounds.inset(by:insets))
        guard safe != lastSafe || root.bounds != lastViewport else{return}
        lastSafe=safe;lastViewport=root.bounds
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        let uniform=true
        #else
        let uniform=false
        #endif
        let full=NativeOriginalStageHUDGeometry.make(safe:safe,map:hasMap,recover:recover != nil,viewport:root.bounds,thumbPreferences:thumbPreferences,unifiedToolReservation:uniform,camera:camera != nil)
        // If a genuinely tiny safe area cannot certify three tools, retain the
        // previous certified driving layout and the real Camera tab in Pause.
        camera?.isHidden=full==nil;syncCamera()
        let fallback=camera != nil && full==nil ? NativeOriginalStageHUDGeometry.make(safe:safe,map:hasMap,recover:recover != nil,viewport:root.bounds,thumbPreferences:thumbPreferences,unifiedToolReservation:uniform):nil
        guard let g=full ?? fallback else{
            banner.frame = .zero;status.frame = .zero;speed.frame = .zero
            tools.frame=CGRect(x:max(safe.minX,safe.maxX-96),y:safe.minY,width:recover == nil ? 44:96,height:44)
            return
        }
        banner.frame=g.banner;status.frame=g.status;tools.frame=g.tools;speed.frame=g.speed
    }
    func update(speed value:Double?,reverse:Bool,running:Bool,status text:String,canMap:Bool,canRecover:Bool) {
        typealias S=NativeOriginalDriveStyle
        if let value,value.isFinite,abs(value)<1000 {
            let kmh=Int((abs(value)*3.6).rounded())
            if reading != kmh || lastReverse != reverse {
                reading=kmh;lastReverse=reverse
                let t=NSMutableAttributedString(string:(reverse ? "R ":"")+String(kmh),attributes:[.font:S.font(30*fontScale,italic:true),.foregroundColor:S.ink])
                t.append(NSAttributedString(string:" km/h",attributes:[.font:S.font(13*fontScale,italic:true),.foregroundColor:S.mint]))
                speed.attributedText=t;speed.accessibilityValue=(reverse ? "Reverse, ":"")+"\(kmh) km/h"
            }
        } else if reading != nil {reading=nil;speed.text=nil;speed.accessibilityValue=nil}
        if status.text != text {status.text=text}
        if lastRunning != running {lastRunning=running;menu.accessibilityLabel=running ? "Pause":"Ride menu"}
        banner.isEnabled=hasMap && canMap
        recover?.isEnabled=canRecover;recover?.alpha=canRecover ? 1:0.45
    }
    #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
    func apply(_ readout:NativeRideHUDReadout){
        setBanner(title:readout.title,detail:readout.detail)
        update(speed:readout.speed,reverse:readout.reverse,running:readout.running,status:readout.status,canMap:readout.canMap,canRecover:readout.canRecover)
    }
    #endif
    func setBanner(title:String,detail:String?=nil){
        typealias S=NativeOriginalDriveStyle
        let text=NSMutableAttributedString(string:title,attributes:[.font:S.font(14*fontScale),.foregroundColor:S.ink])
        if let detail {text.append(NSAttributedString(string:"\n"+detail,attributes:[.font:S.font(10*fontScale),.foregroundColor:S.mint]))}
        if banner.attributedTitle(for:.normal) != text {
            banner.setAttributedTitle(text,for:.normal);banner.setAttributedTitle(text,for:.disabled)
        }
    }
    func setCameraAvailable(_ value:Bool){cameraAvailable=value;syncCamera()}
    private func syncCamera(){if let camera {let enabled=cameraAvailable && !camera.isHidden && !retired;camera.isEnabled=enabled;camera.alpha=enabled ? 1:0.45}}
    func setAccessibilityHidden(_ hidden:Bool){directViews.forEach{$0.accessibilityElementsHidden=hidden}}
    func setHidden(_ hidden:Bool){directViews.forEach{$0.isHidden=hidden}}
    func remove(){retired=true;directViews.forEach{$0.removeFromSuperview()}}
}

/// Modal pause options. Only real owner callbacks, no physics timer/command,
/// and no independent settings persistence. The actual stage is paused before
/// the card is mounted; the owner retires it before any genuine Resume.
@MainActor final class NativeOriginalStagePause {
    private(set) var overlay:NativeOriginalOptionsCard!
    private var tab:NativeOriginalOptionsCard.Tab = .drive
    private let settings:NativeSoloSettings?
    private let appliedRide:NativeRideAppliedPresentation?
    private let liveThumb:NativeOriginalThumbPreferences?
    private let liveGasLock:Bool
    private let liveCamera:NativeOriginalDrivingCamera?
    private let cityCamera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?
    private var lastCityCameraEnabled:Bool?
    private let resume:()->Void,exit:()->Void
    private let restart:(()->Void)?,recover:(()->Void)?
    private let record:(()->Void)?,copy:(()->Void)?,send:(()->Void)?,localRecords:(()->Void)?
    private let resumeButton:UIButton,restartButton:UIButton,recoverButton:UIButton
    private let nextButton:UIButton?,nextAction:(()->Void)?,hideResume:Bool
    private var recordTitle="Record extended log"
    private var disposed=false
    private var contentEpoch=UUID()
    init(in root:UIView,settings:NativeSoloSettings?,interfaceScale:Int=100,liveThumb:NativeOriginalThumbPreferences?=nil,liveGasLock:Bool=true,liveCamera:NativeOriginalDrivingCamera?=nil,exitTitle:String="Exit run",
         resume:@escaping()->Void,exit:@escaping()->Void,restart:(()->Void)?=nil,recover:(()->Void)?=nil,
         record:(()->Void)?=nil,copy:(()->Void)?=nil,send:(()->Void)?=nil,appliedRide:NativeRideAppliedPresentation?=nil,localRecords:(()->Void)?=nil,
         cityCamera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?=nil,initialTab:NativeOriginalOptionsCard.Tab = .drive,
         resultTitle:String?=nil,restartTitle:String="Restart",hideResume:Bool=false,nextTitle:String?=nil,next:(()->Void)?=nil){
        self.tab=initialTab;self.cityCamera=cityCamera;self.settings=settings;self.appliedRide=appliedRide
        self.liveThumb=appliedRide == nil ? liveThumb:appliedRide?.thumb
        self.liveGasLock=appliedRide?.gasLock ?? liveGasLock;self.liveCamera=liveCamera;self.resume=resume;self.exit=exit;self.restart=restart;self.recover=recover
        self.record=record;self.copy=copy;self.send=send;self.localRecords=localRecords
        self.hideResume=hideResume;nextAction=next
        if let nextTitle,next != nil {nextButton=NativeOriginalDriveStyle.button(nextTitle,primary:true)}else{nextButton=nil}
        resumeButton=NativeOriginalDriveStyle.button("Resume",primary:true)
        restartButton=NativeOriginalDriveStyle.button(restartTitle);recoverButton=NativeOriginalDriveStyle.button("Recover car")
        resumeButton.accessibilityIdentifier="original.pause.resume";restartButton.accessibilityIdentifier="original.pause.restart";recoverButton.accessibilityIdentifier="original.pause.recover"
        overlay=NativeOriginalOptionsCard(title:resultTitle ?? "Paused",initial:tab,onClose:{[weak self] in self?.resumeIfAllowed()},onTab:{[weak self] t in self?.tab=t;self?.rebuild()})
        overlay.setInterfaceScale(appliedRide?.preferences.interfaceScale ?? settings?.interfaceScale ?? interfaceScale)
        overlay.frame=root.bounds;overlay.autoresizingMask=[.flexibleWidth,.flexibleHeight];root.addSubview(overlay)
        let exitButton=NativeOriginalDriveStyle.button(exitTitle);exitButton.accessibilityIdentifier="original.pause.exit"
        exitButton.addAction(UIAction{[weak self] _ in guard let self,!self.disposed else{return};self.exit()},for:.touchUpInside)
        restartButton.addAction(UIAction{[weak self] _ in guard let self,!self.disposed,self.restartButton.isEnabled else{return};self.restart?()},for:.touchUpInside)
        recoverButton.addAction(UIAction{[weak self] _ in guard let self,!self.disposed,self.recoverButton.isEnabled else{return};self.recover?()},for:.touchUpInside)
        resumeButton.addAction(UIAction{[weak self] _ in self?.resumeIfAllowed()},for:.touchUpInside)
        var actions=[exitButton];if restart != nil{actions.append(restartButton)};if recover != nil{actions.append(recoverButton)}
        if !hideResume{actions.append(resumeButton)}
        if let nextButton {
            nextButton.accessibilityIdentifier="original.academy.next"
            nextButton.addAction(UIAction{[weak self] _ in guard let self,!self.disposed,self.nextButton?.isEnabled==true else{return};self.nextAction?()},for:.touchUpInside)
            actions.append(nextButton)
        }
        overlay.actions(actions)
        rebuild()
        UIAccessibility.post(notification:.screenChanged,argument:overlay)
    }
    private func resumeIfAllowed(){guard !disposed,!hideResume,resumeButton.isEnabled else{return};resume()}
    private func rebuild(){
        guard !disposed else{return}
        contentEpoch=UUID();let exact=contentEpoch
        func guarded(_ action:(()->Void)?)->(()->Void)? {
            action.map{call in {[weak self] in guard let self,!self.disposed,self.contentEpoch==exact else{return};call()}}
        }
        var groups=NativeOriginalSettingsContent.groups(tab:tab,settings:settings,edit:nil,liveThumb:liveThumb,liveGasLock:liveGasLock,liveCamera:liveCamera,record:guarded(record),copy:guarded(copy),recordTitle:recordTitle,appliedRide:appliedRide)
        if tab == .camera,let cityCamera {
            let enabled=cityCamera.enabled();lastCityCameraEnabled=enabled
            let row=NativeOriginalOptionsCard.choices(["Chase","Close"],selected:cityCamera.selected(),enabled:enabled){[weak self] choice in
                guard let self,!self.disposed,self.contentEpoch==exact,self.tab == .camera,cityCamera.enabled(),cityCamera.choose(choice) else{return}
                self.rebuild()
            }
            row.accessibilityIdentifier="original.pause.cityCamera"
            groups=[NativeOriginalOptionsCard.section("City driving camera",[row],hint:"Applies on Resume. The car stays paused until the new first frame is presented.")]
        }
        if tab == .drive,let localRecords=guarded(localRecords) {
            let b=NativeOriginalDriveStyle.button("Local records")
            b.accessibilityIdentifier="original.pause.localRecords";b.addAction(UIAction{_ in localRecords()},for:.touchUpInside)
            groups.append(NativeOriginalOptionsCard.section("",[b]))
        }
        if tab == .help,let send {
            let b=NativeOriginalDriveStyle.button("Send log")
            b.accessibilityIdentifier="original.help.send";b.addAction(UIAction{[weak self] _ in guard let self,!self.disposed,self.contentEpoch==exact else{return};send()},for:.touchUpInside)
            groups.append(NativeOriginalOptionsCard.section("",[b]))
        }
        overlay.show(groups)
    }
    func update(canResume:Bool,canRestart:Bool,canRecover:Bool=false,resumeTitle:String="Resume",status:String,recording:Bool=false){
        guard !disposed else{return}
        resumeButton.isEnabled=canResume;resumeButton.alpha=canResume ? 1:0.5
        resumeButton.setTitle(resumeTitle,for:.normal)
        restartButton.isEnabled=canRestart;restartButton.alpha=canRestart ? 1:0.5
        recoverButton.isEnabled=canRecover;recoverButton.alpha=canRecover ? 1:0.5
        nextButton?.isEnabled=canRestart;nextButton?.alpha=canRestart ? 1:0.5
        overlay.showStatus(status)
        if tab == .camera,let cityCamera,lastCityCameraEnabled != cityCamera.enabled(){rebuild()}
        let title=recording ? "Stop recording":"Record extended log"
        if title != recordTitle{recordTitle=title;if tab == .help{rebuild()}}
    }
    func logStatus(_ result:String){guard !disposed else{return};overlay.showStatus(result)}
    func remove(){guard !disposed else{return};disposed=true;overlay.removeFromSuperview()}
}
#endif
