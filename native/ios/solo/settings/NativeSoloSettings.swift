import Foundation

/// Value-only Solo settings. These are preferences for a future qualified
/// owner, not evidence that a running Stage applied any effect or solver.
struct NativeSoloSettings: Codable, Equatable, Sendable {
    enum Handling: String, Codable, CaseIterable, Sendable {case sport,classic,pro,noobies}
    enum CityMode: String, Codable, CaseIterable, Sendable {case ordinary,adrenaline,downhill}
    enum Weather: String, Codable, CaseIterable, Sendable {case cycle,clear,rain,mist}
    enum Control: String, Codable, CaseIterable, Sendable {case touch,thumb,wheel,motion}
    enum Quality: String, Codable, CaseIterable, Sendable {case auto,eco,high,ultra}
    enum FPS: String, Codable, CaseIterable, Sendable {case auto,f30="30",f60="60",f120="120",unlimited}
    enum AA: String, Codable, CaseIterable, Sendable {case auto,none,fxaa,msaa}
    enum Effects: String, Codable, CaseIterable, Sendable {case auto,low,full}
    enum Reflections: String, Codable, CaseIterable, Sendable {case auto,simple,full}
    enum Shadows: String, Codable, CaseIterable, Sendable {case auto,near,off}
    enum Distance: String, Codable, CaseIterable, Sendable {case near,auto,far}
    enum Lens: String, Codable, CaseIterable, Sendable {case off,wide,og}
    enum PadAnchor: String, Codable, CaseIterable, Sendable {case fixed,anywhere,atTouch}
    enum Fault: Error, Equatable {case invalid,scope,conflict,overflow,corrupt}

    var handling: Handling = .sport
    var freeHandling: Handling = .sport
    var cityMode: CityMode = .ordinary
    var weather: Weather = .cycle
    var control: Control = .touch
    var padAnchor: PadAnchor = .fixed
    var driftPull = true, pushNitro = true, leftHanded = false, gripGas = true, wheelArc = false
    var analog = Analog()
    var controlSize = 120
    var interfaceScale = 100
    var camera = "chase"
    var cameraCycle = NativeSoloCameraCatalogue.defaultOrder
    var lens: Lens = .wide // explicit user's Native Lab preference; original legacy source defaults off
    var wideStrength = 70, ogStrength = 50 // hundredths
    var graphics = Graphics()
    var smooth = false, cityCameraShake = true, passCamera = false, rainFX = true
    var music = true, effects = true, backgroundMusic = false

    struct Analog: Codable, Equatable, Sendable {
        var steerSensitivity = 100, throttleSensitivity = 100, brakeSensitivity = 100
        var steerCurve = 130, steady = 75, deadZone = 8, speedAssist = 100, counterAssist = 100, lockAssist = 100
        var padX = 24, padY = 26
        var values: [Int] {[steerSensitivity,throttleSensitivity,brakeSensitivity,steerCurve,steady,deadZone,speedAssist,counterAssist,lockAssist,padX,padY]}
        var valid: Bool {
            let ranges = [60...170,60...170,60...170,85...200,0...100,0...24,0...100,0...100,0...100,16...40,16...42]
            return zip(values,ranges).allSatisfy{ $0.1.contains($0.0) }
        }
    }
    struct Graphics: Codable, Equatable, Sendable {
        var quality: Quality = .auto, target: FPS = .auto, aa: AA = .auto
        var effects: Effects = .auto, reflections: Reflections = .auto, shadows: Shadows = .auto
        var drawDistance: Distance = .auto
        var saver = false, pc = false, telemetry = false, adaptiveQuality = true
        var resolution = 100
        var valid: Bool {(60...110).contains(resolution) && resolution % 5 == 0}
    }
    static let interfaceChoices = [80,85,90,95,100,105,110]
    static func fresh(reducedMotion: Bool) -> Self {var value=Self();value.smooth=reducedMotion;return value}
    func validate() throws {
        guard freeHandling != .classic, analog.valid, graphics.valid, (90...400).contains(controlSize),
              Self.interfaceChoices.contains(interfaceScale), (0...100).contains(wideStrength),(-1600...1600).contains(ogStrength),
              NativeSoloCameraCatalogue.ids.contains(camera), !cameraCycle.isEmpty,
              cameraCycle.count<=NativeSoloCameraCatalogue.ids.count, Set(cameraCycle).count==cameraCycle.count,
              cameraCycle.allSatisfy({NativeSoloCameraCatalogue.ids.contains($0)}) else {throw Fault.invalid}
    }
    mutating func selectHandling(_ value: Handling) {
        let old=handling;handling=value
        if value != .classic {freeHandling=value} else if old != .classic {freeHandling=old}
    }
    /// Original drive-profile.js length routing; not a new physics branch.
    func handlingFor(length:Int) -> String {
        if length == -5 && cityMode == .adrenaline {return "adrenaline"}
        if length == -5 && cityMode == .downhill {return "downhill"}
        if handling == .classic && [-5,-4,-3].contains(length) {return freeHandling == .sport ? "sport" : freeHandling.rawValue}
        return handling.rawValue
    }
    func nextCamera() -> String {
        let i=cameraCycle.firstIndex(of:camera).map{$0+1} ?? 0
        return cameraCycle[i % cameraCycle.count]
    }
    func chromeScale(control id:String) -> Int {
        let fixed=["descentChip","passRanks","passGhost","restartClimb","handbrake","nitro"]
        return interfaceScale>100 && fixed.contains(id) ? 100 : interfaceScale
    }
    /// Original Wide graphics lens math and old OG path. Caller supplies an
    /// actual valid base camera FOV; UI scaling never changes physical FOV.
    func optics(baseFOV:Double) throws -> (capture:Double,barrel:Double) {
        guard baseFOV.isFinite, baseFOV>0,baseFOV<180 else{throw Fault.invalid}
        let base=tan(baseFOV*Double.pi/360)
        switch lens {
        case .off:return (baseFOV,0)
        case .og:
            let k=Double(ogStrength)/100
            guard k != 0 else{return(baseFOV,0)}
            let factor=k>0 ? 1+k:1/(1-k)
            return (max(8,min(125,360/Double.pi*atan(base*factor))),k)
        case .wide:
            let t=Double(wideStrength)/100
            guard t>0 else{return(baseFOV,0)}
            let cap=min(max(base,tan(132*Double.pi/360)),base*(1+1.65*t))
            let f=360/Double.pi*atan(cap)
            let centre=min(cap,base*(1+0.35*t))
            return (f,max(0,min(0.7,1-centre/cap)))
        }
    }
}

/// The original browser's iOS planning numbers are useful source/reference
/// policy. They are NOT an activation of MSAA, PC effects or dynamic quality
/// on the native Stage; that owner must separately qualify its real resources.
struct NativeSoloIOSReferenceBudget: Equatable, Sendable {
    let target:Int, eco:Bool, scale:Double, cap:Int, phoneAuto:Bool, iosWideHighAuto:Bool
    let pc:Bool, lowFx:Bool, resolution:Double
    let aa:NativeSoloSettings.AA, shadows:NativeSoloSettings.Shadows, simple:Bool
    init(_ g:NativeSoloSettings.Graphics) {
        pc=g.pc && !g.saver
        let q:NativeSoloSettings.Quality=pc ? .ultra:g.quality
        eco=g.saver || q == .eco
        target=g.saver ? 30:(g.target == .auto || g.target == .unlimited ? 0:Int(g.target.rawValue)!)
        scale=g.saver ? 1:(q == .eco ? 1.1:(q == .auto ? 2.1:(q == .ultra ? 3:2.32)))
        cap=g.saver ? 480000:(q == .eco ? 930000:(q == .high ? 3000000:(q == .ultra ? 4200000:2600000)))
        let stock=g.adaptiveQuality && !g.saver && g.resolution==100 && g.target == .auto && g.aa == .auto && g.effects == .auto && g.shadows == .auto && g.reflections == .auto
        phoneAuto=q == .auto && stock
        iosWideHighAuto = !pc && (q == .high || q == .ultra) && stock
        lowFx=g.saver || g.effects == .low || eco && g.effects != .full
        resolution=g.saver ? 1:Double(g.resolution)/100
        aa=g.saver ? .fxaa:g.aa
        shadows=g.saver ? .near:g.shadows
        simple=g.reflections == .simple || g.saver || g.reflections == .auto && eco
    }
}
