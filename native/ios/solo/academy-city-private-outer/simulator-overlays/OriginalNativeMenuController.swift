#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit
import CoreText

/// Authentic original UI assets only. No replacement showroom image; the
/// actual native background/render owner is a separate integration.
@MainActor private enum OriginalMenuPaint {
    static func color(_ rgb:UInt32,_ alpha:CGFloat=1)->UIColor {
        UIColor(red:CGFloat(rgb>>16)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:alpha)
    }
    static let night=color(0x0c0924),mint=color(0x67ffeb),pink=color(0xff38a0),line=color(0xd5dcff,0.25)
    static var fontsReady:Bool {OriginalHighwayUI.fontsReady}
    static func font(_ n:CGFloat,bold:Bool=true,script:Bool=false,style:UIFont.TextStyle = .body,
                     trait:UITraitCollection?=nil)->UIFont {
        script ? OriginalHighwayUI.scriptFont(n,style:style,trait:trait):OriginalHighwayUI.font(n,weight:bold ? .bold700:.medium500,style:style,trait:trait)
    }
    static func image(_ asset:OriginalHighwayUI.Asset)->UIImage? {OriginalHighwayUI.image(asset)}
    static func gradient(_ colors:[UIColor],_ points:(CGPoint,CGPoint))->CAGradientLayer {
        let g=CAGradientLayer();g.colors=colors.map(\.cgColor);g.startPoint=points.0;g.endPoint=points.1;return g
    }
}
@MainActor private final class OriginalMenuBackdrop:UIView {
    // Exact CSS overlay colors and orientation, over the native dark base.
    // No synthetic/frozen road, car, or purported live scene.
    private let layers=[
        OriginalMenuPaint.gradient([OriginalMenuPaint.color(0x0e032f,0.50),.clear],(CGPoint(x:0,y:0.22),CGPoint(x:0.42,y:0.42))),
        OriginalMenuPaint.gradient([OriginalMenuPaint.color(0x0c082b,0.61),.clear],(CGPoint(x:0,y:1),CGPoint(x:0.43,y:0.52))),
        OriginalMenuPaint.gradient([OriginalMenuPaint.color(0x140827,0.33),.clear],(CGPoint(x:0.5,y:1),CGPoint(x:0.5,y:0.82)))]
    override init(frame:CGRect){super.init(frame:frame);backgroundColor=OriginalMenuPaint.night;isUserInteractionEnabled=false;for g in layers.reversed(){layer.addSublayer(g)}}
    required init?(coder:NSCoder){nil}
    override func layoutSubviews(){super.layoutSubviews();layers.forEach{$0.frame=bounds}}
}
@MainActor private final class OriginalMenuLogo:UIView {
    private let logo=UIImageView(image:OriginalMenuPaint.image(.logo))
    private let script=UILabel(),underline=UIImageView(image:OriginalMenuPaint.image(.underline))
    override init(frame:CGRect){
        super.init(frame:frame);isUserInteractionEnabled=false;isAccessibilityElement=true;accessibilityLabel="Highway Afterglow"
        logo.contentMode = .scaleAspectFit;underline.contentMode = .scaleAspectFit
        script.text="Afterglow";script.textAlignment = .right;script.textColor=OriginalMenuPaint.color(0xff4eab);script.numberOfLines=1
        for v in [logo,script,underline]{v.isAccessibilityElement=false;addSubview(v)}
        transform=CGAffineTransform(rotationAngle:-5*CGFloat.pi/180)
        script.transform=CGAffineTransform(rotationAngle:-4*CGFloat.pi/180)
        logo.layer.shadowColor=OriginalMenuPaint.color(0x16093d).cgColor;logo.layer.shadowOpacity=0.9;logo.layer.shadowOffset=CGSize(width:0,height:3);logo.layer.shadowRadius=5
        script.layer.shadowColor=OriginalMenuPaint.color(0xf81283).cgColor;script.layer.shadowOpacity=0.9;script.layer.shadowRadius=5;script.layer.shadowOffset = .zero
    }
    required init?(coder:NSCoder){nil}
    override func layoutSubviews(){
        super.layoutSubviews();let w=bounds.width,h=bounds.height,lh=w*87/556
        logo.frame=CGRect(x:0,y:0,width:w,height:lh)
        script.font=OriginalMenuPaint.font(w*0.17,bold:false,script:true,style:.title1,trait:traitCollection)
        script.frame=CGRect(x:w*0.28,y:lh*0.52,width:w*0.68,height:max(26,h-lh*0.52))
        underline.frame=CGRect(x:w*0.39,y:h*0.86,width:w*0.58,height:max(6,h*0.105))
    }
}
@MainActor private final class OriginalMenuDestination:UIButton {
    private let art=UIImageView(),shadeGradient=OriginalMenuPaint.gradient([OriginalMenuPaint.color(0x0d0927),OriginalMenuPaint.color(0x120728,0.72),.clear],(CGPoint(x:0.5,y:1),CGPoint(x:0.5,y:0.27)))
    private let name=UILabel(),detail=UILabel()
    init(title:String,subtitle:String,bytes:OriginalHighwayUI.Asset,accent:Bool,scale:CGFloat,trait:UITraitCollection) {
        super.init(frame:.zero)
        backgroundColor=OriginalMenuPaint.color(0x231641);layer.cornerRadius=13;layer.masksToBounds=true
        layer.borderWidth=1;layer.borderColor=(accent ? OriginalMenuPaint.color(0x76fff9,0.8):OriginalMenuPaint.color(0xd5b9ef,0.69)).cgColor
        art.image=OriginalMenuPaint.image(bytes);art.contentMode = .scaleAspectFill;art.clipsToBounds=true;art.isUserInteractionEnabled=false
        addSubview(art);layer.addSublayer(shadeGradient)
        for t in [name,detail] {t.numberOfLines=0;t.textAlignment = .center;t.isAccessibilityElement=false;t.isUserInteractionEnabled=false}
        name.text=title;name.textColor = .white;name.font=OriginalMenuPaint.font(13*scale,trait:trait)
        detail.text=subtitle;detail.textColor=accent ? OriginalMenuPaint.color(0x9ffbff):OriginalMenuPaint.color(0xe9dcff)
        detail.font=OriginalMenuPaint.font(10*scale,bold:false,style:.caption1,trait:trait)
        let text=UIStackView(arrangedSubviews:[name,detail]);text.axis = .vertical;text.spacing=3; text.isUserInteractionEnabled=false;text.translatesAutoresizingMaskIntoConstraints=false
        addSubview(text)
        NSLayoutConstraint.activate([text.leadingAnchor.constraint(equalTo:leadingAnchor,constant:3),text.trailingAnchor.constraint(equalTo:trailingAnchor,constant:-3),text.bottomAnchor.constraint(equalTo:bottomAnchor,constant:-6),text.topAnchor.constraint(greaterThanOrEqualTo:topAnchor,constant:3)])
        accessibilityLabel=title+", "+subtitle
    }
    required init?(coder:NSCoder){nil}
    override func layoutSubviews(){super.layoutSubviews();art.frame=bounds;shadeGradient.frame=bounds}
}
@MainActor private final class OriginalMenuRouteArt:UIView {
    private let row:NativeSoloRouteRow,mirrored:Bool
    init(_ row:NativeSoloRouteRow,_ direction:NativeSoloDirection){self.row=row;mirrored=direction == .uphill;super.init(frame:.zero);isOpaque=false;isUserInteractionEnabled=false;isAccessibilityElement=false;contentMode = .redraw}
    required init?(coder:NSCoder){nil}
    override func draw(_ rect:CGRect){
        guard let g=UIGraphicsGetCurrentContext(),bounds.width>0,bounds.height>0 else{return}
        let scale=min(bounds.width/120,bounds.height/32)
        g.saveGState();defer{g.restoreGState()}
        g.translateBy(x:(bounds.width-120*scale)/2,y:(bounds.height-32*scale)/2);g.scaleBy(x:scale,y:scale)
        if mirrored{g.translateBy(x:120,y:0);g.scaleBy(x:-1,y:1)}
        func draw(_ points:String,_ color:UIColor,_ width:CGFloat){
            let path=CGMutablePath();var first=true
            for pair in points.split(separator:" "){
                let xy=pair.split(separator:",");guard xy.count==2,let x=Double(xy[0]),let y=Double(xy[1]),x.isFinite,y.isFinite else{continue}
                if first{path.move(to:CGPoint(x:x,y:y));first=false}else{path.addLine(to:CGPoint(x:x,y:y))}
            }
            g.addPath(path);g.setStrokeColor(color.cgColor);g.setLineWidth(width);g.setLineCap(.round);g.setLineJoin(.round);g.strokePath()
        }
        let family:[String:UInt32]=["saltglass":0xffcbab,"kestrel":0xe0e6ea,"vesper":0xb1a6ff,"sunline":0xffb194,"lantern-rest":0xe5c688,"black-sun":0xe6baa1,"eclipse-cathedral":0xf2cfa0,"bassline-highway":0x75fff0]
        let rgb=family[row.family ?? ""] ?? (row.id=="ridge14" ? 0x9edbfc:[1,2].contains(row.index%4) ? 0xff81bd:0x79f4ff)
        draw(row.line,OriginalMenuPaint.color(rgb,row.branches.isEmpty ? 1:0.42),2)
        for b in row.branches{if let c=UInt32(b.color.dropFirst(),radix:16){draw(b.points,OriginalMenuPaint.color(c),1.7)}}
    }
}
/// Same existing menu owner and callback surface. Product activation is
/// explicit via HIGHWAY_NATIVE_ORIGINAL_MENU; no separate UIWindow, app
/// entry, renderer, physics, persistence store, or fake route receipt.
@MainActor final class NativeSoloMenuController:UIViewController {
    private let gate:NativeSoloLaunchGate
    private let requestGarage:((NativeSoloLaunchSnapshot)->Bool)?
    private let requestSettings:((NativeSoloLaunchSnapshot)->Bool)?
    private var state:OriginalMenuSelection
    private var interface=NativeSoloAppliedPreferences.factory
    private var epoch=UUID(),shown:NativeSoloLaunchSnapshot?,message=""
    private var covered=false,renderingHome=false
    private var lastLayout:OriginalNativeMenuLayout?
    private let backdrop=OriginalMenuBackdrop(frame:.zero),home=UIScrollView(),content=UIView(),shade=UIView()
    private var panel:UIView?
    #if HIGHWAY_NATIVE_WORLD_MAP_HOME && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    private var worldMapScope:NativeCityMapReferenceScope?,worldMapChecked=false,worldMapZone:Int?
    private var worldMapTask:Task<Void,Never>?

    #endif
    #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM
    private var showroomSurface:OriginalShowroomSurface?
    private var showroom:OriginalShowroomMetal?
    private var showroomDesired=false,showroomRetiring=false,showroomAttempted=false,showroomFailed=false
    private var showroomWaiters:[@MainActor ()->Void]=[]
    #endif
    var onOwnerAttached:(()->Void)?
    var settingsReadFailed=false
    init(gate:NativeSoloLaunchGate,initialWorld:NativeSoloWorld = .isles,
         initialDirection:NativeSoloDirection = .downhill,initialLastLightBots:Bool=true,
         requestGarage:((NativeSoloLaunchSnapshot)->Bool)?=nil,
         requestSettings:((NativeSoloLaunchSnapshot)->Bool)?=nil) {
        self.gate=gate;self.requestGarage=requestGarage;self.requestSettings=requestSettings
        state=OriginalMenuSelection(world:initialWorld,direction:initialDirection,lastLightBots:initialLastLightBots)
        super.init(nibName:nil,bundle:nil)
    }
    required init?(coder:NSCoder){nil}
    override var supportedInterfaceOrientations:UIInterfaceOrientationMask{.landscape}
    override var prefersStatusBarHidden:Bool{true}
    override func viewDidLoad(){
        super.viewDidLoad();view.backgroundColor=OriginalMenuPaint.night;view.accessibilityIdentifier="native.solo.menu"
        view.addSubview(backdrop);view.addSubview(home);home.addSubview(content)
        home.showsHorizontalScrollIndicator=false;home.alwaysBounceHorizontal=false;home.contentInsetAdjustmentBehavior = .never
        shade.backgroundColor=OriginalMenuPaint.color(0x080423,0.60);view.addSubview(shade);shade.isHidden=true
        refreshOwner()
    }
    override func viewDidAppear(_ animated:Bool){super.viewDidAppear(animated);onOwnerAttached?()}
    override func viewDidLayoutSubviews(){
        super.viewDidLayoutSubviews();backdrop.frame=view.bounds;home.frame=view.bounds;shade.frame=view.bounds
        #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM
        showroomSurface?.frame=view.bounds
        #endif
        let a=view.safeAreaInsets,r=view.bounds
        let l=OriginalNativeMenuLayout.frame(width:r.width,height:r.height,insets:.init(top:a.top,left:a.left,bottom:a.bottom,right:a.right),scale:CGFloat(interface.scale),largerText:traitCollection.preferredContentSizeCategory.isAccessibilityCategory)
        if l != lastLayout{lastLayout=l;render()}
    }
    override func traitCollectionDidChange(_ previousTraitCollection:UITraitCollection?){
        super.traitCollectionDidChange(previousTraitCollection)
        if previousTraitCollection?.preferredContentSizeCategory != traitCollection.preferredContentSizeCategory {lastLayout=nil;viewIfLoaded?.setNeedsLayout()}
    }
    func configureInterface(_ value:NativeSoloAppliedPreferences){
        guard value != interface else{return};interface=value;lastLayout=nil;viewIfLoaded?.setNeedsLayout()
    }
    func setSettingsCovered(_ value:Bool){covered=value;applyCoverage()}
    private func applyCoverage(){
        guard isViewLoaded else{return}
        home.isUserInteractionEnabled = !covered && state.page == .home
        home.accessibilityElementsHidden=covered || state.page != .home
        shade.isUserInteractionEnabled = !covered && state.page != .home
        shade.accessibilityElementsHidden=covered
        #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM
        showroom?.setAnimating(showroomDesired && !covered && state.page == .home)
        #endif
    }
    func refreshOwner(resetToHome:Bool=false){
        if resetToHome{state.page = .home;home.setContentOffset(.zero,animated:false)}
        shown=gate.present();message="";if isViewLoaded{render()}
    }
    func invalidateOwnerPresentation(){gate.invalidatePresentation();shown=nil;epoch=UUID();if isViewLoaded{render()}}
    func retireOwner(){
        #if HIGHWAY_NATIVE_WORLD_MAP_HOME && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        worldMapTask?.cancel();worldMapTask=nil
        #endif
        gate.retire();shown=nil;epoch=UUID();if isViewLoaded{render()}
    }
    private var size:CGFloat{CGFloat(interface.scale)}
    #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM
    /// Actual host invokes this only while the real foreground menu is
    /// attached. No extra physics/Stage/scene owner.
    var hasShowroomResources:Bool {showroom != nil}
    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
    struct AcademyOuterShowroomReadout:Codable {let submitted,completed,physicalPresented:Int;let ownsResources:Bool}
    var academyOuterShowroomReadout:AcademyOuterShowroomReadout? {
        showroom.map{.init(submitted:$0.submitted,completed:$0.completed,physicalPresented:$0.actualPresented,ownsResources:$0.hasResources)}
    }
    #endif
    func setShowroomActive(_ active:Bool){
        showroomDesired=active
        if !active{showroomAttempted=false;retireShowroom({});return}
        guard isViewLoaded,view.window != nil,!showroomRetiring else{return}
        if showroom==nil && !showroomAttempted {
            showroomAttempted=true
            let surface=OriginalShowroomSurface(frame:view.bounds)
            view.insertSubview(surface,belowSubview:backdrop)
            surface.setNeedsLayout();surface.layoutIfNeeded()
            do{
                let presentation=try OriginalShowroomMetal(surface:surface)
                showroomSurface=surface;showroom=presentation;showroomFailed=false
                backdrop.backgroundColor = .clear
                presentation.onFault={[weak self,weak presentation] in
                    guard let self,let presentation,self.showroom===presentation else{return}
                    self.showroomFailed=true;self.retireShowroom({});self.render()
                }
            }catch{
                surface.removeFromSuperview();showroomFailed=true;render()
            }
        }
        showroom?.setAnimating(showroomDesired && !covered && state.page == .home)
    }
    /// Real GPU terminal or no pending command only; retains surface and
    /// owner until safe. A later real menu attachment may create a fresh one.
    func retireShowroom(_ done:@escaping @MainActor ()->Void){
        showroomDesired=false
        guard let current=showroom else{done();return}
        showroomWaiters.append(done)
        guard !showroomRetiring else{return};showroomRetiring=true
        current.retire{[weak self,weak current] in
            guard let self,let current,self.showroom===current else{return}
            self.showroom=nil;self.showroomSurface?.removeFromSuperview();self.showroomSurface=nil
            self.backdrop.backgroundColor=OriginalMenuPaint.night;self.showroomRetiring=false
            self.showroomAttempted=self.showroomFailed
            let callbacks=self.showroomWaiters;self.showroomWaiters.removeAll()
            // Leave the terminal/retire call stack first: the old renderer
            // and its strong local GPU resource references can release
            // before a callback constructs the next gameplay owner.
            Task { @MainActor [weak self] in
                for f in callbacks{f()}
                if let self,self.showroomDesired{self.setShowroomActive(true)}
            }
        }
    }
    #endif
    private func text(_ text:String,_ points:CGFloat,bold:Bool=true,color:UIColor = .white)->UILabel {
        let l=UILabel();l.text=text;l.font=OriginalMenuPaint.font(points*size,bold:bold,trait:traitCollection);l.textColor=color;l.numberOfLines=0;l.isAccessibilityElement=true;return l
    }
    private func row(_ views:[UIView],weights:[CGFloat]?=nil,gap:CGFloat=6)->UIStackView {
        let s=UIStackView(arrangedSubviews:views);s.axis = .horizontal;s.spacing=gap
        if let weights,weights.count==views.count {
            for i in 1..<views.count{let c=views[i].widthAnchor.constraint(equalTo:views[0].widthAnchor,multiplier:weights[i]/weights[0]);c.priority = .defaultHigh;c.isActive=true}
        }else{s.distribution = .fillEqually}
        return s
    }
    private func column(_ views:[UIView],gap:CGFloat=6)->UIStackView{
        let s=UIStackView(arrangedSubviews:views);s.axis = .vertical;s.spacing=gap;return s
    }
    private func attach(_ b:UIButton,id:String,enabled:Bool,selected:Bool=false,action:@escaping @MainActor ()->Void){
        let e=epoch,p:OriginalMenuPage=renderingHome ? .home:state.page
        b.accessibilityIdentifier=id;b.isEnabled=enabled
        if !enabled{b.accessibilityHint="Not available in the current native build"}
        if selected{b.accessibilityTraits.insert(.selected)}
        b.addAction(UIAction{[weak self,weak b] _ in
            guard let self,let b,b.isEnabled,self.epoch==e,self.state.page==p,!self.covered,
                  self.viewIfLoaded?.window != nil,b.isDescendant(of:self.view)else{return}
            action()
        },for:.primaryActionTriggered)
    }
    private func button(_ title:String,_ subtitle:String?=nil,icon:OriginalHighwayUI.Asset?=nil,id:String,enabled:Bool=true,
                        selected:Bool=false,accent:UIColor?=nil,round:Bool=false,leading:Bool=false,action:@escaping @MainActor ()->Void)->UIButton{
        let b=UIButton(type:.system);var c=UIButton.Configuration.plain()
        c.title=title;c.subtitle=subtitle;c.titlePadding=3;c.titleAlignment = leading ? .leading:.center
        let font=OriginalMenuPaint.font(14*size,trait:traitCollection),sub=OriginalMenuPaint.font(11*size,bold:false,style:.caption1,trait:traitCollection)
        c.titleTextAttributesTransformer=UIConfigurationTextAttributesTransformer{v in var x=v;x.font=font;return x}
        c.subtitleTextAttributesTransformer=UIConfigurationTextAttributesTransformer{v in var x=v;x.font=sub;return x}
        if let icon{c.image=OriginalHighwayUI.icon(icon);c.imagePadding=4;c.imagePlacement = .leading}
        c.baseForegroundColor=selected ? OriginalMenuPaint.night:(accent ?? .white)
        c.contentInsets=NSDirectionalEdgeInsets(top:3,leading:4,bottom:3,trailing:4)
        b.configuration=c;b.titleLabel?.numberOfLines=0;b.backgroundColor=selected ? OriginalMenuPaint.color(0xbaadf6):OriginalMenuPaint.color(0x150d32,0.85)
        b.layer.cornerRadius=round ? 22:10;b.layer.borderColor=(selected ? OriginalMenuPaint.mint:OriginalMenuPaint.line).cgColor;b.layer.borderWidth=1
        // Original disabled color is retained, no lock art or grey cards.
        b.configurationUpdateHandler={b in b.alpha=b.isEnabled ? 1:0.80}
        b.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true;b.widthAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
        if title.isEmpty{b.accessibilityLabel=id=="native.solo.settings" ? "Settings":id=="native.solo.sound" ? "Sound":"Close"}
        attach(b,id:id,enabled:enabled,selected:selected,action:action);return b
    }
    private func launch(_ choice:NativeSoloChoice?,snapshot:NativeSoloLaunchSnapshot?){
        guard let choice,let snapshot else{return}
        do{
            let result=try gate.request(choice,from:snapshot)
            if result == .acceptedForPreparation,case let .downhill(p)=choice{state.selectPassAfterAdmission(p)}
            shown=nil;message=result == .acceptedForPreparation ? "Preparing streets…":"Current mode unavailable"
        }catch{shown=gate.present();message="Selection expired"}
        render()
    }
    private func show(_ p:OriginalMenuPage){state.open(p);message="";render()}
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    func showAcademyAfterReturn(){show(.academy)}
    #endif
    private func close(){state.close();message="";render()}
    private func choice(_ c:NativeSoloChoice,_ title:String,_ detail:String,icon:OriginalHighwayUI.Asset?=nil)->UIButton{
        let snapshot=shown,offer=OriginalNativeMenuPolicy.exactOffer(c,snapshot)
        return button(title,detail,icon:icon,id:"native.solo.choice."+c.stableID,enabled:offer != nil,leading:true){[weak self] in self?.launch(offer,snapshot:snapshot)}
    }
    private func homeButton(_ title:String,_ subtitle:String?=nil,_ icon:OriginalHighwayUI.Asset?=nil,id:String,enabled:Bool=true,action:@escaping @MainActor ()->Void)->UIButton{
        button(title,subtitle,icon:icon,id:id,enabled:enabled,action:action)
    }
    private func render(){
        guard isViewLoaded,let l=lastLayout else{return}
        epoch=UUID();content.subviews.forEach{$0.removeFromSuperview()};panel?.removeFromSuperview();panel=nil
        home.contentSize=CGSize(width:view.bounds.width,height:l.contentHeight);content.frame=CGRect(origin:.zero,size:home.contentSize)
        renderingHome=true;renderHome(l);renderingHome=false;shade.isHidden=state.page == .home
        if !shade.isHidden{renderPanel(l)}
        applyCoverage()
    }
    private func renderHome(_ l:OriginalNativeMenuLayout){
        let s=shown,active=s != nil,city=OriginalNativeMenuPolicy.city(s)
        let header=row([
            homeButton("Split screen",nil,.splitScreen,id:"native.solo.splitStart",enabled:false){},
            homeButton("Lobby",id:"native.solo.partyInvite",enabled:false){},
            homeButton("VHS","DEMO",id:"native.solo.menuVhs",enabled:false){},
            button("",icon:.sound,id:"native.solo.sound",enabled:false,round:true){},
            button("",icon:.gear,id:"native.solo.settings",enabled:active && requestSettings != nil,round:true){[weak self] in
                guard let self,let s,self.gate.present()==s else{return}
                if self.requestSettings?(s)==true{self.invalidateOwnerPresentation()}else{self.message="Settings unavailable";self.render()}
            }],weights:[1.35,1,1,0.7,0.7],gap:5)
        header.frame=l.header;content.addSubview(header)
        let logo=OriginalMenuLogo(frame:l.logo);content.addSubview(logo)
        let free=text("FREE ROAM",14,color:.white),help=text("Solo drive",11,bold:false)
        let heading=column([free,help],gap:2)
        let network=row([button("Solo",id:"native.solo.net.solo",enabled:active,selected:true){},
                         button("LAN",id:"native.solo.net.lan",enabled:false){},
                         button("Global online",id:"native.solo.net.global",enabled:false){}],weights:[1,1,1.8],gap:2)
        network.backgroundColor=OriginalMenuPaint.color(0x0d0a25,0.93);network.layer.cornerRadius=13
        let netRow=row([heading,network],weights:[1,2.4],gap:4)
        func card(_ id:String,_ subtitle:String,_ art:OriginalHighwayUI.Asset,_ enabled:Bool,_ accent:Bool,_ action:@escaping @MainActor ()->Void)->UIButton {
            let item=NativeSoloLaunchSource.menuRows.first{$0.id==id}!
            let b=OriginalMenuDestination(title:item.title,subtitle:subtitle,bytes:art,accent:accent,scale:size,trait:traitCollection)
            attach(b,id:"native.solo.original."+id,enabled:enabled,action:action);return b
        }
        let highway=OriginalNativeMenuPolicy.exactOffer(.highway(state.world),s)
        let routeList=card("downhill",NativeSoloLaunchSource.routes[state.selectedPass].name,.rideTouge,active,false){[weak self] in self?.show(.passes)}
        #if HIGHWAY_NATIVE_WORLD_MAP_HOME && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        let cityCard=card("city","World map",.rideCity,active,true){[weak self] in self?.openWorldMap(snapshot:s)}
        #else
        let cityCard=card("city","Open city",.rideCity,city != nil,true){[weak self] in self?.launch(city,snapshot:s)}
        #endif
        let cards=row([card("arcade",state.world.title,.rideHighway,highway != nil,false){[weak self] in self?.launch(highway,snapshot:s)},cityCard,routeList],weights:[1,1.28,1],gap:7)
        let garageName=s?.driver.vehicleID==31 ? "ZXC mobile":"Garage"
        let garage=UIButton(type:.system);garage.layer.cornerRadius=10;garage.layer.borderWidth=1;garage.layer.borderColor=OriginalMenuPaint.color(0xffc1f8,0.43).cgColor;garage.backgroundColor=OriginalMenuPaint.color(0x241241)
        let carIcon=UIImageView(image:OriginalHighwayUI.icon(.car));carIcon.tintColor=OriginalMenuPaint.mint;carIcon.contentMode = .scaleAspectFit
        carIcon.widthAnchor.constraint(equalToConstant:18).isActive=true
        let garageText=column([text("GARAGE",9,color:OriginalMenuPaint.color(0xd5ceed)),text(garageName,13)],gap:2)
        let inner=UIStackView(arrangedSubviews:[carIcon,garageText]);inner.spacing=4;inner.alignment = .center;inner.isUserInteractionEnabled=false;inner.translatesAutoresizingMaskIntoConstraints=false
        garage.addSubview(inner);NSLayoutConstraint.activate([inner.leadingAnchor.constraint(equalTo:garage.leadingAnchor,constant:5),inner.trailingAnchor.constraint(equalTo:garage.trailingAnchor,constant:-5),inner.topAnchor.constraint(equalTo:garage.topAnchor,constant:3),inner.bottomAnchor.constraint(equalTo:garage.bottomAnchor,constant:-3),garage.heightAnchor.constraint(greaterThanOrEqualToConstant:44)])
        garage.accessibilityLabel="Garage, "+garageName
        attach(garage,id:"native.solo.garage",enabled:active && requestGarage != nil){[weak self] in
            guard let self,let s,self.gate.present()==s else{return}
            if self.requestGarage?(s)==true{self.invalidateOwnerPresentation()}else{self.message="Garage unavailable";self.render()}
        }
        let online=button("Online",icon:.online,id:"native.solo.online",enabled:false,accent:OriginalMenuPaint.night){}
        online.backgroundColor=OriginalMenuPaint.color(0x64ffeb);online.layer.borderColor=OriginalMenuPaint.color(0xbaffff).cgColor
        let launchBar=row([garage,homeButton("Events",nil,.cup,id:"native.solo.events",enabled:active){[weak self] in self?.show(.events)},online],weights:[1,1,1.13],gap:6)
        var support=message
        if support.isEmpty {
            var routes:[String]=[]
            if city != nil{routes.append("City")}
            if !OriginalNativeMenuPolicy.admittedPasses(s,.downhill).isEmpty{routes.append("Midnight Touge")}
            support=routes.isEmpty ? "Preparing native menu…":"Available now: "+routes.joined(separator:" · ")
        }
        if settingsReadFailed{support+=" · Settings unavailable"}
        #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM
        if showroomFailed{support+=" · Showroom unavailable"}
        #endif
        if !OriginalMenuPaint.fontsReady || [OriginalHighwayUI.Asset.rideCity,.rideTouge,.rideHighway].contains(where:{OriginalMenuPaint.image($0)==nil}){support+=" · Original artwork unavailable"}
        let status=text(support,11,bold:false,color:OriginalMenuPaint.color(0xd5ceed));status.accessibilityIdentifier="native.solo.status"
        let frames=[netRow,cards,launchBar,status] as [UIView]
        let heights=[l.networkHeight,l.destinationHeight,l.launchHeight,l.statusHeight];var y=l.grid.minY
        for (i,v) in frames.enumerated(){v.frame=CGRect(x:l.grid.minX,y:y,width:l.grid.width,height:heights[i]);content.addSubview(v);y+=heights[i]+l.spacing}
    }
    private func modalGrid(_ items:[UIView],columns:Int,gap:CGFloat=8)->UIStackView{
        let result=column([],gap:gap);let n=max(1,columns)
        for i in stride(from:0,to:items.count,by:n){
            var v=Array(items[i..<min(i+n,items.count)]);while v.count<n{v.append(UIView())};result.addArrangedSubview(row(v,gap:gap))
        }
        return result
    }
    private func routeCard(_ r:NativeSoloRouteRow)->UIButton {
        let s=shown,p=OriginalNativeMenuPolicy.pass(r,state.direction),offer=p.flatMap{OriginalNativeMenuPolicy.exactOffer(.downhill($0),s)}
        let b=UIButton(type:.system);b.backgroundColor=OriginalMenuPaint.color(0xd6baff,0.05);b.layer.cornerRadius=12;b.layer.borderWidth=1;b.layer.borderColor=OriginalMenuPaint.color(0xbea6ef,0.27).cgColor
        let art=OriginalMenuRouteArt(r,state.direction);art.heightAnchor.constraint(equalToConstant:24).isActive=true
        let title=text(r.name,14),detail=text(r.subtitle+(r.shared ? "":" · Solo"),11,bold:false,color:OriginalMenuPaint.color(0xc5bcdc))
        title.textAlignment = .center;detail.textAlignment = .center
        let box=column([art,title,detail],gap:3);box.translatesAutoresizingMaskIntoConstraints=false;box.isUserInteractionEnabled=false
        b.addSubview(box);NSLayoutConstraint.activate([box.leadingAnchor.constraint(equalTo:b.leadingAnchor,constant:6),box.trailingAnchor.constraint(equalTo:b.trailingAnchor,constant:-6),box.topAnchor.constraint(equalTo:b.topAnchor,constant:5),box.bottomAnchor.constraint(equalTo:b.bottomAnchor,constant:-5),b.heightAnchor.constraint(greaterThanOrEqualToConstant:70)])
        b.accessibilityLabel=r.name+", "+r.subtitle
        attach(b,id:"native.solo.original.pass."+r.id,enabled:offer != nil){[weak self] in self?.launch(offer,snapshot:s)}
        return b
    }
    private func directionRow()->UIStackView {
        row(NativeSoloDirection.allCases.map{ d in button(d.title,id:"native.solo.direction.\(d.rawValue)",selected:state.direction==d,accent:d == .uphill ? OriginalMenuPaint.pink:OriginalMenuPaint.mint){[weak self] in self?.state.direction=d;self?.render()} })
    }
    #if HIGHWAY_NATIVE_WORLD_MAP_HOME && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    private func openWorldMap(snapshot:NativeSoloLaunchSnapshot?){
        guard let snapshot,gate.present()==snapshot,state.page == .home,!covered else{return}
        show(.worldMap)
        if !worldMapChecked,worldMapTask==nil {
            // Once per real Home owner: bounded immutable manifest only,
            // off the UI thread. No physical world/GPU construction.
            let worker=Task.detached(priority:.userInitiated){try? NativeCityHomeMapSource.installed()}
            worldMapTask=Task { @MainActor [weak self] in
                let checked=await worker.value
                guard !Task.isCancelled,let self else{return}
                self.worldMapScope=checked;self.worldMapChecked=true;self.worldMapTask=nil
                if self.state.page == .worldMap,self.shown != nil,self.viewIfLoaded?.window != nil {self.render()}
            }
        }
    }
    private func renderWorldMap(){
        let s=shown,exact=epoch,choice=OriginalNativeMenuPolicy.city(s)
        let tidal:Bool
        #if HIGHWAY_TIDAL_LIVE_CANDIDATE
        tidal=s?.offers[.tidal] == .tidalPreview
        #else
        tidal=false
        #endif
        func current(_ owner:NativeSoloMenuController)->Bool {guard let s else{return false};return owner.epoch==exact && owner.state.page == .worldMap && !owner.covered && owner.viewIfLoaded?.window != nil && owner.gate.present()==s}
        let map=NativeCityHomeWorldMapPanel(atlas:NativeCityMapAtlas.shared,scope:worldMapScope,checking:!worldMapChecked,zone:worldMapZone,interfaceScale:size,
            canDrive:choice != nil,canTidal:tidal,onClose:{[weak self] in
                guard let self,self.epoch==exact,self.state.page == .worldMap else{return};self.close()
            },onDrive:{[weak self] in
                guard let self,current(self),self.worldMapScope != nil else{return};self.launch(choice,snapshot:s)
            },onTidal:{[weak self] in
                #if HIGHWAY_TIDAL_LIVE_CANDIDATE
                guard let self,current(self),tidal else{return};self.launch(.tidal,snapshot:s)
                #endif
            },onZone:{[weak self] n in guard let self,self.epoch==exact,self.state.page == .worldMap else{return};self.worldMapZone=n})
        map.frame=shade.bounds;map.autoresizingMask=[.flexibleWidth,.flexibleHeight];shade.addSubview(map);panel=map
        UIAccessibility.post(notification:.screenChanged,argument:map)
    }
    #endif
    private func renderPanel(_ l:OriginalNativeMenuLayout){
        #if HIGHWAY_NATIVE_WORLD_MAP_HOME && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        if state.page == .worldMap{renderWorldMap();return}
        #endif
        let available=view.safeAreaLayoutGuide.layoutFrame
        let p=UIView();p.layer.cornerRadius=22;p.clipsToBounds=true;p.layer.borderWidth=1;p.layer.borderColor=OriginalMenuPaint.color(0x67e9ed,0.53).cgColor
        let w=min(available.width-16,CGFloat(state.page == .passes ? (l.passColumns>=5 ? 950:l.passColumns==4 ? 930:700):640))
        let h=min(available.height-12, state.page == .passes ? available.height:440)
        guard w>=180,h>=90 else{return}
        p.frame=CGRect(x:available.midX-w/2,y:available.midY-h/2,width:w,height:h)
        let gradient=OriginalMenuPaint.gradient([OriginalMenuPaint.color(0x24183c),OriginalMenuPaint.color(0x090b21)],(CGPoint.zero,CGPoint(x:1,y:1)));gradient.frame=p.bounds;p.layer.addSublayer(gradient)
        shade.addSubview(p);panel=p;p.accessibilityViewIsModal=true
        let title:String
        switch state.page{case .passes:title="MOUNTAIN PASSES";case .events:title="Events";case .trials:title=NativeSoloLaunchSource.routes[state.selectedPass].name;case .hangar:title="Hangar";case .academy:title="Drift Academy";case .home,.worldMap:return}
        let heading=text(title,22),dismiss=button("",icon:.close,id:"native.solo.back",round:true){[weak self] in self?.close()}
        dismiss.widthAnchor.constraint(equalToConstant:44).isActive=true
        let header=UIStackView(arrangedSubviews:[heading,dismiss]);header.spacing=8;header.alignment = .center
        let scroll=UIScrollView();scroll.showsHorizontalScrollIndicator=false;scroll.isDirectionalLockEnabled=true
        let list=column([],gap:7);list.translatesAutoresizingMaskIntoConstraints=false;scroll.addSubview(list)
        let guide=scroll.contentLayoutGuide,frame=scroll.frameLayoutGuide
        NSLayoutConstraint.activate([list.leadingAnchor.constraint(equalTo:guide.leadingAnchor),list.trailingAnchor.constraint(equalTo:guide.trailingAnchor),list.topAnchor.constraint(equalTo:guide.topAnchor),list.bottomAnchor.constraint(equalTo:guide.bottomAnchor),list.widthAnchor.constraint(equalTo:frame.widthAnchor)])
        var fixed:[UIView]=[header]
        var footer:UIView?
        switch state.page {
        case .passes:
            let ready=OriginalNativeMenuPolicy.admittedPasses(shown,state.direction)
            fixed += [text("2.4 km · Solo practice"+(ready.isEmpty ? " · This direction not yet available":" · "+ready.map{$0.row.name}.joined(separator:", ")),11,bold:false,color:OriginalMenuPaint.mint),directionRow()]
            list.addArrangedSubview(modalGrid(NativeSoloLaunchSource.routes.map(routeCard),columns:l.passColumns))
        case .events:
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            fixed.append(text("Local Mountain Trials available · other events still in development.",11,bold:false,color:OriginalMenuPaint.mint))
            #else
            fixed.append(text("Events are not yet available in this native build.",11,bold:false,color:OriginalMenuPaint.color(0xc5bcdc)))
            #endif
            let rows=NativeSoloLaunchSource.menuRows
            func r(_ id:String)->NativeSoloMenuRow{rows.first{$0.id==id}!}
            let race=choice(.race(state.world),r("start").title,r("start").subtitle,icon:.go)
            let light=choice(.lastLight(bots:state.lastLightBots),r("lightSolo").title,r("lightSolo").subtitle,icon:.lastLight)
            let bots=button("Bots",state.lastLightBots ? "On":"Off",id:"native.solo.lastLight.bots",selected:state.lastLightBots){[weak self] in self?.state.lastLightBots.toggle();self?.render()}
            let last=UIStackView(arrangedSubviews:[light,bots]);last.axis = .horizontal;last.spacing=4;bots.widthAnchor.constraint(equalToConstant:max(48,56*size)).isActive=true
            let drift=choice(.freeDrift(state.world),r("drift").title,r("drift").subtitle,icon:.drift)
            let trials=button(r("tougeEvents").title,r("tougeEvents").subtitle,icon:.mountainTrials,id:"native.solo.page.tougeEvents",leading:true){[weak self] in self?.show(.trials)}
            let hangar=button(r("testFleet").title,r("testFleet").subtitle,icon:.hangar,id:"native.solo.page.testFleet",leading:true){[weak self] in self?.show(.hangar)}
            let academy=button(r("explore").title,r("explore").subtitle,icon:.academy,id:"native.solo.page.explore",leading:true){[weak self] in self?.show(.academy)}
            list.addArrangedSubview(modalGrid([race,last,drift,trials,hangar,academy],columns:l.eventColumns))
            footer=button("Starting world",state.world.title,icon:.wave,id:"native.solo.eventWorld"){[weak self] in self?.state.cycleWorld();self?.render()}
        case .trials:
            let r=NativeSoloLaunchSource.routes[state.selectedPass]
            fixed.append(text("2.40 km · \(r.dropMetres) m elevation",11,bold:false,color:OriginalMenuPaint.mint));fixed.append(directionRow())
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            let cards=NativeSoloLaunchSource.routes.filter{NativeSoloLaunchSnapshot.supportsMountainTrialRoute($0.index)}.map { track in
                self.button(track.name,id:"native.solo.trials.route.\(track.index)",selected:track.index==state.selectedPass){[weak self] in self?.state.selectedPass=track.index;self?.render()}
            }
            list.addArrangedSubview(modalGrid(cards,columns: min(3,l.passColumns)))
            #endif
            let art=OriginalMenuRouteArt(r,state.direction);art.heightAnchor.constraint(equalToConstant:60).isActive=true;list.addArrangedSubview(art)
            for o in NativeSoloObjective.allCases{list.addArrangedSubview(button(o.source.label,id:"native.solo.objective."+o.rawValue,selected:o==state.objective){[weak self] in self?.state.objective=o;self?.render()})}
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            let trialTip=state.objective == .attack ? "Race your verified local best · Rail hits add 2 s · Saved ghost when available" : state.objective.source.tip
            #else
            let trialTip=state.objective == .attack ? "Beat your local best · Rail hits add 2 s · Ghost display not yet available" : state.objective.source.tip
            #endif
            list.addArrangedSubview(text(trialTip,11,bold:false));list.addArrangedSubview(text("Stock ZXC Sport · clear · local · experimental grounded challenges",11,bold:false,color:OriginalMenuPaint.mint))
            #else
            list.addArrangedSubview(text(state.objective.source.tip,11,bold:false));list.addArrangedSubview(text("Mountain trials not yet available",11,bold:false,color:OriginalMenuPaint.mint))
            #endif
            let s=shown,p=OriginalNativeMenuPolicy.pass(r,state.direction),c=p.map{NativeSoloChoice.mountainTrials($0,state.objective)}
            footer=row([button("Online",id:"native.solo.trials.online",enabled:false){},button("Academy",id:"native.solo.trials.academy"){[weak self] in self?.show(.academy)},button(state.direction == .downhill ? "Start descent":"Start climb",id:"native.solo.trials.drive",enabled:c.flatMap{OriginalNativeMenuPolicy.exactOffer($0,s)} != nil){[weak self] in self?.launch(c,snapshot:s)}])
        case .hangar:
            fixed.append(text("Hangar rides not yet available",11,bold:false,color:OriginalMenuPaint.mint))
            list.addArrangedSubview(modalGrid(NativeSoloHangarRide.allCases.map{r in choice(.hangar(r),r.source.name,r.source.type+" · "+r.source.hint)},columns:2))
        case .academy:
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            let admitted=NativeSoloLaunchSource.academy.allSatisfy{OriginalNativeMenuPolicy.exactOffer(.academy(lesson:$0.id),shown) != nil}
            let mask:Int? = admitted ? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first.flatMap{try? NativeSoloRecordStore(directory:$0).academyMask()}:nil
            fixed.append(text(admitted ? (mask.map{"\($0.nonzeroBitCount) / 08 · Local practice"} ?? "Local progress unavailable"):"Drift Academy not yet available",11,bold:false,color:OriginalMenuPaint.mint))
            list.addArrangedSubview(modalGrid(NativeSoloLaunchSource.academy.map{r in
                let title=(mask.map{$0 & (1<<r.id) != 0}==true ? "✓ ":"")+r.title
                return choice(.academy(lesson:r.id),title,r.goal+" · "+r.hint)
            },columns:2))
            #else
            fixed.append(text("Drift Academy not yet available",11,bold:false,color:OriginalMenuPaint.mint))
            list.addArrangedSubview(modalGrid(NativeSoloLaunchSource.academy.map{r in choice(.academy(lesson:r.id),r.title,r.goal+" · "+r.hint)},columns:2))
            #endif
        case .home,.worldMap:break
        }
        fixed.append(scroll);if let footer{fixed.append(footer)}
        let stack=column(fixed,gap:7);stack.translatesAutoresizingMaskIntoConstraints=false;p.addSubview(stack)
        NSLayoutConstraint.activate([stack.leadingAnchor.constraint(equalTo:p.leadingAnchor,constant:12),stack.trailingAnchor.constraint(equalTo:p.trailingAnchor,constant:-12),stack.topAnchor.constraint(equalTo:p.topAnchor,constant:10),stack.bottomAnchor.constraint(equalTo:p.bottomAnchor,constant:-10)])
        scroll.setContentCompressionResistancePriority(.defaultLow,for:.vertical);scroll.setContentHuggingPriority(.defaultLow,for:.vertical)
    }
}
#endif
