import Foundation
private enum Failure:Error {case assertion(String)}
private func check(_ fact:Bool,_ what:String)throws {if !fact{throw Failure.assertion(what)}}
@main @MainActor enum CityWideChecks {
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1])
        let composed=root.appendingPathComponent("CityComposedVisualAssetsV1"),population=root.appendingPathComponent("CityPopulationAssetsV1")
        let terrain=try CityTerrainVisualResource.load(contextRoot:composed.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:composed.appendingPathComponent("CityPracticeAssets"))
        let world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")))
        let buildings=try CityBuildingsVisualPack.load(root:population.appendingPathComponent("Buildings"))
        let skyline=CitySkylineSelector(resource:try CitySkylineVisualResources.load(root:population.appendingPathComponent("Skyline")))
        _=try CityAdvancedSkyGeometry.load(positions:Data(contentsOf:root.appendingPathComponent("CityAdvancedSkyX33/SkyPositions.bin")),indices:Data(contentsOf:root.appendingPathComponent("CityAdvancedSkyX33/SkyIndices.bin")))
        let regionBytes=try Data(contentsOf:composed.appendingPathComponent("CityTerrainVisualContextV1/TerrainRegions.bin"))
        try check(CityArchiveDigest.hex(regionBytes)==CityTerrainVisualContext.regionSHA256,"terrain proof metadata seal")
        func rejectBox(_ b:[Double],offset:Int=0,tx:Double=0,tz:Double=0,pad:Double=0,planes:[[Double]])->Bool {
            planes.contains{p in
                let xx=b[offset+(p[0]>0 ? 3:0)]+tx+(p[0]>0 ? pad:-pad)
                let yy=b[offset+(p[1]>0 ? 4:1)]+(p[1]>0 ? pad:-pad)
                let zz=b[offset+(p[2]>0 ? 5:2)]+tz+(p[2]>0 ? pad:-pad)
                return p[0]*xx+p[1]*yy+p[2]*zz+p[3] < -1e-8
            }
        }
        var views=0,blockedCamera=0,blockedStock=0,blockedWide=0,newMissing=Set<Int>(),extraTerrain=0,extraSkyline=0,lostTerrainCandidates=0,lostSkylineCandidates=0,extraBuildings=0,lostFacadeCandidates=0,maxTerrain=0,maxSkyline=0,maxBuildingIndices=0,negative=0
        // Actual sealed terrain and boom obstacles, real source camera math.
        // Stationary sample grid in legacy four-tile live domain, not a
        // driving trace. No new terrain radius, palette or quality setting.
        for (w,h) in [(896,414),(960,400),(414,896)] {
            for x in stride(from:-115.0,through:115.0,by:23) {for z in stride(from:5.0,through:235.0,by:23) {for heading in 0..<16 {
                let stock:CityAdvancedChaseMath.Result
                do {stock=try CityAdvancedChaseMath.project(world:world,x:x,z:z,bearing:Double(heading)*Double.pi/8,base:world.baseHeight(x:x,z:z),grade:0,dt:0,reset:true,priorBoom:nil,width:w,height:h,reach:305.76,tick:0)}
                catch CityAdvancedChaseWorldError.unavailableShelterState {blockedCamera+=1;continue}
                let v=stock.view,i=stock.terrainInput
                // Valid bounded packet fixture. Exact source camera and
                // actual resource selectors; these are not live palette receipts.
                var words=[SIMD4<Float>](repeating:.zero,count:16)
                words[0]=SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0)
                words[1]=SIMD4(0.1,0.2,0.3,0);words[2]=words[1];words[3]=words[1];words[5]=words[1]
                words[7]=SIMD4(0.64,10.6,0,0);words[13]=SIMD4(305.76,660.04,0.5,0);words[14]=SIMD4(0,0,0,38)
                let material=try CityStockTerrainUniforms.clearHeliosFourTileChase(words.map{[$0.x,$0.y,$0.z,$0.w]},sourceX:x,sourceZ:z)
                var sky=[SIMD4<Float>](repeating:.zero,count:8);sky[0]=words[0];sky[1]=words[1];sky[2]=words[2];sky[3]=words[3]
                func q(_ a:CityAdvancedChaseProjection)->CitySkylineQuery {.init(eye:a.eye,planes:a.planes,reach:CitySkylineQuery.sourceReach,horizon:CitySkylineQuery.sourceHorizon)}
                let baseTerrain=try terrain.selection.select(i).flatMap(\.rows),baseSkyline=try skyline.select(q(v))
                let basePlan:CityBuildingsDrawPlan?
                do {basePlan=try CityBuildingsDrawPlan(pack:buildings,input:i,glClipColumns:v.clip,material:material)}
                catch CityBuildingsVisualError.missingTile {blockedStock+=1;basePlan=nil}
                _=try CityAdvancedSkyPacket.prepare(view:v.view,projection:v.projection,clip:v.clip,eye:i.eye,width:w,height:h,sourceSky:sky)
                _=try CitySkylineDrawPacket.prepare(query:q(v),view:v.view,projection:v.projection,clip:v.clip,material:words,width:w,height:h)
                for strength in [70,100] {
                    var setting=NativeSoloSettings();setting.wideStrength=strength
                    let lens=try NativeWideLensPlan.make(settings:setting,width:w,height:h,baseFOV:v.fov)!
                    let candidate=try CityWideCaptureProjection.prepare(stock:stock,lens:lens),a=candidate.view,t=candidate.terrain
                    try check(a.eye==v.eye && a.target==v.target && a.view==v.view && a.near==v.near && a.far==v.far && a.fov>v.fov && t.reach==i.reach,"pose/depth/reach changed")
                    let ar=try terrain.selection.select(t).flatMap(\.rows),sr=try skyline.select(q(a))
                    let oldTerrain=Set(baseTerrain.map(\.patch)),newTerrain=Set(ar.map(\.patch)),oldSky=Set(baseSkyline.map(\.serial)),newSky=Set(sr.map(\.serial))
                    // AABB-vs-plane tests are conservative, not exact
                    // intersections. A wider frustum can remove a false
                    // positive behind the eye. Establish homogeneous point
                    // inclusion independently: w/z are bit-identical, and
                    // x/y scale strictly toward zero. Never count AABB
                    // differences as lost rendered pixels.
                    let sx=a.projection[0].x/v.projection[0].x,sy=a.projection[1].y/v.projection[1].y
                    try check(sx>0 && sx<1 && sy>0 && sy<1 && zip(a.clip,v.clip).allSatisfy{c,d in
                        c.z==d.z && c.w==d.w && abs(c.x-d.x*sx)<=1e-10*max(1,abs(c.x)) && abs(c.y-d.y*sy)<=1e-10*max(1,abs(c.y))
                    },"homogeneous stock frustum not contained")
                    let lostTerrain=oldTerrain.subtracting(newTerrain)
                    for row in baseTerrain where lostTerrain.contains(row.patch) {
                        let x=Double(Float(bitPattern:row.worldXWord)),z=Double(Float(bitPattern:row.worldZWord))
                        let ys=regionBytes.withUnsafeBytes{raw in
                            [0,4].map{Double(Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:row.patch*32+$0,as:UInt32.self))))}
                        }
                        try check(rejectBox([x-30,ys[0]-0.04,z-30,x+30,ys[1]+0.04,z+30],planes:t.planes),"terrain old-only AABB not proven outside capture")
                    }
                    lostTerrainCandidates+=lostTerrain.count
                    let lostSky=oldSky.subtracting(newSky)
                    try check(lostSky.isEmpty,"unexpected skyline old-only candidate, needs separate bound proof")
                    lostSkylineCandidates+=lostSky.count
                    extraTerrain+=newTerrain.subtracting(oldTerrain).count;extraSkyline+=newSky.subtracting(oldSky).count
                    maxTerrain=max(maxTerrain,ar.count);maxSkyline=max(maxSkyline,sr.count)
                    _=try CityTerrainContextClip.pack(a.clip,planes:t.planes)
                    _=try CityAdvancedSkyPacket.prepare(view:a.view,projection:a.projection,clip:a.clip,eye:t.eye,width:w,height:h,sourceSky:sky,lens:lens)
                    _=try CitySkylineDrawPacket.prepare(query:q(a),view:a.view,projection:a.projection,clip:a.clip,material:words,width:w,height:h,lens:lens)
                    // Existing live owner refuses absent geometry; never skip
                    // a selected missing tile or substitute distant boxes.
                    do {
                        let p=try CityBuildingsDrawPlan(pack:buildings,input:t,glClipColumns:a.clip,material:material)
                        if let basePlan {
                            let old=Set(basePlan.rows.map(\.id)),new=Set(p.rows.map(\.id))
                            let lost=old.subtracting(new)
                            for row in basePlan.rows where lost.contains(row.id) {
                                let mesh=buildings.manifest.rows[row.id],tx=row.offsetX,tz=row.offsetZ
                                if rejectBox(mesh.bounds,tx:tx,tz:tz,planes:t.planes){continue}
                                for index in stride(from:row.start/192*6,to:min(mesh.window.count,((row.start+row.count+191)/192)*6),by:6) {
                                    let b=mesh.window,p=t.eye,pad=0.035
                                    let dx=max(0,b[index]-pad+tx-p[0],p[0]-b[index+3]-pad-tx)
                                    let dy=max(0,b[index+1]-pad-p[1],p[1]-b[index+4]-pad)
                                    let dz=max(0,b[index+2]-pad+tz-p[2],p[2]-b[index+5]-pad-tz)
                                    let outsideReach=dx*dx+dy*dy+dz*dz>=t.reach*t.reach
                                    try check(outsideReach || rejectBox(b,offset:index,tx:tx,tz:tz,pad:pad,planes:t.planes),"facade old-only window not proven outside capture")
                                }
                            }
                            lostFacadeCandidates+=lost.count;extraBuildings+=new.subtracting(old).count
                        }
                        maxBuildingIndices=max(maxBuildingIndices,p.rows.reduce(0){$0+$1.count})
                    } catch CityBuildingsVisualError.missingTile(let id) {blockedWide+=1;if basePlan != nil{newMissing.insert(id)}}
                    if views==0 {
                        let foreign=try NativeWideLensPlan.make(settings:setting,width:w+1,height:h,baseFOV:v.fov)!
                        do {_=try CityWideCaptureProjection.prepare(stock:stock,lens:foreign);throw Failure.assertion("foreign viewport accepted")} catch CityChaseError.invalidView {negative+=1}
                        var wrong=v.clip;wrong[3].x+=0.1
                        let forged=CityAdvancedChaseProjection(eye:v.eye,target:v.target,fov:v.fov,near:v.near,far:v.far,aspect:v.aspect,view:v.view,projection:v.projection,clip:wrong,planes:v.planes)
                        do {_=try CityWideCaptureProjection.make(stock:forged,lens:lens);throw Failure.assertion("forged stock accepted")} catch CityChaseError.invalidView {negative+=1}
                        do {_=try CitySkylineDrawPacket.prepare(query:q(a),view:a.view,projection:a.projection,clip:a.clip,material:words,width:w,height:h,lens:foreign);throw Failure.assertion("foreign lens skyline accepted")} catch CitySkylineError.invalidQuery {negative+=1}
                        do {_=try CityAdvancedSkyPacket.prepare(view:a.view,projection:a.projection,clip:a.clip,eye:t.eye,width:w,height:h,sourceSky:sky,lens:foreign);throw Failure.assertion("foreign lens sky accepted")} catch CityAdvancedSkyError.invalidSource {negative+=1}
                        do {_=try CityAdvancedSkyPacket.prepare(view:a.view,projection:a.projection,clip:a.clip,eye:t.eye,width:w,height:h,sourceSky:sky);throw Failure.assertion("untyped wide sky accepted")} catch CityAdvancedSkyError.invalidSource {negative+=1}
                        do {_=try CitySkylineDrawPacket.prepare(query:q(a),view:a.view,projection:a.projection,clip:a.clip,material:words,width:w,height:h);throw Failure.assertion("untyped wide skyline accepted")} catch CitySkylineError.invalidQuery {negative+=1}
                        do {_=try CitySkylineDrawPacket.prepare(query:q(v),view:a.view,projection:a.projection,clip:a.clip,material:words,width:w,height:h,lens:lens);throw Failure.assertion("stale stock frustum accepted")} catch CitySkylineError.invalidQuery {negative+=1}
                        do {_=try CityTerrainContextClip.pack(a.clip,planes:i.planes);throw Failure.assertion("stale stock terrain accepted")} catch CityTerrainContextDrawError.unsupported {negative+=1}
                        do {_=try CityAdvancedSkyPacket.prepare(view:v.view,projection:v.projection,clip:v.clip,eye:i.eye,width:w,height:h,sourceSky:sky,lens:lens);throw Failure.assertion("stock projection with wide lens accepted")} catch CityAdvancedSkyError.invalidSource {negative+=1}
                    }
                    views+=1
                }
            }}}
        }
        try check(views>10_000 && extraTerrain>0 && extraSkyline>0 && extraBuildings>0 && negative==9 && maxTerrain<=361 && maxSkyline<=713 && blockedStock==0 && blockedWide==0 && newMissing.isEmpty && lostFacadeCandidates>0 && lostTerrainCandidates>0,"coverage or negative-control count")
        print("ASHLEY_CITY_WIDE_SOURCE_PASS views=\(views) blockedCamera=\(blockedCamera) blockedStock=\(blockedStock) blockedWide=\(blockedWide) newMissingTiles=\(newMissing.sorted()) extraTerrain=\(extraTerrain) extraSkyline=\(extraSkyline) extraBuildings=\(extraBuildings) maxTerrain=\(maxTerrain) maxSkyline=\(maxSkyline) maxBuildingIndices=\(maxBuildingIndices) lostFacadeCandidates=\(lostFacadeCandidates) lostTerrainCandidates=\(lostTerrainCandidates) lostSkylineCandidates=\(lostSkylineCandidates) refusals=\(negative) realAssets=true runtime=false GPU=false")
    }
}
