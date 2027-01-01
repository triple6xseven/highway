import Foundation
/// Exact private source Stage signatures, no source-frame injection,
/// physical replay, admission, drawable or GPU.
@main enum ShoalTypecheckOnly {
    static func main(){}
    @MainActor static func actualSourceCall(owner:CityReefShoalStageOwner,session:CityHeliosProductSession,frame:CityAsterionSourceFrame)throws->Int?{
        guard let plan=try owner.prepare(session:session,requested:frame) else{return nil}
        return try owner.withActiveBytes(session:session,requested:frame,plan:plan){$0.count}
    }
}
