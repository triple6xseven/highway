import Foundation
#if canImport(simd) && !HIGHWAY_CONTACT_SUPPORT_HOST_ONLY
import simd

// Shared by the road pose, the camera and the shader uniforms. Source units
// are metres, radians, +X right, +Y up, -Z forward; Metal clip z is [0,1].
enum NativeRendererMath {
    struct RoadAttitude {
        let heading: Float
        let grade: Float
        let bank: Float
    }

    struct Axes {
        let right: SIMD3<Float>
        let up: SIMD3<Float>
        let forward: SIMD3<Float>
    }

    struct Camera {
        let viewProjection: simd_float4x4
        let eye: SIMD3<Float>
        let axes: Axes
        let halfTan: SIMD2<Float>
    }

    static func unit(_ v: SIMD3<Float>, fallback: SIMD3<Float>) -> SIMD3<Float> {
        let squared = simd_length_squared(v)
        return squared.isFinite && squared > 1e-12 ? v / sqrt(squared) : fallback
    }

    static func vector4(_ v: SIMD3<Float>, _ w: Float = 0) -> SIMD4<Float> {
        SIMD4(v.x, v.y, v.z, w)
    }

    // Presentation orientation only. The recorded position and yaw remain
    // authoritative; road slope supplies an approximately aligned chassis.
    static func vehicleAxes(yaw: Float, road: RoadAttitude) -> Axes {
        let delta = yaw - road.heading
        let longitudinal = road.grade * cos(delta) + tan(road.bank) * sin(delta)
        let transverse = tan(road.bank) * cos(delta) - road.grade * sin(delta)
        let horizontalRight = SIMD3<Float>(cos(yaw), 0, sin(yaw))
        let forward = unit(SIMD3(sin(yaw), longitudinal, -cos(yaw)),
                           fallback: SIMD3(0, 0, -1))
        let bankedRight = SIMD3(horizontalRight.x, transverse, horizontalRight.z)
        let right = unit(bankedRight - simd_dot(bankedRight, forward) * forward,
                         fallback: horizontalRight)
        let up = unit(simd_cross(right, forward), fallback: SIMD3(0, 1, 0))
        return Axes(right: right, up: up, forward: forward)
    }

    static func model(position: SIMD3<Float>, axes: Axes) -> simd_float4x4 {
        simd_float4x4(columns: (vector4(axes.right), vector4(axes.up),
                                vector4(-axes.forward), vector4(position, 1)))
    }

    static func view(eye: SIMD3<Float>, axes: Axes) -> simd_float4x4 {
        let r = axes.right, u = axes.up, back = -axes.forward
        return simd_float4x4(columns: (
            SIMD4(r.x, u.x, back.x, 0), SIMD4(r.y, u.y, back.y, 0),
            SIMD4(r.z, u.z, back.z, 0),
            SIMD4(-simd_dot(r, eye), -simd_dot(u, eye), -simd_dot(back, eye), 1)
        ))
    }

    static func projection(halfTan: SIMD2<Float>, near: Float, far: Float) -> simd_float4x4 {
        let z = far / (near - far)
        return simd_float4x4(columns: (
            SIMD4(1 / halfTan.x, 0, 0, 0), SIMD4(0, 1 / halfTan.y, 0, 0),
            SIMD4(0, 0, z, -1), SIMD4(0, 0, near * z, 0)
        ))
    }

    static func chase(position: SIMD3<Float>, vehicle: Axes, aspect: Float) -> Camera {
        let vertical = SIMD3<Float>(0, 1, 0)
        let eye = position - vehicle.forward * 7.8 + vertical * 2.85
        let aim = position + vehicle.forward * 6 + vertical * 0.80
        let forward = unit(aim - eye, fallback: vehicle.forward)
        let right = unit(simd_cross(forward, vertical), fallback: vehicle.right)
        let up = unit(simd_cross(right, forward), fallback: vertical)
        let axes = Axes(right: right, up: up, forward: forward)
        let halfFov = Float(34.0 * Double.pi / 180.0)
        let halfTan = SIMD2(aspect * tan(halfFov), tan(halfFov))
        let clip = projection(halfTan: halfTan, near: 0.10, far: 720)
        return Camera(viewProjection: clip * view(eye: eye, axes: axes),
                      eye: eye, axes: axes, halfTan: halfTan)
    }
}

#endif

// A deterministic monotonic presentation clock; native screen/app suspension
// does not become recorded drive time. Keep this independent of Metal.
struct NativeReplayClock {
    private var cursor: Double = 0
    private var epoch: Double = 0
    private(set) var active = false
    private(set) var finished = false
    var shouldRender: Bool { active && !finished }

    func seconds(at time: Double, duration: Double) -> Double {
        shouldRender ? min(duration, cursor + max(0, time-epoch)) : cursor
    }

    @discardableResult
    mutating func setActive(_ next: Bool, now: Double, duration: Double) -> Bool {
        guard next != active else { return false }
        if active { cursor = seconds(at: now, duration: duration) }
        epoch = now
        active = next
        return true
    }

    mutating func reset(now: Double) {
        cursor = 0; epoch = now; finished = false
    }

    mutating func finish(duration: Double) {
        cursor = duration; finished = true
    }
}

// Pure CPU component, also compiled in a Linux Swift host gate without
// Metal/simd APIs. Source contactLift's unnormalised tangent-plane normal
// and CG pivot are retained; support is calculated for the actual native
// equipped geometry (neutral or separately steered wheels, rendered shell and optics),
// NOT the browser's continuous wheel outline, visual phase or physics hull.
enum NativeContactSupportError: Error, Equatable {
    case incompatibleGeometry, invalidPose
}

struct NativeContactAxes: Equatable {
    // Native car-local +X right, +Y up, +Z backward. The existing camera
    // uses -back as forward; visual contact never changes camera axes.
    let right, up, back: SIMD3<Double>
}

/// Exact stock ZXC reduced-motion source rack: the committed wheelAngle,
/// not raw steer or a second cosmetic input/integrator. The source meshes
/// were baked at the neutral per-wheel center and mirrored scale. Applying
/// the local yaw around that center rotates positions AND their authored
/// normals once, without undoing/refactoring the baked mirror.
struct ZxcNativeWheelTransform: Equatable {
    let axes: NativeContactAxes
    let translation: SIMD3<Double>

    static func steering(yaw: Double, center: SIMD3<Double>) -> Self {
        let c=cos(yaw),s=sin(yaw)
        let r=SIMD3(c,0,-s),u=SIMD3<Double>(0,1,0),b=SIMD3(s,0,c)
        return .init(axes:.init(right:r,up:u,back:b),
                     translation:center-r*center.x-u*center.y-b*center.z)
    }
}

struct ZxcNativeWheelRack: Equatable {
    static let sourceLock = 0.8552113334772214
    static let verticesPerWheel = 1_115
    static let indicesPerWheel = 2_712
    let angle: Double
    let left, right: ZxcNativeWheelTransform

    init(angle: Double) throws {
        guard angle.isFinite, abs(angle)<=Self.sourceLock+1e-12 else {
            throw NativeContactSupportError.invalidPose
        }
        self.angle=angle
        let turn=tan(angle)
        // makeCar(...,31,...).userData.drive(rack,0,brake,roll,pitch,0):
        // signs [-1,1], front x +/- .849, y=.339, z=-1.38, independent
        // inside/outside Ackermann yaw. Original rear local matrix stays
        // neutral. No spin phase is available in the immutable ride state.
        func front(_ x:Double)->ZxcNativeWheelTransform {
            .steering(yaw:-atan2(turn,1-turn*x/2.76),center:SIMD3(x,0.339,-1.38))
        }
        left=front(-0.849);right=front(0.849)
    }
}

struct NativeContactExtremum: Equatable {
    let value: Double
    let verticesVisited, occupiedCells: Int
}

/// The exact split used by the real ZxcLiveVehicleMetal material owner.
/// The already authenticated decoder supplies these immutable positions,
/// not a second file loader or approximate vehicle dimensions. An 8^3
/// occupied-cell map is built once. AABB minima only reject cells; actual
/// vertices, not AABB corners or a proxy volume, determine final support.
struct ZxcNativeContactSupport {
    static let bodyCount = 19_024
    static let opticsCount = 903
    static let wheelCount = 4_460
    static let cgHeight = 0.445 // pinned stock ZXC, checked at live binding
    private let sprung: NativeContactMap
    private enum WheelMaps {
        case neutral(NativeContactMap)
        case steered(left:NativeContactMap,right:NativeContactMap,rear:NativeContactMap)
    }
    private let wheelMaps: WheelMaps
    let steeredWheels: Bool

    init(body: [SIMD3<Float>], optics: [SIMD3<Float>], wheels: [SIMD3<Float>], steeredWheels: Bool = false) throws {
        guard body.count == Self.bodyCount, optics.count == Self.opticsCount,
              wheels.count == Self.wheelCount else { throw NativeContactSupportError.incompatibleGeometry }
        sprung = try NativeContactMap(body + optics)
        self.steeredWheels=steeredWheels
        if steeredWheels {
            let n=ZxcNativeWheelRack.verticesPerWheel
            guard wheels.count==4*n else { throw NativeContactSupportError.incompatibleGeometry }
            wheelMaps = try .steered(left:NativeContactMap(Array(wheels[0..<n])),
                right:NativeContactMap(Array(wheels[n..<(2*n)])),rear:NativeContactMap(Array(wheels[(2*n)...])))
        } else {
            wheelMaps = try .neutral(NativeContactMap(wheels))
        }
    }

    /// Separate exact support minima are needed because the spring's local
    /// matrix applies to body AND optical geometry, not to the four wheels.
    func extrema(sprungNormal: SIMD3<Double>, wheelNormal n: SIMD3<Double>,
                 rack: ZxcNativeWheelRack? = nil) throws -> (body:NativeContactExtremum,wheels:NativeContactExtremum) {
        guard contactNormal(sprungNormal),contactNormal(n),steeredWheels == (rack != nil) else {
            throw NativeContactSupportError.invalidPose
        }
        let wheelResult:NativeContactExtremum
        switch wheelMaps {
        case .neutral(let map):
            wheelResult=map.minimum(n)
        case .steered(let left,let right,let rear):
            guard let rack else { throw NativeContactSupportError.invalidPose }
            // n·(R p+t) == (R^T n)·p+n·t. Query exact immutable
            // mesh support in its original neutral coordinate system.
            // Never scan/rewrite/allocate dynamic vertex arrays.
            func rotated(_ map:NativeContactMap,_ t:ZxcNativeWheelTransform)->NativeContactExtremum {
                let local=SIMD3(contactDot(n,t.axes.right),contactDot(n,t.axes.up),contactDot(n,t.axes.back))
                let m=map.minimum(local)
                return .init(value:m.value+contactDot(n,t.translation),verticesVisited:m.verticesVisited,occupiedCells:m.occupiedCells)
            }
            let a=rotated(left,rack.left),b=rotated(right,rack.right),c=rear.minimum(n)
            wheelResult = .init(value:min(a.value,b.value,c.value),verticesVisited:a.verticesVisited+b.verticesVisited+c.verticesVisited,
                                occupiedCells:a.occupiedCells+b.occupiedCells+c.occupiedCells)
        }
        return (sprung.minimum(sprungNormal),wheelResult)
    }

    struct Projection: Equatable {
        let axes: NativeContactAxes
        let cgDelta, correction: SIMD3<Double>
        let bodyMinimum, wheelMinimum, clearance: Double
        let verticesVisited: Int
    }

    /// Visual root correction only, relative to the committed terrain +
    /// air height. n=(-gx,1,-gz) is deliberately unnormalised so the dot
    /// product is vertical clearance in metres. gx,gz are the same source
    /// centreline grade plane expressed in native world axes. This is not
    /// a swept collision or a proof concerning curved ribbon triangles.
    ///
    /// Caller activates this query only for actual candidate rigid roll or
    /// a residual real airPitch. The latter is a native mesh-clearance
    /// extension after roll settles, not a claim of browser visual parity.
    func project(axes: NativeContactAxes, rigidRoll a: Double, springPitch: Double,
                 springRoll: Double, travel: Double, airY: Double,
                 gx: Double, gz: Double, rack: ZxcNativeWheelRack? = nil) throws -> Projection {
        guard a.isFinite,springPitch.isFinite,springRoll.isFinite,travel.isFinite,airY.isFinite,gx.isFinite,gz.isFinite,
              (-Double.pi...Double.pi).contains(a),
              abs(springPitch)<=100, abs(springRoll)<=100, (-0.131...0.081).contains(travel),
              (0...500).contains(airY), abs(gx)<=4, abs(gz)<=4,
              contactOrthonormal(axes) else { throw NativeContactSupportError.invalidPose }
        let c=cos(a), s=sin(a)
        let rolled = a==0 ? axes : NativeContactAxes(right:axes.right*c+axes.up*s,
            up:axes.up*c-axes.right*s,back:axes.back)
        // Source centerRollXZ holds the same centre of mass fixed while the
        // local roll rotates the root's up axis. The Y component is the CG
        // pivot floor, not another displacement to add AFTER contact lift.
        let delta = (axes.up - rolled.up) * Self.cgHeight
        let normal = SIMD3<Double>(-gx,1,-gz)
        let rootNormal = SIMD3(contactDot(normal,rolled.right),contactDot(normal,rolled.up),contactDot(normal,rolled.back))
        // Exact native sprung hierarchy Rx(pitch)*Rz(roll), neutral baked
        // shell pivot .347 and travel. The actual separately steered wheel
        // geometry remains outside the spring transform.
        let cp=cos(springPitch), sp=sin(springPitch), cr=cos(springRoll), sr=sin(springRoll)
        let right=SIMD3<Double>(cr,cp*sr,sp*sr), up=SIMD3<Double>(-sr,cp*cr,sp*cr), back=SIMD3<Double>(0,-sp,cp)
        let translation=SIMD3<Double>(0,0.347+travel,0)-up*0.347
        let shellNormal=SIMD3(contactDot(rootNormal,right),contactDot(rootNormal,up),contactDot(rootNormal,back))
        let support=try extrema(sprungNormal:shellNormal,wheelNormal:rootNormal,rack:rack)
        let bodyBottom=support.body.value+contactDot(rootNormal,translation), wheelBottom=support.wheels.value
        let bottom=min(bodyBottom,wheelBottom)
        let planeShift=gx*delta.x+gz*delta.z
        // Exact least vertical displacement consistent with the pivot AND
        // nonpenetration of the actually rendered native mesh against the
        // tangent plane. Unlike a source coarse far-air shortcut, this
        // exact minimum can always be queried (normally pivot dominates).
        let lift=max(delta.y,planeShift-airY-bottom)
        let correction=SIMD3<Double>(delta.x,lift,delta.z)
        let clearance=airY+lift-planeShift+bottom
        guard contactFinite(correction), clearance.isFinite else { throw NativeContactSupportError.invalidPose }
        return .init(axes:rolled,cgDelta:delta,correction:correction,
                     bodyMinimum:bodyBottom,wheelMinimum:wheelBottom,clearance:clearance,
                     verticesVisited:support.body.verticesVisited+support.wheels.verticesVisited)
    }
}

private func contactDot(_ a: SIMD3<Double>, _ b: SIMD3<Double>) -> Double { a.x*b.x+a.y*b.y+a.z*b.z }
private func contactDot(_ a: SIMD3<Double>, _ b: SIMD3<Float>) -> Double { a.x*Double(b.x)+a.y*Double(b.y)+a.z*Double(b.z) }
private func contactFinite(_ a: SIMD3<Double>) -> Bool { a.x.isFinite && a.y.isFinite && a.z.isFinite }
private func contactNormal(_ a: SIMD3<Double>) -> Bool {contactFinite(a)&&abs(a.x)<=16&&abs(a.y)<=16&&abs(a.z)<=16}
private func contactOrthonormal(_ a: NativeContactAxes) -> Bool {
    let r=a.right,u=a.up,b=a.back,eps=0.00002 // input may be existing Float renderer axes
    guard contactFinite(r),contactFinite(u),contactFinite(b),
          abs(contactDot(r,r)-1)<eps,abs(contactDot(u,u)-1)<eps,abs(contactDot(b,b)-1)<eps,
          abs(contactDot(r,u))<eps,abs(contactDot(r,b))<eps,abs(contactDot(u,b))<eps else {return false}
    let cross=SIMD3(r.y*u.z-r.z*u.y,r.z*u.x-r.x*u.z,r.x*u.y-r.y*u.x)
    return contactDot(cross,b)>1-eps
}

private struct NativeContactMap {
    private struct Cell {
        let points: [SIMD3<Float>]
        let low, high: SIMD3<Float>
    }
    private let cells: [Cell]
    private let first: SIMD3<Float>

    init(_ points: [SIMD3<Float>]) throws {
        guard let first=points.first,points.allSatisfy({p in
            p.x.isFinite&&p.y.isFinite&&p.z.isFinite&&abs(p.x)<20&&abs(p.y)<20&&abs(p.z)<20
        }) else {throw NativeContactSupportError.incompatibleGeometry}
        self.first=first
        var buckets=[[SIMD3<Float>]](repeating:[],count:512)
        func bin(_ x:Float,_ scale:Double,_ origin:Double)->Int {min(7,max(0,Int(Double(x)*scale+origin)))}
        // The material mesh intentionally contains coincident authored
        // corner vertices for normals/finish seams. Remove duplicate XYZ
        // from the CPU support map only; the rendered buffers are unchanged.
        var seen=Set<SIMD3<Float>>();seen.reserveCapacity(points.count)
        for p in points where seen.insert(p).inserted {
            buckets[bin(p.x,3.4,4)+8*bin(p.y,4,0)+64*bin(p.z,1.66,4)].append(p)
        }
        cells=buckets.compactMap{points in
            guard let start=points.first else {return nil}
            var lo=start,hi=start
            for p in points {
                lo=SIMD3(min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z));hi=SIMD3(max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z))
            }
            return Cell(points:points,low:lo,high:hi)
        }
    }

    func minimum(_ n: SIMD3<Double>) -> NativeContactExtremum {
        var best=contactDot(n,first),visited=1
        for cell in cells {
            let bound=contactDot(n,SIMD3(n.x<0 ? cell.high.x:cell.low.x,
                                        n.y<0 ? cell.high.y:cell.low.y,
                                        n.z<0 ? cell.high.z:cell.low.z))
            if bound>=best {continue}
            for point in cell.points {best=min(best,contactDot(n,point));visited+=1}
        }
        return .init(value:best,verticesVisited:visited,occupiedCells:cells.count)
    }
}
