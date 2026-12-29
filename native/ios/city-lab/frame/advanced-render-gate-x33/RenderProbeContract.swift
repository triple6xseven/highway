import Foundation

/// Synthetic independent raster witnesses, not original City geometry.
/// Coordinates are integer top-left pixel bounds; depth is original GL
/// clip z with w=1. Front means logical GL CCW (before viewport transform).
enum X33ProbeLayer: String {
    case playerOpaque,streetOpaque,movingTraffic,terrain,sky,streetGlow,playerOptics
}
struct X33ProbeRect {
    let layer:X33ProbeLayer
    let x,y,w,h:Int
    let glDepth:Float
    let linearRGBA:SIMD4<Float>
    let front:Bool
}
enum X33RenderProbe {
    static let size=64
    static let opaqueOrder:[X33ProbeLayer]=[.playerOpaque,.streetOpaque,.movingTraffic,.terrain,.sky]
    static let skyRGB=SIMD3<Double>(0.08,0.08,0.08)
    static let glowRGBA=SIMD4<Float>(0.25,0.50,0.125,0.50)
    static let opticRGBA=SIMD4<Float>(0.15,0.05,0.20,0.50) // premultiplied optics
    static let draws:[X33ProbeRect]=[
        // Five actual draws in this synthetic fixed-player lane.
        .init(layer:.playerOpaque,x:8,y:8,w:20,h:20,glDepth:-0.6,linearRGBA:.init(1,0,0,1),front:true),
        .init(layer:.playerOpaque,x:4,y:4,w:2,h:2,glDepth:-0.8,linearRGBA:.init(0,1,1,1),front:true),
        .init(layer:.playerOpaque,x:40,y:8,w:2,h:2,glDepth:-0.8,linearRGBA:.init(1,0,1,1),front:true),
        .init(layer:.playerOpaque,x:40,y:14,w:2,h:2,glDepth:-0.8,linearRGBA:.init(0,1,1,1),front:false),
        .init(layer:.playerOpaque,x:40,y:18,w:2,h:2,glDepth:-0.8,linearRGBA:.init(1,1,0,1),front:false),
        // Original opaque source tie: street -> traffic -> terrain.
        // Equal depths deliberately show whether LEQUAL and layer order
        // are preserved; later terrain must win their coplanar probe.
        .init(layer:.streetOpaque,x:20,y:20,w:28,h:24,glDepth:0,linearRGBA:.init(0,1,0,1),front:false),
        .init(layer:.movingTraffic,x:26,y:24,w:22,h:20,glDepth:0,linearRGBA:.init(0,0,1,1),front:true),
        .init(layer:.terrain,x:32,y:30,w:24,h:20,glDepth:0,linearRGBA:.init(1,1,0,1),front:true),
        // Sky BackSide, far depth; LEQUAL passes untouched depth=1.
        .init(layer:.sky,x:0,y:0,w:64,h:64,glDepth:1,linearRGBA:.init(0.08,0.08,0.08,1),front:false),
        // Exactly one glow draw may contain multiple disjoint quads. This
        // is not source point geometry; it isolates blend/depth ordering.
        .init(layer:.streetGlow,x:2,y:42,w:18,h:16,glDepth:-0.3,linearRGBA:glowRGBA,front:true),
        .init(layer:.streetGlow,x:10,y:10,w:8,h:8,glDepth:0.2,linearRGBA:glowRGBA,front:false),
        // Exactly one optic draw. One front pane, one occluded pane and a
        // wrong-facing pane that MUST be culled by original FrontSide.
        .init(layer:.playerOptics,x:6,y:46,w:14,h:12,glDepth:-0.5,linearRGBA:opticRGBA,front:true),
        .init(layer:.playerOptics,x:10,y:10,w:8,h:8,glDepth:0.2,linearRGBA:opticRGBA,front:true),
        .init(layer:.playerOptics,x:46,y:4,w:10,h:10,glDepth:-0.8,linearRGBA:.init(0.5,0,0.5,0.5),front:false)
    ]
    static func order(_ alpha:CityX33TransparentOrder)->[X33ProbeLayer] {
        opaqueOrder+(alpha == .glowThenOptics ? [.streetGlow,.playerOptics]:[.playerOptics,.streetGlow])
    }
    static func srgb(_ linear:Double)->UInt8 {
        let c=max(0,min(1,linear))
        let encoded=c<=0.0031308 ? 12.92*c:1.055*pow(c,1/2.4)-0.055
        return UInt8((encoded*255).rounded())
    }
    static func bgra(_ rgb:SIMD3<Double>,alpha:Double=1)->SIMD4<UInt8> {
        .init(srgb(rgb.z),srgb(rgb.y),srgb(rgb.x),UInt8((max(0,min(1,alpha))*255).rounded()))
    }
    /// Explicit independent analytic sample sheet. Unlike the control
    /// raster walk, these expectations are not generated from draw geometry.
    /// Both alpha orders deliberately produce a different visible overlap.
    static func samples(_ order:CityX33TransparentOrder)->[(Int,Int,SIMD4<UInt8>)] {
        let s=skyRGB
        let g=SIMD3<Double>(Double(glowRGBA.x),Double(glowRGBA.y),Double(glowRGBA.z))*Double(glowRGBA.w)
        let o=SIMD3<Double>(Double(opticRGBA.x),Double(opticRGBA.y),Double(opticRGBA.z)),retained=1-Double(opticRGBA.w)
        let mixed=order == .glowThenOptics ? o+(s+g)*retained:o+s*retained+g
        return [
            (1,1,bgra(s)),                                  // far sky on untouched depth=1
            (14,14,.init(0,0,255,255)),                    // nearer opaque player occludes alpha
            (22,30,.init(0,255,0,255)),                    // original solid street
            (28,26,.init(255,0,0,255)),                    // moving traffic wins street tie
            (34,34,.init(0,255,255,255)),                  // terrain wins equal-depth tie
            (4,4,.init(255,255,0,255)),                    // actual synthetic wheel draw
            (40,14,.init(255,255,0,255)),                  // source double-sided player
            (10,50,bgra(mixed)),                          // order-sensitive transparent overlap
            (3,45,bgra(s+g)),                              // additive glow only
            (52,8,bgra(s))                                 // wrong-facing optics must be culled
        ]
    }
    enum Fault:Error,CustomStringConvertible {
        case wrongImage
        case pixel(x:Int,y:Int,got:SIMD4<UInt8>,want:SIMD4<UInt8>)
        var description:String {
            switch self {
            case .wrongImage:return "wrong probe image"
            case let .pixel(x,y,got,want):return "pixel \(x),\(y) got \(got) expected \(want)"
            }
        }
    }
    static func verify(_ data:Data,rowBytes:Int,order:CityX33TransparentOrder,tolerance:Int=2)throws {
        guard rowBytes>=size*4,data.count==rowBytes*size,tolerance>=0&&tolerance<=2 else{throw Fault.wrongImage}
        for (x,y,want) in samples(order) {
            let at=y*rowBytes+x*4,got=SIMD4(data[at],data[at+1],data[at+2],data[at+3])
            guard (0..<4).allSatisfy({abs(Int(got[$0])-Int(want[$0]))<=tolerance})
            else{throw Fault.pixel(x:x,y:y,got:got,want:want)}
        }
    }
}
