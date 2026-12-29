import Foundation

/// Only settings with actual consumers in this unified candidate are exposed.
/// Unsupported preferences remain in the durable schema, unchanged.
struct NativeSoloAppliedPreferences: Equatable, Sendable {
    let interfaceScale: Int
    let vehicleEffects: Bool
    static let factory = Self(interfaceScale:100,vehicleEffects:true)

    init(interfaceScale:Int,vehicleEffects:Bool) {
        precondition(NativeSoloSettings.interfaceChoices.contains(interfaceScale))
        self.interfaceScale=interfaceScale;self.vehicleEffects=vehicleEffects
    }
    init(_ settings:NativeSoloSettings) {
        self.init(interfaceScale:settings.interfaceScale,vehicleEffects:settings.effects)
    }
    var scale:Double {Double(interfaceScale)/100}
    func permitsAudio<T>(_ audio:T)->T? {vehicleEffects ? audio:nil}
}

/// One settings child, from an exact foreground menu generation; cannot
/// mint a drive lease. Focus/attachment loss permanently revokes old tokens.
@MainActor struct NativeSoloSettingsAdmission {
    struct Token:Equatable {fileprivate let value=UUID()}
    private(set) var active:Token?
    private var retired=false
    mutating func begin(eligible:Bool,exactSnapshot:Bool)->Token? {
        guard eligible,exactSnapshot,!retired,active==nil else{return nil}
        let token=Token();active=token;return token
    }
    func accepts(_ token:Token,eligible:Bool)->Bool {!retired && eligible && active==token}
    mutating func end(_ token:Token)->Bool {
        guard active==token else{return false}
        active=nil;return true
    }
    mutating func revoke(){active=nil}
    mutating func retire(){retired=true;revoke()}
}
