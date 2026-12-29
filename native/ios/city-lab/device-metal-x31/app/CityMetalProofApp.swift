import SwiftUI

/// Separate, deliberately non-playable device proof entry point. Merely
/// launching this app neither runs the GPU experiment nor leaves the phone.
@main @MainActor struct CityMetalProofApp: App {
    var body: some Scene {
        WindowGroup { CityMetalProofView() }
    }
}
