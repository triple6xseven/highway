import Foundation

/// A conservative aperture-qualified road allocation, not permission to
/// change the camera. The bound is based on the pinned original Canyon lap
/// and exact stock corridor (+20m for admitted camera eye), not a sampled
/// claim that distant geometry cannot be seen.
struct CanyonWideRoadCoverage: Equatable, Sendable {
    enum Failure:Error {case incompatibleOptics,insufficientCoverage}
    static let lapMetres=2400
    static let lapZ=1605.7059326171875 // Float32 actual ribbon endpoint
    static let far=720.0
    static let requiredCorridor=20.0, halfWidth=6.4, windowPad=0.036
    static let arithmeticMargin=1.0
    let optics:NativeWideLensPlan
    let radiusLaps:Int
    let maxFrustumRadius,nearestOmittedZ:Double
    let aspect:Float,captureHalfTan:SIMD2<Float>
    private init(optics:NativeWideLensPlan,radiusLaps:Int,maxFrustumRadius:Double,nearestOmittedZ:Double){
        self.optics=optics;self.radiusLaps=radiusLaps;self.maxFrustumRadius=maxFrustumRadius;self.nearestOmittedZ=nearestOmittedZ
        aspect=Float(optics.width)/Float(optics.height)
        let t=Float(tan(optics.captureFOV*Double.pi/360));captureHalfTan=SIMD2(aspect*t,t)
    }
    static func make(_ optics:NativeWideLensPlan)throws->Self {
        let aspect=Double(optics.width)/Double(optics.height)
        guard optics.baseFOV==68,(0.4...2.4).contains(aspect),
              optics.captureFOV>68,optics.captureFOV<=132,optics.coefficient>0 else{throw Failure.incompatibleOptics}
        // Any point passing the actual far plane is within this sphere.
        // Derive using the actual aspect, with 1m conservative arithmetic
        // guard on both sides; do not lower resolution or the lens aperture.
        let t=tan(optics.captureFOV*Double.pi/360)
        let radius=far*sqrt(1+(1+aspect*aspect)*t*t)+arithmeticMargin
        for n in 1...3 {
            // Centreline entire z interval is [-lapZ,0]. Eye may depart
            // by <=20m. Road width and culling pad extend the nearest
            // omitted interval. Its minimum Z gap alone exceeds radius.
            let omitted=Double(n)*lapZ-requiredCorridor-halfWidth-windowPad-arithmeticMargin
            if omitted>radius{return .init(optics:optics,radiusLaps:n,maxFrustumRadius:radius,nearestOmittedZ:omitted)}
        }
        throw Failure.insufficientCoverage
    }
    var cycles:ClosedRange<Int> {-radiusLaps...radiusLaps}
    var firstStation:Int {-radiusLaps*Self.lapMetres}
    var lastStation:Int {(radiusLaps+1)*Self.lapMetres}
    var rows:Int {(lastStation-firstStation)/2+1}
    var sections:Int {(lastStation-firstStation)/120}
    // Absolute station dash interval: 14m period, 6m lit, aligned 2m
    // samples; every segment is either entirely lit or unlit.
    var dashQuads:Int {
        var count=0
        for s in stride(from:firstStation,to:lastStation,by:2) {
            if (s%14+14)%14<6{count+=1}
        }
        return count
    }
    var vertices:Int {rows*6+dashQuads*4}
    var indices:Int {(rows-1)*18+dashQuads*6}
    var bufferBytes:Int {vertices*48+indices*4}
}
