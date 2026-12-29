#if canImport(UIKit) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
import UIKit
import Foundation

/// Deliberate user Copy action only. Local-only pasteboard explicitly
/// excludes Universal Clipboard; no automatic exports or screenshots.
@MainActor enum CityX33PreviewDiagnosticUI {
    static func copy(_ data:Data)throws {
        guard !data.isEmpty,data.count<=32*1024,let text=String(data:data,encoding:.utf8)
        else{throw CityX33PreviewDiagnostics.ExportFailure.inconsistent}
        UIPasteboard.general.setItems([["public.utf8-plain-text":text]],options:[.localOnly:true])
        UIAccessibility.post(notification:.announcement,argument:"Native City log copied")
    }
}
#endif
