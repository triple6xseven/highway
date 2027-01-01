import Foundation
// Exact used shelter registry and error declaration; no visual host authority.
enum CityFacadeDynamicError:Error {case geometry,history,terrain}
enum CityFacadeDynamic {
    struct Shade {
        let id,tile:Int;let x,z,side:Double
        static let source:[Self]=[
            .init(id:0,tile:260,x:-24,z:628,side:-1),.init(id:1,tile:243,x:24,z:575,side:1),
            .init(id:2,tile:224,x:-24,z:405,side:-1),.init(id:3,tile:148,x:-505,z:-24,side:-1),
            .init(id:4,tile:84,x:458,z:-568,side:-1),.init(id:5,tile:211,x:578,z:265,side:-1),
            .init(id:6,tile:247,x:574,z:554,side:-1)]
    }
}
