import Foundation
import simd

// The current authored scene (14b039d) promises these replay-selected
// placements only. Read-only visibility of omitted originals is a refusal,
// never a smaller camera, cropped mesh, synthetic landscape or physics edit.
enum CanyonLiveCoverageError: Error, Equatable {
    case stationOutsideExport(Double)
    case omittedScenery(section: Int, cycle: Int)
    case omittedRoad(cycle: Int, firstStation: Double)
    case invalidView
}

struct CanyonLiveCoverage {
    static let sourceRevision = "2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let sourceTree = "bdbde5d7dbbece7035d350a02891de8e59e17daf"
    static let sceneryManifestSHA = "68c075f2c79731f528944e39305dd5719b9ad100c8354d50ff1b42f0c2aa5985"
    static let allowedStations = 0.0...1100.0
    // Actual source makeTouge().prepare() body bounding boxes for ALL 20
    // authored sections, including the ones not packed by the replay export.
    // Values below are Float32 words from the source bake. The independent JS
    // test regenerates each from the archived exact source and checks all 120.
    static let sourceLap = SIMD3<Float>(67.41869679390788,-139.20000000000002,-1605.7059679560136)
    static let sourceBounds: [CanyonBounds] = [
        .init(min:SIMD3(-99.66121673583984,-44.81138229370117,-153.42962646484375),max:SIMD3(98.2180404663086,15.978370666503906,2.3870489597320557)),
        .init(min:SIMD3(-82.06906127929688,-55.069271087646484,-288.8420104980469),max:SIMD3(123.20064544677734,9.550188064575195,-89.16688537597656)),
        .init(min:SIMD3(73.74066925048828,-63.99274826049805,-322.0388488769531),max:SIMD3(255.17355346679688,3.8012826442718506,-107.72848510742188)),
        .init(min:SIMD3(4.332035541534424,-71.38639068603516,-368.3167724609375),max:SIMD3(184.8519287109375,-4.8085103034973145,-176.19137573242188)),
        .init(min:SIMD3(-72.00192260742188,-82.02764129638672,-439.1748352050781),max:SIMD3(107.6112060546875,-13.0249662399292,-199.3035430908203)),
        .init(min:SIMD3(53.557804107666016,-87.90505981445312,-472.2920227050781),max:SIMD3(247.08775329589844,-25.930845260620117,-285.9103698730469)),
        .init(min:SIMD3(78.4585189819336,-89.7548828125,-576.3921508789062),max:SIMD3(268.35931396484375,-31.116107940673828,-411.968017578125)),
        .init(min:SIMD3(41.355865478515625,-96.73039245605469,-676.2329711914062),max:SIMD3(234.23226928710938,-31.054250717163086,-502.17437744140625)),
        .init(min:SIMD3(52.53190994262695,-91.51785278320312,-755.6248779296875),max:SIMD3(238.214111328125,-33.924720764160156,-631.9274291992188)),
        .init(min:SIMD3(186.58631896972656,-111.29402923583984,-847.3824462890625),max:SIMD3(381.6169738769531,-41.04652786254883,-677.1229858398438)),
        .init(min:SIMD3(164.27391052246094,-120.63162231445312,-932.4432983398438),max:SIMD3(374.5277099609375,-54.01725387573242,-741.2169799804688)),
        .init(min:SIMD3(13.732352256774902,-129.141357421875,-957.7802734375),max:SIMD3(200.16061401367188,-64.0306625366211,-761.0420532226562)),
        .init(min:SIMD3(-4.167600631713867,-133.9022674560547,-1045.3814697265625),max:SIMD3(191.51248168945312,-70.51730346679688,-891.9336547851562)),
        .init(min:SIMD3(35.58357238769531,-137.1343231201172,-1224.9315185546875),max:SIMD3(186.6083984375,-72.08497619628906,-1042.132080078125)),
        .init(min:SIMD3(-77.24478912353516,-145.24725341796875,-1276.1153564453125),max:SIMD3(135.95742797851562,-79.57457733154297,-1070.4248046875)),
        .init(min:SIMD3(-41.880271911621094,-153.73683166503906,-1346.529541015625),max:SIMD3(155.37864685058594,-87.02045440673828,-1151.9918212890625)),
        .init(min:SIMD3(95.35755157470703,-162.02297973632812,-1410.2135009765625),max:SIMD3(275.1736145019531,-95.37576293945312,-1159.2838134765625)),
        .init(min:SIMD3(0.3534539043903351,-169.70223999023438,-1419.1953125),max:SIMD3(175.46217346191406,-103.49365234375,-1224.0679931640625)),
        .init(min:SIMD3(-61.96466827392578,-179.62350463867188,-1527.77587890625),max:SIMD3(132.93663024902344,-115.23661804199219,-1337.1009521484375)),
        .init(min:SIMD3(-33.09878158569336,-181.36216735839844,-1613.202880859375),max:SIMD3(166.26878356933594,-125.25543975830078,-1454.1705322265625)),
    ]
    private static let allScenery = sourceBounds.dropFirst().reduce(sourceBounds[0]) { $0.union($1) }
    private struct RoadGroup {
        let first, last: Double
        let bounds: CanyonBounds
    }
    private let roadGroups: [RoadGroup]
    private let roadEnvelope: CanyonBounds
    // NativeRoadProfile renders all current-lap samples but only the last
    // 24m of the preceding lap. This is the EXACT Float32 translation used
    // in the existing sampled ribbon (not a second/synthesized road).
    private let roadLap: SIMD3<Float>
    private static let previousRibbonStart = 2376.0

    init(route: SliceRoute) throws {
        guard route.id == "canyon", route.index == 0, route.layout == 1, route.direction == 1,
              route.length == 2400, route.halfWidth == 6.4, route.samples.count == 1201,
              Self.sourceBounds.count == 20 else { throw CanyonLiveCoverageError.invalidView }
        let first = route.samples[0], last = route.samples[route.samples.count-1]
        guard first.s == 0, last.s == 2400,
              abs(sin(last.heading-first.heading))<0.001, cos(last.heading-first.heading)>0.999,
              route.samples.allSatisfy({$0.bank == 0}) else { throw CanyonLiveCoverageError.invalidView }
        func point(_ r: RouteSample) -> SIMD3<Float> { SIMD3(Float(r.x),Float(r.y),Float(r.z)) }
        roadLap = point(last)-point(first)
        // 12 two-metre segments per group. Include source ribbon edge paint
        // and dash height (.018m). Native triangle vertices interpolate
        // inside endpoint hulls, so this is a conservative geometric bound.
        var groups: [RoadGroup] = []
        groups.reserveCapacity(100)
        for start in stride(from:0,to:route.samples.count-1,by:12) {
            let end = Swift.min(start+12,route.samples.count-1)
            var lo = SIMD3<Float>(repeating:.infinity), hi = SIMD3<Float>(repeating:-.infinity)
            for i in start...end {
                let r = route.samples[i]
                guard r.s == Double(i*2) else { throw CanyonLiveCoverageError.invalidView }
                let center = point(r), h = Float(r.heading), w = Float(route.halfWidth)
                let offset = SIMD3(w*cos(h),0,w*sin(h))
                lo = simd_min(lo,simd_min(center-offset,center+offset))
                hi = simd_max(hi,simd_max(center-offset,center+offset)+SIMD3(0,0.018,0))
            }
            groups.append(RoadGroup(first:route.samples[start].s,last:route.samples[end].s,bounds:.init(min:lo,max:hi)))
        }
        guard let a=groups.first, groups.count == 100,
              groups.contains(where:{$0.last == Self.previousRibbonStart}) else { throw CanyonLiveCoverageError.invalidView }
        roadGroups = groups
        roadEnvelope = groups.dropFirst().reduce(a.bounds){$0.union($1.bounds)}
    }

    static func validateStation(_ s: Double) throws {
        guard s.isFinite, allowedStations.contains(s) else { throw CanyonLiveCoverageError.stationOutsideExport(s) }
    }
    static func retained(section: Int, cycle: Int) -> Bool {
        cycle == 0 && (0...13).contains(section) || cycle == -1 && section == 19
    }

    // A translated interval can intersect the eye-radius sphere only for
    // these integer cycles. The +1m is conservative arithmetic margin, not
    // an actual culling/range change. The subsequent exact frustum tests use
    // the same bounds, padding and source radius as the authored renderer.
    private static func cycles(eyeZ: Float, bounds: CanyonBounds, lapZ: Float, radius: Float) throws -> ClosedRange<Int>? {
        let z=Double(eyeZ), lap = -Double(lapZ), r=Double(radius)+1
        guard z.isFinite, abs(z)<100_000, lap>1000, lap<2000, r.isFinite, r>0, r<3000 else {
            throw CanyonLiveCoverageError.invalidView
        }
        let lo=Int(ceil((Double(bounds.min.z)-z-r)/lap)), hi=Int(floor((Double(bounds.max.z)-z+r)/lap))
        guard lo<=hi else { return nil }
        guard hi-lo<=6 else { throw CanyonLiveCoverageError.invalidView }
        return lo...hi
    }

    func validate(station: Double, camera: NativeRendererMath.Camera) throws {
        try Self.validateStation(station)
        let f = CanyonFrustum(camera:camera)
        if let candidates = try Self.cycles(eyeZ:camera.eye.z,bounds:Self.allScenery,
                                           lapZ:Self.sourceLap.z,radius:CanyonFrustum.radius) {
            for cycle in candidates {
                let t=Self.sourceLap*Float(cycle)
                for section in Self.sourceBounds.indices where !Self.retained(section:section,cycle:cycle) {
                    if f.visible(Self.sourceBounds[section],translation:t) {
                        throw CanyonLiveCoverageError.omittedScenery(section:section,cycle:cycle)
                    }
                }
            }
        }
        // Road shader uses camera far=720 instead of body radial fade 335.
        // Its furthest frustum corner gives a conservative cycle radius.
        // Do not mistake authored low deck for the missing road surface.
        let furthest = Float(720)*sqrt(1+simd_length_squared(camera.halfTan))
        if let candidates=try Self.cycles(eyeZ:camera.eye.z,bounds:roadEnvelope,lapZ:roadLap.z,radius:furthest) {
            let v=RoadClip(camera:camera)
            for cycle in candidates where cycle != 0 {
                let t=roadLap*Float(cycle)
                guard v.visible(roadEnvelope,translation:t) else { continue }
                for group in roadGroups where cycle != -1 || group.last<=Self.previousRibbonStart {
                    if v.visible(group.bounds,translation:t) {
                        throw CanyonLiveCoverageError.omittedRoad(cycle:cycle,firstStation:group.first)
                    }
                }
            }
        }
    }

    private struct RoadClip {
        private let a,b,c,d,e,f: SIMD4<Float>
        init(camera: NativeRendererMath.Camera) {
            let m=camera.viewProjection.columns
            let x=SIMD4(m.0.x,m.1.x,m.2.x,m.3.x), y=SIMD4(m.0.y,m.1.y,m.2.y,m.3.y)
            let z=SIMD4(m.0.z,m.1.z,m.2.z,m.3.z), w=SIMD4(m.0.w,m.1.w,m.2.w,m.3.w)
            a=w+x;b=w-x;c=w+y;d=w-y;e=z;f=w-z
        }
        private func hit(_ b: CanyonBounds,_ p: SIMD4<Float>) -> Bool {
            simd_dot(p,SIMD4(p.x>=0 ? b.max.x:b.min.x,p.y>=0 ? b.max.y:b.min.y,p.z>=0 ? b.max.z:b.min.z,1))>=0
        }
        func visible(_ local: CanyonBounds,translation: SIMD3<Float>) -> Bool {
            let box=local.translated(translation,pad:CanyonFrustum.pad)
            return hit(box,a)&&hit(box,b)&&hit(box,c)&&hit(box,d)&&hit(box,e)&&hit(box,f)
        }
    }
}
