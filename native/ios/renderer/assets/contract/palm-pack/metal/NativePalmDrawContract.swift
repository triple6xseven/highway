import Foundation

enum NativePalmDrawError:Error,Equatable {case incompatible(String),unsupported(String),allocation}

/// A world owner supplies one stable site ID and already composed visual
/// matrix for each *visible* authored Palm. No collision dimensions, hit
/// simulation, culling, world placement, timer or input ownership here.
struct NativePalmDrawSite {
    let siteID:Int
    let matrix:NativePalmInstanceMatrix
}
struct NativePalmDrawBatch {
    // The pinned source's makePalms stock pool is 48. The City owner can
    // choose fewer (including eco's 31), but this adapter never chooses,
    // reorders, recycles or silently truncates sites.
    static let maximumInstances=48
    static let matrixBytes=64
    let siteIDs:[Int]
    let models:[NativePalmInstanceMatrix]
    var count:Int {models.count}
    var instanceConstantBytes:Int {count*Self.matrixBytes}

    init(_ sites:[NativePalmDrawSite])throws {
        guard sites.count<=Self.maximumInstances,
              MemoryLayout<NativePalmInstanceMatrix>.stride==Self.matrixBytes,
              MemoryLayout<NativePalmInstanceMatrix>.offset(of:\.right)==0,
              MemoryLayout<NativePalmInstanceMatrix>.offset(of:\.up)==16,
              MemoryLayout<NativePalmInstanceMatrix>.offset(of:\.back)==32,
              MemoryLayout<NativePalmInstanceMatrix>.offset(of:\.translation)==48 else{
            throw NativePalmDrawError.incompatible("Palm instance capacity/layout")
        }
        let ids=sites.map(\.siteID)
        guard ids.allSatisfy({$0>=0}),Set(ids).count==ids.count else{
            throw NativePalmDrawError.incompatible("Palm world site identity")
        }
        for site in sites {
            let m=site.matrix
            // A zero-size visible fall/first-regrow matrix is valid source
            // presentation (age 1.8 or 16), never a changed collider.
            guard m.elements.allSatisfy({$0.isFinite && abs($0)<=1_000_000}),m.right.w==0,m.up.w==0,m.back.w==0,m.translation.w==1 else{
                throw NativePalmDrawError.incompatible("Palm affine instance matrix")
            }
        }
        siteIDs=ids;models=sites.map(\.matrix)
    }
}

/// Caller supplies the same actual City palette/weather and eye as its
/// scene. Haze is DISPLAY RGB, exactly as original makeAtmosphere; shader
/// converts it once. Mesh colors are already normalized linear RGB.
/// Framebuffer height is attachment pixels, NOT viewport points.
struct NativePalmMaterialParameters {
    let eyeReach,hazeHeight,weather:SIMD4<Float>
    init(eye:SIMD3<Float>,reach:Float,hazeDisplay:SIMD3<Float>,framebufferHeight:Int,
         submerged:Float,abyss:Float,stormDensity:Float)throws {
        func unit(_ x:Float)->Bool{x.isFinite && (0...1).contains(x)}
        guard [eye.x,eye.y,eye.z].allSatisfy({$0.isFinite && abs($0)<=1_000_000}),reach.isFinite,reach>0,reach<=1_000_000,
              (1...16384).contains(framebufferHeight),
              [hazeDisplay.x,hazeDisplay.y,hazeDisplay.z,submerged,abyss,stormDensity].allSatisfy(unit) else{
            throw NativePalmDrawError.incompatible("Palm actual source material uniforms")
        }
        eyeReach=SIMD4(eye.x,eye.y,eye.z,reach)
        hazeHeight=SIMD4(hazeDisplay.x,hazeDisplay.y,hazeDisplay.z,Float(framebufferHeight))
        weather=SIMD4(submerged,abyss,stormDensity,0)
    }
}
enum NativePalmMaterialMode {case stock,pcBlade}
