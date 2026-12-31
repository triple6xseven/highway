import Foundation
private struct Oracle:Decodable {
    struct Row:Decodable {
        let x,z,heading:Double
        let point:NativeCityMapPoint,tile:Int,district:String,pocket:String?,zone:Int
    }
    let data:NativeCityMapAtlas,all:[Row]
}
@main enum MapChecks {
    static func main()throws {
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let atlas=try NativeCityMapAtlas.load()
        precondition(atlas.roads==oracle.data.roads&&atlas.reef==oracle.data.reef)
        precondition(atlas.trails.map(\.lines)==oracle.data.trails.map(\.lines)&&atlas.bypasses.map(\.lines)==oracle.data.bypasses.map(\.lines))
        var projected=0,labelChecks=0,local=0
        for row in oracle.all {
            let p=try NativeCityMapSnapshot(x:row.x,z:row.z,azimuth:row.heading,tick:7,sealed:[row.tile],resident:[row.tile],atlas:atlas)
            precondition(p.point==row.point && p.tile==row.tile && p.tick==7 && atlas.zone(row.x,row.z)==row.zone)
            precondition(p.district==row.district && p.pocket==row.pocket,"map label at \(row.x),\(row.z): \(p.district)/\(p.pocket ?? "-") vs \(row.district)/\(row.pocket ?? "-")")
            projected+=1;labelChecks+=2
            for nearby in [false,true] {
                let v=NativeCityMapViewport(point:p.point,nearby:nearby),s=v.normalized(p.point)
                precondition(v.contains(p.point)&&(0...1).contains(s.x)&&(0...1).contains(s.z))
                precondition(v.x>=0&&v.z>=0&&v.x+v.span<=2160&&v.z+v.span<=2160)
                local+=1
            }
        }
        let sealed=[126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,149,150,151,154,162,163,164,165,168,169,170,171,180,182,183,185,186,187,188,189,190]
        let origin=try NativeCityMapSnapshot(x:0,z:127,azimuth:0,tick:0,sealed:sealed,resident:[170,171,188,189],atlas:atlas)
        precondition(origin.tile==189 && origin.sealed.count==36 && origin.scopeEdges.count>0)
        // Every exterior edge must occur only once, unlike drawing all tile borders.
        let edgeKeys=origin.scopeEdges.map{"\($0.0.x),\($0.0.z):\($0.1.x),\($0.1.z)"}
        precondition(edgeKeys.count==Set(edgeKeys).count)
        let pair=try NativeCityMapSnapshot(x:-960,z:-240,azimuth:0,tick:1,sealed:[126,127],resident:[126,127],atlas:atlas)
        precondition(pair.scopeEdges.count==6)
        var refused=0
        for (x,z,a,t,s,r) in [(Double.nan,0.0,0.0,0,sealed,[189]),(0,127,Double.infinity,0,sealed,[189]),(0,127,0,-1,sealed,[189]),(0,127,0,0,sealed,[170]),(0,127,0,0,[189,189],[189]),(0,127,0,0,sealed,[189,189]),(0,127,0,0,[189],[189,190]),(0,127,0,0,[324],[324])]{
            do{_=try NativeCityMapSnapshot(x:x,z:z,azimuth:a,tick:t,sealed:s,resident:r,atlas:atlas);fatalError("invalid pose/scope accepted")}
            catch NativeCityMapError.invalidPose{refused+=1}catch NativeCityMapError.invalidScope{refused+=1}
        }
        var gate=NativeCityMapAdmission()
        for _ in 0..<128 {
            precondition(gate.begin(focused:false,paused:true)==nil && gate.begin(focused:true,paused:false)==nil)
            let g=gate.begin(focused:true,paused:true)!
            precondition(gate.begin(focused:true,paused:true)==nil && !gate.close(UUID()))
            gate.revoke()
            let h=gate.begin(focused:true,paused:true)!
            precondition(!gate.close(g) && gate.close(h) && !gate.close(h))
            refused+=6
        }
        var layouts=0
        for w in [360.0,430,480,568,640,754,772,896,1024,1366] {
            for h in [184.0,240,280,320,375,414,512] {
                let p=NativeCityMapLayout(width:w,height:h)!
                let rects=[p.heading,p.close,p.map,p.aside]
                precondition(rects.allSatisfy{$0.within(width:w,height:h)})
                precondition(p.map.w==p.map.h && p.close.w>=44 && p.close.h>=44)
                for i in rects.indices{for j in rects.indices where j>i{precondition(!rects[i].overlaps(rects[j]))}}
                layouts+=1
            }
        }
        precondition(NativeCityMapLayout(width:340,height:300)==nil && NativeCityMapLayout(width:900,height:100)==nil)
        print("ASHLEY_CITY_MAP_LAYOUT_PASS layouts=\(layouts) nonoverlap=true closeTarget44=true square=true invalidRefused=true")
        print("ASHLEY_CITY_MAP_HOST_PASS positions=\(projected) labels=\(labelChecks) viewports=\(local) refusals=\(refused) sourceGeometryExact=true hiddenSites=false noGPU=true")
    }
}
