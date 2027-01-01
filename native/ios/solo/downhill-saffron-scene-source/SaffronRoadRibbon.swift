import Foundation

/// Source-geometry-only road capability: original 14-column rolling deck and
/// rail cross-section, three exact translated Saffron laps. The renderer must
/// qualify the original material/station UV semantics before drawing it.
/// No fallback to Canyon's 3-strip preview mesh, no Metal/product owner.
struct SaffronRoadRibbon {
    enum Failure:Error {case identity,layout,sourceRow,sourceIndex}
    struct Route:Decodable {
        let id:String;let index,layout,direction:Int;let length,halfWidth,sectionsMetres:Double;let lapTranslation:[Double]
    }
    struct Plan:Decodable {
        let route:Route
        let sourceWasmBlob,sourceWasmSHA,sourceVertexShaderSHA,sourceFragmentShaderSHA,sourceIndexSHA,sourceUVSHA,sourceStationSHA,worldRowsSHA:String
        let columns,sourceRollingRows,sourceRollingIndices,rowCount,rowStride,firstStation,lastStation,roadVertices,triangles,sectionCount,sectionStationSpan:Int
        let sourceCrossSectionUV,sourceActualRailBoundaries,lapTranslation,groundedCameraScope:[Double]
        let maxFrustumRadiusMetres,conservativeOmittedLapZ,maximumRailReach,maxAbsGeometryResidual:Double
        let notRendered:Bool
    }
    struct Vertex:Equatable {
        let position:SIMD3<Float>
        // Original cross section UVs. Absolute station is separate from the
        // Web shader's rolling local 'along' and lapPosition uniforms.
        let sectionUV:SIMD2<Float>;let absoluteStation:Float
    }
    struct Section {
        let firstStation:Int;let indices:Range<Int>;let min,max:SIMD3<Float>
    }
    let vertices:[Vertex],indices:[UInt32],sections:[Section]
    let lapTranslation:SaffronRoadPoint
    static let sourceCrossSection:[Float] = [-6.949999809265137,0.7900000214576721,-6.539999961853027,0.7900000214576721,-6.539999961853027,0.7099999785423279,-6.579999923706055,0.6100000143051147,-6.579999923706055,0.33000001311302185,-6.460000038146973,0.25999999046325684,-6.399999618530273,0,6.399999618530273,0,6.460000038146973,0.25999999046325684,6.579999923706055,0.33000001311302185,6.579999923706055,0.6100000143051147,6.539999961853027,0.7099999785423279,6.539999961853027,0.7900000214576721,6.949999809265137,0.7900000214576721]
    static func build(route:SaffronPassRoute,planBytes:Data,sourceRows:Data)throws->SaffronRoadRibbon {
        guard sourceRows.startIndex==0,sourceRows.count==3601*176,planBytes.count<=4096 else{throw Failure.layout}
        let p=try JSONDecoder().decode(Plan.self,from:planBytes),q=p.route
        let start=try route.point(at:0,lateral:0),end=try route.point(at:2400,lateral:0),lap=[end.x,end.y,end.z]
        guard route.id=="ridge1",route.index==1,route.layout==1,route.direction==1,!route.banked,!route.divided,route.version==4,
              start.x==0,start.y==0,start.z==0,q.id==route.id,q.index==route.index,q.layout==route.layout,q.direction==route.direction,
              q.length==SaffronPassRoute.length,q.halfWidth==SaffronPassRoute.halfWidth,q.sectionsMetres==120,q.lapTranslation==lap,p.lapTranslation==lap,
              p.sourceWasmBlob=="86e1ef6b749204be32b3a17f4210b67e85fe8b98",p.sourceWasmSHA=="1ef5fc2ff6a38338f9a5c6ee72b4b24797cc0dd8bfc7c0fef1edce669b683c5f",
              p.sourceVertexShaderSHA=="2c006c4ee080bdbe25d162f9dbbbf98684d24229369375be21cb56e19b5355e5",p.sourceFragmentShaderSHA=="f947ef09b3a4ddb395446311c50be002f1fc34edca95c4a46e10513dadbb9902",
              p.sourceIndexSHA=="85404662c2c45bf4d8c424bef5c2d67556a9658a41d769d133deefc5151e18a5",p.sourceUVSHA=="922d8d3af6b6408615d432128c072819e16bf924b73d52ab9312882a34d78c3b",p.sourceStationSHA=="f20f65543683a79597cea3eef9a6eb748f3a9b9367e2cb4df347a8d446df8d2b",p.worldRowsSHA=="80af589ad3275a4a5152f2b327bdddf4995f8be3b31af16d9fe8ad35301335aa" else{throw Failure.identity}
        let uv=p.sourceCrossSectionUV.map(Float.init)
        guard uv.map(\.bitPattern)==sourceCrossSection.map(\.bitPattern),p.sourceCrossSectionUV==sourceCrossSection.map(Double.init),
              p.columns==14,p.sourceRollingRows==241,p.sourceRollingIndices==18_720,p.rowCount==3601,p.rowStride==176,p.firstStation == -2400,p.lastStation==4800,
              p.roadVertices==50_414,p.triangles==93_600,p.sectionCount==60,p.sectionStationSpan==120,p.groundedCameraScope==[0,2400],p.notRendered,
              p.sourceActualRailBoundaries==[Double(uv[12]),Double(uv[14])],abs(Double(uv[14])-SaffronPassRoute.halfWidth)<1e-6,
              p.maximumRailReach==Double(uv[26]),p.maxAbsGeometryResidual<1e-10,p.conservativeOmittedLapZ>p.maxFrustumRadiusMetres,p.maxFrustumRadiusMetres>1453 else{throw Failure.layout}
        let bytes=[UInt8](sourceRows)
        func word(_ i:Int)->UInt32 { UInt32(bytes[i]) | UInt32(bytes[i+1])<<8 | UInt32(bytes[i+2])<<16 | UInt32(bytes[i+3])<<24 }
        func station(_ i:Int)->Double {Double(bitPattern:UInt64(word(i)) | UInt64(word(i+4))<<32)}
        var v:[Vertex]=[];v.reserveCapacity(50_414)
        for row in 0..<3601 {
            let s=Double(row*2-2400),at=row*176
            guard station(at)==s else{throw Failure.sourceRow}
            for col in 0..<14 {
                let a=uv[col*2],h=uv[col*2+1],q=try route.point(at:s,lateral:Double(a))
                let xyz=SIMD3(Float(q.x),Float(q.y+Double(h)),Float(q.z))
                let i=at+8+col*12
                guard xyz.x.bitPattern==word(i),xyz.y.bitPattern==word(i+4),xyz.z.bitPattern==word(i+8) else{throw Failure.sourceRow}
                v.append(.init(position:xyz,sectionUV:SIMD2(a,h),absoluteStation:Float(s)))
            }
        }
        // Same original Web mountainRibbon index corner order, with shared
        // rows across all sections and both translated seams. No re-triangulation.
        var ix:[UInt32]=[],sections:[Section]=[];ix.reserveCapacity(280_800);sections.reserveCapacity(60)
        for section in 0..<60 {
            let first=ix.count
            var lo=SIMD3<Float>(repeating:.infinity),hi=SIMD3<Float>(repeating:-.infinity)
            for row in (section*60)..<((section+1)*60) {
                for col in 0..<13 {
                    let a=UInt32(row*14+col)
                    for i in [a,a+1,a+14,a+14,a+1,a+15] {
                        guard i<v.count else{throw Failure.sourceIndex}
                        let p=v[Int(i)].position
                        lo=SIMD3(min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z));hi=SIMD3(max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z));ix.append(i)
                    }
                }
            }
            sections.append(.init(firstStation:section*120-2400,indices:first..<ix.count,min:lo,max:hi))
        }
        guard v.count==50_414,ix.count==280_800,sections.count==60 else{throw Failure.layout}
        return .init(vertices:v,indices:ix,sections:sections,lapTranslation:end)
    }
}
