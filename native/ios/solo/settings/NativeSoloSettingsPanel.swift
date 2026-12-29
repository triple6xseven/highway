#if canImport(UIKit)
import UIKit

/// Existing Solo menu child. No controller is created until the live parent
/// grants its exact scope. All settings are saved for a qualified owner; this
/// panel does not change a running physics/graphics/audio/camera session.
@MainActor final class NativeSoloSettingsPanel:UIViewController {
    enum Outcome {case saved(NativeSoloSettingsRecord),cancelled}
    private var session:NativeSoloSettingsSession
    private let finish:(Outcome)->Void
    private let refuse:(Error)->Void
    private let isCurrent:@MainActor ()->Bool
    private let stack=UIStackView(),status=UILabel()
    private var closed=false,epoch=UUID()
    private init(session:NativeSoloSettingsSession,isCurrent:@escaping @MainActor ()->Bool,finish:@escaping(Outcome)->Void,refuse:@escaping(Error)->Void){
        self.session=session;self.isCurrent=isCurrent;self.finish=finish;self.refuse=refuse;super.init(nibName:nil,bundle:nil)
    }
    @available(*,unavailable) required init?(coder:NSCoder){fatalError()}
    static func open(in parent:UIViewController,store:NativeSoloSettingsStore,isCurrent:@escaping @MainActor ()->Bool,
                     finish:@escaping(Outcome)->Void,refuse:@escaping(Error)->Void)throws->NativeSoloSettingsPanel {
        guard isCurrent(),!parent.children.contains(where:{$0 is NativeSoloSettingsPanel}) else{throw NativeSoloSettings.Fault.scope}
        let session=try NativeSoloSettingsSession(store:store,isCurrent:isCurrent)
        let panel=NativeSoloSettingsPanel(session:session,isCurrent:isCurrent,finish:finish,refuse:refuse)
        parent.addChild(panel);let v=panel.view!;parent.view.addSubview(v);v.translatesAutoresizingMaskIntoConstraints=false
        let g=parent.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([v.leadingAnchor.constraint(equalTo:g.leadingAnchor),v.trailingAnchor.constraint(equalTo:g.trailingAnchor),v.topAnchor.constraint(equalTo:g.topAnchor),v.bottomAnchor.constraint(equalTo:g.bottomAnchor)])
        panel.didMove(toParent:parent);return panel
    }
    override func viewDidLoad(){
        super.viewDidLoad();view.backgroundColor = .systemBackground;view.accessibilityIdentifier="solo.settings"
        let scroll=UIScrollView();scroll.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(scroll)
        stack.axis = .vertical;stack.spacing=6;stack.translatesAutoresizingMaskIntoConstraints=false;scroll.addSubview(stack)
        let g=view.safeAreaLayoutGuide, cg=scroll.contentLayoutGuide
        NSLayoutConstraint.activate([scroll.leadingAnchor.constraint(equalTo:g.leadingAnchor),scroll.trailingAnchor.constraint(equalTo:g.trailingAnchor),scroll.topAnchor.constraint(equalTo:g.topAnchor),scroll.bottomAnchor.constraint(equalTo:g.bottomAnchor),stack.leadingAnchor.constraint(equalTo:cg.leadingAnchor,constant:12),stack.trailingAnchor.constraint(equalTo:cg.trailingAnchor,constant:-12),stack.topAnchor.constraint(equalTo:cg.topAnchor,constant:8),stack.bottomAnchor.constraint(equalTo:cg.bottomAnchor,constant:-8),stack.widthAnchor.constraint(equalTo:scroll.frameLayoutGuide.widthAnchor,constant:-24)])
        status.numberOfLines=0;status.font = .preferredFont(forTextStyle:.footnote);rebuild()
    }
    private func header(_ title:String){let l=UILabel();l.text=title;l.font = .preferredFont(forTextStyle:.headline);l.accessibilityTraits.insert(.header);stack.addArrangedSubview(l)}
    private func action(_ title:String,id:String,call:@escaping()->Void)->UIButton {
        let b=UIButton(type:.system);b.setTitle(title,for:.normal);b.accessibilityIdentifier=id;b.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        b.addAction(UIAction{_ in call()},for:.touchUpInside);return b
    }
    private func edit(_ exact:NativeSoloSettingsSession.Draft,epoch old:UUID,_ mutate:(inout NativeSoloSettings)->Void){
        guard !closed,old==epoch,isCurrent() else{return}
        do {var next=exact.settings;mutate(&next);_ = try session.preview(next,using:exact);rebuild()}
        catch{status.text="Not saved. This view or setting changed.";refuse(error)}
    }
    private func choice<T:Equatable>(_ name:String,id:String,values:[T],selected:T,label:@escaping(T)->String,mutate:@escaping(inout NativeSoloSettings,T)->Void){
        let old=epoch,draft=session.draft
        let b=UIButton(type:.system);b.accessibilityIdentifier="solo.settings.\(id)";b.setTitle("\(name): \(label(selected))",for:.normal);b.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true;b.showsMenuAsPrimaryAction=true
        b.menu=UIMenu(title:name,children:values.map{v in UIAction(title:label(v),state:v==selected ? .on:.off){[weak self] _ in self?.edit(draft,epoch:old){mutate(&$0,v)}}})
        stack.addArrangedSubview(b)
    }
    private func toggle(_ name:String,id:String,selected:Bool,mutate:@escaping(inout NativeSoloSettings,Bool)->Void){
        choice(name,id:id,values:[false,true],selected:selected,label:{$0 ? "On":"Off"},mutate:mutate)
    }
    private func rebuild(){
        epoch=UUID();for v in stack.arrangedSubviews{stack.removeArrangedSubview(v);v.removeFromSuperview()}
        let s=session.settings
        header("Settings · Solo")
        status.text="Preferences apply only when the actual native drive owner has qualified that option. Saved does not mean installed."
        stack.addArrangedSubview(status)
        header("Drive")
        choice("Handling",id:"handling",values:NativeSoloSettings.Handling.allCases,selected:s.handling,label:{$0.rawValue.capitalized}){$0.selectHandling($1)}
        choice("City mode",id:"cityMode",values:NativeSoloSettings.CityMode.allCases,selected:s.cityMode,label:{$0.rawValue.capitalized}){$0.cityMode=$1}
        choice("Weather",id:"weather",values:NativeSoloSettings.Weather.allCases,selected:s.weather,label:{$0.rawValue.capitalized}){$0.weather=$1}
        header("Controls")
        choice("Control",id:"control",values:NativeSoloSettings.Control.allCases,selected:s.control,label:{$0 == .touch ? "Arrows":$0.rawValue.capitalized}){$0.control=$1}
        choice("Thumb layout",id:"padAnchor",values:NativeSoloSettings.PadAnchor.allCases,selected:s.padAnchor,label:{v in v == .atTouch ? "At touch":v.rawValue.capitalized}){$0.padAnchor=$1}
        toggle("Pull for E-brake",id:"pull",selected:s.driftPull){$0.driftPull=$1};toggle("Push for Nitro",id:"push",selected:s.pushNitro){$0.pushNitro=$1}
        toggle("Left-handed",id:"leftHanded",selected:s.leftHanded){$0.leftHanded=$1}
        toggle("Grip gas",id:"gripGas",selected:s.gripGas){$0.gripGas=$1}
        toggle("Wheel arc",id:"wheelArc",selected:s.wheelArc){$0.wheelArc=$1}
        choice("Steering sensitivity",id:"steerSensitivity",values:Array(stride(from:60,through:170,by:5)),selected:s.analog.steerSensitivity,label:{"\($0)%"}){$0.analog.steerSensitivity=$1}
        choice("Throttle sensitivity",id:"throttleSensitivity",values:Array(stride(from:60,through:170,by:5)),selected:s.analog.throttleSensitivity,label:{"\($0)%"}){$0.analog.throttleSensitivity=$1}
        choice("Brake sensitivity",id:"brakeSensitivity",values:Array(stride(from:60,through:170,by:5)),selected:s.analog.brakeSensitivity,label:{"\($0)%"}){$0.analog.brakeSensitivity=$1}
        choice("Steering curve",id:"steerCurve",values:Array(stride(from:85,through:200,by:5)),selected:s.analog.steerCurve,label:{"\($0)%"}){$0.analog.steerCurve=$1}
        choice("Steady touch",id:"steady",values:Array(stride(from:0,through:100,by:5)),selected:s.analog.steady,label:{"\($0)%"}){$0.analog.steady=$1}
        choice("Dead zone",id:"deadZone",values:Array(0...24),selected:s.analog.deadZone,label:{"\($0)%"}){$0.analog.deadZone=$1}
        choice("Speed assist",id:"speedAssist",values:Array(stride(from:0,through:100,by:5)),selected:s.analog.speedAssist,label:{"\($0)%"}){$0.analog.speedAssist=$1}
        choice("Countersteer",id:"counterAssist",values:Array(stride(from:0,through:100,by:5)),selected:s.analog.counterAssist,label:{"\($0)%"}){$0.analog.counterAssist=$1}
        choice("Steering lock",id:"lockAssist",values:Array(stride(from:0,through:100,by:5)),selected:s.analog.lockAssist,label:{"\($0)%"}){$0.analog.lockAssist=$1}
        choice("Thumb from side",id:"padX",values:Array(stride(from:16,through:40,by:2)),selected:s.analog.padX,label:{"\($0)%"}){$0.analog.padX=$1}
        choice("Thumb from bottom",id:"padY",values:Array(stride(from:16,through:42,by:2)),selected:s.analog.padY,label:{"\($0)%"}){$0.analog.padY=$1}
        choice("Control size",id:"size",values:Array(stride(from:90,through:400,by:10)),selected:s.controlSize,label:{"\($0)%"}){$0.controlSize=$1}
        header("Camera & view")
        choice("Camera",id:"camera",values:NativeSoloCameraCatalogue.ids,selected:s.camera,label:{id in NativeSoloCameraCatalogue.names[NativeSoloCameraCatalogue.ids.firstIndex(of:id)!]}){$0.camera=$1}
        choice("Lens",id:"lens",values:NativeSoloSettings.Lens.allCases,selected:s.lens,label:{$0 == .wide ? "Wide Fisheye":($0 == .og ? "OG Fisheye":"Off")}){$0.lens=$1}
        choice("Wide strength",id:"wide",values:Array(stride(from:0,through:100,by:5)),selected:s.wideStrength,label:{"\($0)%"}){$0.wideStrength=$1}
        choice("Interface size",id:"interface",values:NativeSoloSettings.interfaceChoices,selected:s.interfaceScale,label:{"\($0)%"}){$0.interfaceScale=$1}
        toggle("Reduced motion",id:"smooth",selected:s.smooth){$0.smooth=$1}
        toggle("City camera shake",id:"cityShake",selected:s.cityCameraShake){$0.cityCameraShake=$1}
        toggle("Pass camera",id:"passCamera",selected:s.passCamera){$0.passCamera=$1}
        toggle("Rain effects",id:"rain",selected:s.rainFX){$0.rainFX=$1}
        let cameraEpoch=epoch,cameraDraft=session.draft
        let include=s.cameraCycle.contains(s.camera)
        let editCycle=action(include ? "Remove selected camera from cycle":"Add selected camera to cycle",id:"solo.settings.cameraCycle"){[weak self] in
            self?.edit(cameraDraft,epoch:cameraEpoch){ v in
                if include {if v.cameraCycle.count>1 {v.cameraCycle.removeAll{$0==v.camera}}}
                else if !v.cameraCycle.contains(v.camera){v.cameraCycle.append(v.camera)}
            }
        };stack.addArrangedSubview(editCycle)
        let resetCycle=action("Reset camera cycle",id:"solo.settings.cameraCycleReset"){[weak self] in self?.edit(cameraDraft,epoch:cameraEpoch){$0.cameraCycle=NativeSoloCameraCatalogue.defaultOrder}};stack.addArrangedSubview(resetCycle)
        header("Graphics")
        choice("Quality",id:"quality",values:NativeSoloSettings.Quality.allCases,selected:s.graphics.quality,label:{$0.rawValue.capitalized}){$0.graphics.quality=$1}
        choice("Frame rate",id:"fps",values:NativeSoloSettings.FPS.allCases,selected:s.graphics.target,label:{$0.rawValue.capitalized}){$0.graphics.target=$1}
        choice("Resolution",id:"resolution",values:Array(stride(from:60,through:110,by:5)),selected:s.graphics.resolution,label:{"\($0)%"}){$0.graphics.resolution=$1}
        choice("Anti-aliasing",id:"aa",values:NativeSoloSettings.AA.allCases,selected:s.graphics.aa,label:{$0.rawValue.uppercased()}){$0.graphics.aa=$1}
        choice("Effects",id:"effects",values:NativeSoloSettings.Effects.allCases,selected:s.graphics.effects,label:{$0.rawValue.capitalized}){$0.graphics.effects=$1}
        choice("Reflections",id:"reflections",values:NativeSoloSettings.Reflections.allCases,selected:s.graphics.reflections,label:{$0.rawValue.capitalized}){$0.graphics.reflections=$1}
        choice("Shadows",id:"shadows",values:NativeSoloSettings.Shadows.allCases,selected:s.graphics.shadows,label:{$0.rawValue.capitalized}){$0.graphics.shadows=$1}
        toggle("Adaptive quality",id:"adaptive",selected:s.graphics.adaptiveQuality){$0.graphics.adaptiveQuality=$1}
        toggle("FPS / telemetry",id:"telemetry",selected:s.graphics.telemetry){$0.graphics.telemetry=$1}
        choice("Draw distance",id:"drawDistance",values:NativeSoloSettings.Distance.allCases,selected:s.graphics.drawDistance,label:{$0.rawValue.capitalized}){$0.graphics.drawDistance=$1}
        toggle("Battery saver",id:"saver",selected:s.graphics.saver){$0.graphics.saver=$1}
        toggle("PC profile preference",id:"pc",selected:s.graphics.pc){v,next in v.graphics.pc=next;if next{v.graphics.saver=false}}
        header("Sound")
        toggle("Music preference",id:"music",selected:s.music){$0.music=$1};toggle("Vehicle effects",id:"vehicleEffects",selected:s.effects){$0.effects=$1}
        toggle("Background music preference",id:"backgroundMusic",selected:s.backgroundMusic){$0.backgroundMusic=$1}
        let old=epoch,draft=session.draft
        let cancel=action("Cancel",id:"solo.settings.cancel"){[weak self] in guard let self,self.epoch==old else{return};self.cancelAndClose()}
        let save=action("Save preferences",id:"solo.settings.save"){[weak self] in
            guard let self,!self.closed,self.epoch==old,self.isCurrent() else{return}
            do {let saved=try self.session.confirm(draft);self.close(.saved(saved))}catch{self.status.text="Not saved. Reopen to reload current settings.";self.refuse(error)}
        }
        let row=UIStackView(arrangedSubviews:[cancel,save]);row.axis = .horizontal;row.distribution = .fillEqually;stack.addArrangedSubview(row)
    }
    func cancelAndClose(){guard !closed else{return};session.cancel();close(.cancelled)}
    func retire(){guard !closed else{return};session.cancel();closed=true;epoch=UUID();detach()}
    private func close(_ value:Outcome){guard !closed else{return};closed=true;epoch=UUID();detach();finish(value)}
    private func detach(){willMove(toParent:nil);viewIfLoaded?.removeFromSuperview();removeFromParent()}
}
#endif
