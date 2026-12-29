import Foundation

private struct Oracle:Decodable {
    struct Fresh:Decodable {let control,anchor:String;let driftPull,pushNitro:Bool;let analog:[Int]}
    struct Handling:Decodable {let h,free:NativeSoloSettings.Handling;let city:NativeSoloSettings.CityMode;let length:Int;let out:String}
    struct Transition:Decodable {let h,free,newH,result,newFree:NativeSoloSettings.Handling}
    struct Budget:Decodable {
        struct Expected:Decodable {let target:Int,eco:Bool,scale:Double,cap:Int,phoneAuto,iosWideHighAuto,pc,lowFx:Bool;let resolution:Double;let aa:NativeSoloSettings.AA;let shadows:NativeSoloSettings.Shadows;let simple:Bool}
        let config:NativeSoloSettings.Graphics;let expected:Expected
    }
    struct Optic:Decodable {let f:Double;let lens:NativeSoloSettings.Lens;let strength:Int;let capture,barrel:Double}
    struct Camera:Decodable {let id,label:String}
    struct CameraCase:Decodable {let order:[String],cur,next:String}
    struct Scale:Decodable {let size:Int,id:String,out:Int}
    let fresh:Fresh,handling:[Handling],transitions:[Transition],budget:[Budget],optics:[Optic],cameras:[Camera],cameraCases:[CameraCase],scales:[Scale],interfaceSizes:[Int],defaultOrder:[String]
}
@main struct SettingsChecks {
    @MainActor static func main()throws {
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var assertions=0,rejections=0
        func check(_ actual:@autoclosure ()throws->Bool,_ message:String) throws {guard try actual() else{fatalError(message)};assertions+=1}
        func reject(_ action:()throws->Void)throws {do{try action()}catch{rejections+=1;return};fatalError("expected rejection")}
        let fresh=NativeSoloSettings.fresh(reducedMotion:false)
        try fresh.validate();try check(fresh.control.rawValue==o.fresh.control && fresh.padAnchor.rawValue==o.fresh.anchor && fresh.analog.values==o.fresh.analog && fresh.driftPull==o.fresh.driftPull && fresh.pushNitro==o.fresh.pushNitro,"original touch defaults")
        try check(fresh.lens == .wide && fresh.wideStrength==70,"explicit native Wide preference")
        try check(NativeSoloSettings.fresh(reducedMotion:true).smooth,"system reduce motion")
        for r in o.handling {var s=fresh;s.handling=r.h;s.freeHandling=r.free;s.cityMode=r.city;try check(s.handlingFor(length:r.length)==r.out,"original handling")}
        for r in o.transitions{var s=fresh;s.handling=r.h;s.freeHandling=r.free;s.selectHandling(r.newH);try check(s.handling==r.result && s.freeHandling==r.newFree,"original handling transition")}
        for row in o.budget{let g=NativeSoloIOSReferenceBudget(row.config),p=row.expected
            try check(g.target==p.target && g.eco==p.eco && g.scale==p.scale && g.cap==p.cap && g.phoneAuto==p.phoneAuto && g.iosWideHighAuto==p.iosWideHighAuto && g.pc==p.pc && g.lowFx==p.lowFx && g.resolution==p.resolution && g.aa==p.aa && g.shadows==p.shadows && g.simple==p.simple,"original iOS reference budget")}
        var maxError=0.0
        for row in o.optics{var s=fresh;s.lens=row.lens;s.wideStrength=row.lens == .wide ? row.strength:70;s.ogStrength=row.lens == .og ? row.strength:50;let v=try s.optics(baseFOV:row.f);let error=max(abs(v.capture-row.capture),abs(v.barrel-row.barrel));maxError=max(error,maxError);try check(error<1e-10,"original optics")}
        try check(NativeSoloCameraCatalogue.ids==o.cameras.map(\.id)&&NativeSoloCameraCatalogue.names==o.cameras.map(\.label)&&NativeSoloCameraCatalogue.defaultOrder==o.defaultOrder,"source camera registry")
        for r in o.cameraCases {var s=fresh;s.camera=r.cur;s.cameraCycle=r.order;try check(s.nextCamera()==r.next,"camera cycle")}
        try check(NativeSoloSettings.interfaceChoices==o.interfaceSizes,"source interface sizes")
        for r in o.scales{var s=fresh;s.interfaceScale=r.size;try check(s.chromeScale(control:r.id)==r.out,"reserved HUD envelope")}
        let dir=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true),store=NativeSoloSettingsStore(directory:dir,reducedMotion:false),other=NativeSoloSettingsStore(directory:dir,reducedMotion:false)
        var scope=true;let session=try NativeSoloSettingsSession(store:store,isCurrent:{scope});let initial=session.draft
        var wanted=initial.settings;wanted.control = .thumb;wanted.padAnchor = .anywhere;wanted.graphics.adaptiveQuality=false;wanted.graphics.resolution=110;wanted.interfaceScale=85
        let chosen=try session.preview(wanted,using:initial);try check(try store.read().revision==0,"preview no write")
        try reject{_=try session.confirm(initial)}
        scope=false;try reject{_=try session.confirm(chosen)};try reject{_=try session.preview(initial.settings,using:chosen)}
        session.cancel();try check(try store.read().revision==0,"inactive cancel no write")
        scope=true;let again=try NativeSoloSettingsSession(store:store,isCurrent:{scope}),start=again.draft,change=try again.preview(wanted,using:start)
        let saved=try again.confirm(change);try check(saved.revision==1 && saved.settings==wanted && (try other.read())==saved,"atomic reload")
        let old=try NativeSoloSettingsSession(store:other,isCurrent:{true});let stale=old.draft
        let new=try store.save(fresh,replacing:saved),back=try store.save(wanted,replacing:new);try check(back.revision==3,"ABA revision")
        try reject{_=try old.confirm(stale)};try check(try store.read()==back,"stale preserves newer")
        let invalid=[{(s:inout NativeSoloSettings) in s.interfaceScale=87},{(s:inout NativeSoloSettings) in s.controlSize=401},{(s:inout NativeSoloSettings) in s.graphics.resolution=99},{(s:inout NativeSoloSettings) in s.camera="unowned"},{(s:inout NativeSoloSettings) in s.cameraCycle=["chase","chase"]},{(s:inout NativeSoloSettings) in s.freeHandling = .classic},{(s:inout NativeSoloSettings) in s.analog.deadZone=25},{(s:inout NativeSoloSettings) in s.wideStrength=101}]
        for change in invalid{var s=fresh;change(&s);try reject{_=try store.save(s,replacing:back)}}
        try reject{_=try fresh.optics(baseFOV:.nan)};try reject{_=try fresh.optics(baseFOV:180)}
        let path=dir.appendingPathComponent("Highway.SoloSettings.v1/settings.hgs"),good=try Data(contentsOf:path)
        for bad in [Data(),Data([1,2,3]),good.dropLast().withUnsafeBytes{Data($0)},Data(repeating:1,count:NativeSoloSettingsStore.maxBytes+1)]{
            try bad.write(to:path);try reject{_=try store.read()};try reject{_=try store.save(fresh,replacing:back)};try check(try Data(contentsOf:path)==bad,"corrupt bytes unchanged")
        }
        try good.write(to:path);try check(try store.read()==back,"restored actual record")
        print("NATIVE_SOLO_SETTINGS_PASS assertions=\(assertions) rejected=\(rejections) budgets=\(o.budget.count) optics=\(o.optics.count) maxOpticsError=\(maxError) cameraIDs=\(o.cameras.count) sourceDefaults=true ownerInstalls=0")
    }
}
