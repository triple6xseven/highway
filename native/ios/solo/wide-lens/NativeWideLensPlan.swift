import Foundation

/// Original lens-optics.js capture + sensor mapping, separate from any
/// actual view/coverage admission. Off and zero strength need no extra
/// texture or pass. No automatic quality reduction, no fallback OG lens.
struct NativeWideLensPlan: Equatable, Sendable {
    enum Failure:Error,Equatable {case invalidExtent,unsupportedLens,invalidOptics}
    static let maxPixels=4_200_000, maxDimension=4096
    let width,height:Int
    let baseFOV,captureFOV,coefficient:Double
    let sensor:SIMD2<Double>
    private init(width:Int,height:Int,baseFOV:Double,captureFOV:Double,coefficient:Double,sensor:SIMD2<Double>) {
        self.width=width;self.height=height;self.baseFOV=baseFOV;self.captureFOV=captureFOV
        self.coefficient=coefficient;self.sensor=sensor
    }
    var bytes:Int {width*height*4}
    var uniforms:SIMD4<Float> {SIMD4(Float(sensor.x),Float(sensor.y),Float(coefficient),0)}
    static func make(settings:NativeSoloSettings,width:Int,height:Int,baseFOV:Double)throws->Self? {
        try settings.validate()
        guard (1...maxDimension).contains(width),(1...maxDimension).contains(height),
              width*height<=maxPixels,(0.4...2.6).contains(Double(width)/Double(height)) else{throw Failure.invalidExtent}
        guard baseFOV.isFinite,baseFOV>0,baseFOV<180 else{throw Failure.invalidOptics}
        if settings.lens == .off{return nil}
        guard settings.lens == .wide else{throw Failure.unsupportedLens}
        let lens=try settings.optics(baseFOV:baseFOV)
        guard lens.capture.isFinite,lens.barrel.isFinite,(0...0.7).contains(lens.barrel)else{throw Failure.invalidOptics}
        if lens.barrel==0{return nil}
        let diagonal=hypot(Double(width),Double(height))
        return .init(width:width,height:height,baseFOV:baseFOV,captureFOV:lens.capture,coefficient:lens.barrel,
                     sensor:SIMD2(Double(width)/diagonal,Double(height)/diagonal))
    }
    /// Exact scene lookup from original GLSL; optical warp is separate from
    /// projection of the broader actual world, and never applies to UIKit.
    func lookup(_ uv:SIMD2<Double>)throws->SIMD2<Double> {
        guard uv.x.isFinite,uv.y.isFinite,(0...1).contains(uv.x),(0...1).contains(uv.y)else{throw Failure.invalidOptics}
        let p=(uv*2-1)*sensor
        let r2=p.x*p.x+p.y*p.y
        return SIMD2(repeating:0.5)+(uv-0.5)*((1-coefficient)/(1-coefficient*r2))
    }
    func project(_ ndc:SIMD2<Double>)throws->SIMD2<Double> {
        guard ndc.x.isFinite,ndc.y.isFinite else{throw Failure.invalidOptics}
        let p=ndc*sensor
        let a=1-coefficient
        let sum=a+sqrt(a*a+4*coefficient*(p.x*p.x+p.y*p.y))
        guard sum.isFinite,sum>0 else{throw Failure.invalidOptics}
        return ndc*(2/sum)
    }
}

/// One capture may be held by exactly one admitted GPU command. A terminal
/// receipt releases it, not time, pause or a foreign/stale callback.
final class NativeWideLensFlight: @unchecked Sendable {
    struct Token:Equatable,Sendable {fileprivate let value=UUID()}
    private let lock=NSLock()
    private var active:Token?
    func begin()->Token? {
        lock.lock();defer{lock.unlock()}
        guard active==nil else{return nil}
        let value=Token();active=value;return value
    }
    func terminal(_ token:Token)->Bool {
        lock.lock();defer{lock.unlock()}
        guard active==token else{return false}
        active=nil;return true
    }
    var busy:Bool {lock.lock();defer{lock.unlock()};return active != nil}
}
