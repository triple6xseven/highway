import Foundation
/// Compile against exactly real source-only Stage signatures; no source
/// replay, GPU, injected frame, fake permit or runtime product use.
@main enum ParticulateTypecheckOnly {
    static func main(){}
    @MainActor static func actualSourceCall(pack:CityReefParticulatePack,session:CityHeliosProductSession,frame:CityAsterionSourceFrame)throws->CityReefParticulateDrawPlan? {
        try session.withObserved91ReefSource(frame,{current in try CityReefParticulateDrawPlan.prepare(current,pack:pack)})
    }
}
