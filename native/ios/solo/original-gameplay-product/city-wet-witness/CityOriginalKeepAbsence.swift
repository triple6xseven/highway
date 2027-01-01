import Foundation

/// Original clear Eco/reduced Keep source absence. This is a conservative
/// pre-frustum source proof, not an owner whitelist or physics clearance.
/// Source sites are the exact original 78 keep-plan.js placements, plus
/// original keep.js local aura predicate. If the result is true an actual
/// unsupported Keep layer may still be frustum-hidden, but must be rendered
/// or independently qualified rather than assumed absent.
enum CityOriginalKeepAbsence {
    enum Failure:Error {case source}
    static let sourcePlanSHA="b9052ebd24ed12f00ddd2c6660ca03095337968de7b9f59397cc51258ab12048"
    static let sourceViewSHA="6cb9f655b2f29b45fd41f0ac962fe9572a99a0b7fa0068c67ca8cab6de4b6ebe"
    private static let sites:[SIMD2<Double>]=[
        .init(461,614),
        .init(443,625),
        .init(448,581),
        .init(403,575),
        .init(381,576),
        .init(324,563),
        .init(463,650),
        .init(448,550),
        .init(420,539),
        .init(332,519),
        .init(389,423),
        .init(417,400),
        .init(460,392),
        .init(439,386),
        .init(411,346),
        .init(460,264),
        .init(437,269),
        .init(426,219),
        .init(337,319),
        .init(451,288),
        .init(451,320),
        .init(451,352),
        .init(331,268),
        .init(316.00132209839103,348),
        .init(331.39826731035953,428),
        .init(345.9881025127953,508),
        .init(330.20374619280915,581),
        .init(316.0330408082516,668),
        .init(382.0066466577464,265),
        .init(423.9817942692815,443),
        .init(422.459734577645,606),
        .init(499,614),
        .init(517,625),
        .init(512,581),
        .init(557,575),
        .init(579,576),
        .init(636,563),
        .init(497,650),
        .init(512,550),
        .init(540,539),
        .init(628,519),
        .init(571,423),
        .init(543,400),
        .init(500,392),
        .init(521,386),
        .init(549,346),
        .init(500,264),
        .init(523,269),
        .init(534,219),
        .init(623,319),
        .init(509,288),
        .init(509,320),
        .init(509,352),
        .init(629,268),
        .init(643.998677901609,348),
        .init(628.6017326896405,428),
        .init(614.0118974872047,508),
        .init(629.7962538071909,581),
        .init(643.9669591917484,668),
        .init(577.9933533422536,265),
        .init(536.0182057307185,443),
        .init(537.540265422355,606),
        .init(480,606),
        .init(480,392),
        .init(480,264),
        .init(480,648),
        .init(480,576),
        .init(480,554),
        .init(480,272),
        .init(480,288),
        .init(480,304),
        .init(480,320),
        .init(480,336),
        .init(480,352),
        .init(480,368),
        .init(480,384),
        .init(375,480),
        .init(585,480)
    ]
    static func requiresVisualOwner(x:Double,z:Double,reach:Double=305.76,reduced:Bool=true)throws->Bool {
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,reach==305.76,reduced else{throw Failure.source}
        let radius=min(546.0,reach*1.23),dx=abs(CityTileGrid.wrap(480-x)),dz=abs(CityTileGrid.wrap(480-z))
        if !(dx<radius+201&&dz<radius+284){return false}
        if dx<244&&dz<379{return true}
        for p in sites{let a=CityTileGrid.wrap(p.x-x),b=CityTileGrid.wrap(p.y-z);if sqrt(a*a+b*b)<=radius{return true}}
        return false
    }
}
