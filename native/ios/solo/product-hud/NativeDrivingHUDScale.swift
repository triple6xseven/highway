import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

/// Immutable presentation preference for one newly constructed driving owner.
/// Coordinates remain in native points; no view transforms, input/physics or
/// render-surface changes. The existing actual measured layout still owns
/// admission of every physical touch rectangle.
struct NativeDrivingHUDScale: Equatable, Sendable {
    let percent:Int
    static let factory=Self(percent:100)!
    init?(percent:Int) {
        guard NativeSoloSettings.interfaceChoices.contains(percent)else{return nil}
        self.percent=percent
    }
    init(_ preferences:NativeSoloAppliedPreferences) {
        self.init(percent:preferences.interfaceScale)!
    }
    var factor:CGFloat {CGFloat(percent)/100}
    func size(_ value:CGFloat)->CGFloat {value*factor}
    func target(_ value:CGFloat)->CGFloat {max(44,size(value))}
    func arrowFont(_ control:NativeArrowControl)->CGFloat {
        // Original chromeScale excludes enlarged handbrake and nitro to
        // protect their short two-row labels; the actual hit boxes never scale.
        let capped=control == .handbrake || control == .nitro
        return 13*(capped ? min(1,factor):factor)
    }
    var cityButtonWidths:[CGFloat] {[54,52,54,56,70,54].map(target)}
    var cityWidth:CGFloat {size(CityDevHUDMetrics.width)}
    var cityHeight:CGFloat {target(CityDevHUDMetrics.height)}
    var cityGap:CGFloat {size(4)}
    var cityMinimumWidth:CGFloat {cityButtonWidths.reduce(0,+)+6*cityGap+44}
}
