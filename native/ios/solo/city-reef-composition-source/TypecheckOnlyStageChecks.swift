import Foundation
/// Compile against exactly real source-only Stage signatures; no source
/// replay, GPU, injected frame, fake permit or runtime product use.
@main enum CompositionTypecheckOnly {
    static func main(){}
    @MainActor static func actualSourceCall(_ owner:CityObserved91ReefCompositionOwner,session:CityHeliosProductSession,frame:CityAsterionSourceFrame)throws->CityObserved91ReefCompositionSource? {
        try owner.prepare(session:session,requested:frame)
    }
}
