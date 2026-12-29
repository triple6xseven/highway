import Foundation
private enum Failure:Error {case mismatch}
@main struct SourceEcoResolutionChecks {
    struct Row:Decodable {let w,h,dpr,scale:Double;let width,height:Int}
    static func main()throws {
        let cases=try JSONDecoder().decode([Row].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        guard cases.count==10008 else{throw Failure.mismatch}
        var maxError=0.0
        for r in cases {
            guard let e=CitySourceEcoResolution.extent(pointsWidth:r.w,pointsHeight:r.h,nativeScale:r.dpr),
                  e.width==r.width,e.height==r.height else{throw Failure.mismatch}
            maxError=max(maxError,abs(e.scale-r.scale))
        }
        guard maxError<=4*Double.ulpOfOne else{throw Failure.mismatch}
        for (w,h,dpr) in [(0.0,320.0,3.0),(568,0,3),(320,568,3),(Double.nan,320,3),(568,320,Double.infinity),(568,320,-1),(9000,200,3)] {
            guard CitySourceEcoResolution.extent(pointsWidth:w,pointsHeight:h,nativeScale:dpr)==nil else{throw Failure.mismatch}
        }
        let e=CitySourceEcoResolution.extent(pointsWidth:896,pointsHeight:414,nativeScale:3)!
        let full=2688*1242,eco=e.width*e.height
        print("X34_SOURCE_ECO_RESOLUTION_PASS 10008 original source cases, exact dimensions, max scale error \(maxError), seven invalid; 896x414 @3×: full \(full), Eco \(eco), pixel ratio \(Double(full)/Double(eco)); no FPS claim")
    }
}
