import Foundation
import simd

@main enum CanyonWideNativeChecks {
    struct Fault:Error{let detail:String}
    struct Inputs:Decodable {
        struct Plan:Decodable {let w,h,strength,n:Int}
        let plans:[Plan]
    }
    struct Rail:Decodable {
        struct Pose:Decodable {let s,lateral,x,y,z,yaw,roadHeading,grade:Double}
        let sourceRevision:String;let vehicleID:Int;let handling:String;let poses:[Pose]
    }
    struct Face:Hashable {let a,b,c:UInt32}
    static func require(_ value:Bool,_ message:String)throws{if !value{throw Fault(detail:message)}}
    static func compareMesh(_ stock:CanyonFullRibbonData,_ wide:CanyonFullRibbonData,coverage:CanyonWideRoadCoverage)throws {
        let n=coverage.radiusLaps,old=stock.mesh,new=wide.mesh,oldRows=3601,newRows=coverage.rows
        try require(new.vertices.count==coverage.vertices && new.indices.count==coverage.indices && wide.sections.count==coverage.sections,"wide mesh counts")
        try require(old.vertices.count==27774 && old.indices.count==74052,"stock mesh counts")
        let rowOffset=(n-1)*1200
        var map=Array(repeating:UInt32(0),count:old.vertices.count)
        for strip in 0..<3 {for row in 0..<oldRows {for side in 0..<2 {
            let a=strip*oldRows*2+row*2+side,b=strip*newRows*2+(row+rowOffset)*2+side
            let x=old.vertices[a],y=new.vertices[b]
            try require(x.position==y.position && x.color==y.color,"original ribbon vertex/paint changed")
            if n==1 || (row>0 && row<oldRows-1){try require(x.normal==y.normal,"old interior normals changed")}
            map[a]=UInt32(b)
        }}}
        var before=0
        for s in stride(from:coverage.firstStation,to:-2400,by:2){if (s%14+14)%14<6{before+=1}}
        for i in oldRows*6..<old.vertices.count {
            let j=newRows*6+before*4+i-oldRows*6
            let a=old.vertices[i],b=new.vertices[j]
            try require(a.position==b.position && a.normal==b.normal && a.color==b.color,"original absolute dash changed")
            map[i]=UInt32(j)
        }
        var faces=Set<Face>(),end=0
        for (i,s) in wide.sections.enumerated(){
            try require(s.indices.lowerBound==end && s.indices.count%3==0 && s.firstStation==Double(coverage.firstStation+i*120),"contiguous section range")
            for j in stride(from:s.indices.lowerBound,to:s.indices.upperBound,by:3){
                let a=new.indices[j],b=new.indices[j+1],c=new.indices[j+2]
                try require(Int(max(a,max(b,c)))<new.vertices.count && s.bounds.contains(new.vertices[Int(a)].xyz) && s.bounds.contains(new.vertices[Int(b)].xyz) && s.bounds.contains(new.vertices[Int(c)].xyz),"unbounded section triangle")
                try require(faces.insert(.init(a:a,b:b,c:c)).inserted,"duplicate face")
            }
            end=s.indices.upperBound
        }
        try require(end==new.indices.count,"unaccounted ribbon indices")
        for j in stride(from:0,to:old.indices.count,by:3){
            let face=Face(a:map[Int(old.indices[j])],b:map[Int(old.indices[j+1])],c:map[Int(old.indices[j+2])])
            try require(faces.contains(face),"lost original stock face")
        }
        if n==1{try require(old.indices==new.indices,"stock index order changed")}
        print("ASHLEY_WIDE_CANYON_NATIVE_MESH radiusLaps=\(n) vertices=\(new.vertices.count) triangles=\(new.indices.count/3) oldFaces=\(old.indices.count/3) bytes=\(coverage.bufferBytes)")
    }
    static func compareBodies(_ full:CanyonFullSceneryData,_ scene:CanyonFullSceneView)throws->Int {
        let f=CanyonFrustum(camera:scene.camera);var checks=0
        for body in full.bodies {
            let cycle=scene.cycle(section:body.section)
            try require(cycle==full.nearestCycle(body:body,eye:scene.camera.eye),"nearest cycle drift")
            let actual=full.selection(body:body,frustum:f,frame:scene)?.range
            for k in -3...3{
                let p=full.lap*Double(k),offset=SIMD3(Float(p.x),Float(p.y),Float(p.z))
                var expected:Range<Int>?
                if f.visible(body.window.envelope,translation:offset){
                    var first:Int?,last:Int?
                    for i in body.window.bounds.indices where f.visible(body.window.bounds[i],translation:offset){first=first ?? i;last=i}
                    if let first,let last{expected=first*192..<min(body.indices.count,(last+1)*192)}
                }
                try require(expected==(k==cycle ? actual:nil),"missing original translated body window")
                checks+=1
            }
        }
        return checks
    }
    static func main()throws {
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1],isDirectory:true)
        let asset=try SliceAsset.load(from:root.appendingPathComponent("core/Fixtures/ZxcSlice.json"))
        let profile=try NativeRoadProfile(asset.route)
        let fullDir=root.appendingPathComponent("renderer/scenery/full")
        let full=try CanyonFullSceneryData.decode(manifest:Data(contentsOf:fullDir.appendingPathComponent("CanyonFullScenery.json")),binary:Data(contentsOf:fullDir.appendingPathComponent("CanyonFullScenery.bin")),asset:asset)
        let fixture=try JSONDecoder().decode(Inputs.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
        let rail=try JSONDecoder().decode(Rail.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        try require(rail.sourceRevision==CanyonFullSceneryData.sourceRevision && rail.vehicleID==31 && rail.handling=="sport" && rail.poses.count==960,"rail scope")
        let stock=try CanyonFullRibbonData.build(profile:profile)
        var coverage:[CanyonWideRoadCoverage]=[],meshes:[Int:CanyonFullRibbonData]=[:]
        for p in fixture.plans {
            var s=NativeSoloSettings();s.wideStrength=p.strength
            let c=try CanyonWideRoadCoverage.make(NativeWideLensPlan.make(settings:s,width:p.w,height:p.h,baseFOV:68)!)
            try require(c.radiusLaps==p.n,"host plan mismatch")
            if meshes[c.radiusLaps]==nil {
                let mesh=try CanyonFullRibbonData.build(profile:profile,wideCoverage:c)
                try compareMesh(stock,mesh,coverage:c);meshes[c.radiusLaps]=mesh
            }
            coverage.append(c)
        }
        try require(meshes.count==3,"three aperture allocations")
        let lap=profile.stations.last!.position-profile.stations.first!.position
        let base=Array(stock.sections[20..<40])
        var bounds:[(Int,CanyonBounds)]=[]
        for k in -5...5 {for s in base{
            bounds.append((k,s.bounds.translated(lap*Float(k),pad:0)))
        }}
        var views=0,comparisons=0,oldOmitted=0,actualBody=0,railViews=0,railBody=0,refusals=0
        func camera(_ p:SIMD3<Float>,yaw:Float,attitude:NativeRendererMath.RoadAttitude,_ c:CanyonWideRoadCoverage)->NativeRendererMath.Camera{
            NativeRendererMath.chase(position:p,vehicle:NativeRendererMath.vehicleAxes(yaw:yaw,road:attitude),aspect:Float(c.optics.width)/Float(c.optics.height))
        }
        for i in stride(from:0,to:profile.stations.count,by:12) {
            let r=profile.stations[i],att=profile.attitude(at:r.s)
            for lat in [Float(-6.4),0,6.4]{for yaw in [-Float.pi/2,0,Float.pi/2,Float.pi]{for c in coverage{
                let stockView=camera(r.point(offset:lat,lift:0),yaw:r.heading+yaw,attitude:att,c)
                let actual=try full.prepareWide(stockCamera:stockView,station:r.s,coverage:c)
                try require(actual.camera.eye==stockView.eye && actual.camera.axes.forward==stockView.axes.forward && actual.camera.halfTan.y>stockView.halfTan.y,"actual wide view repositions camera")
                let f=CanyonFullRibbonFrustum(camera:actual.camera)
                var out=false
                for (cycle,b) in bounds {
                    comparisons+=1
                    if f.visible(b){
                        try require(abs(cycle)<=c.radiusLaps,"actual widened frustum reaches omitted road")
                        if abs(cycle)>1{out=true}
                    }
                }
                if out{oldOmitted+=1}
                if i%120==0 && yaw==0 && lat==0 {actualBody+=try compareBodies(full,actual)}
                views+=1
            }}}
        }
        try require(views==14544 && comparisons==3199680 && oldOmitted>0,"actual wider road counterexample scope")
        // Real original rail trajectory, not synthetic renderer state.
        for p in rail.poses{for c in coverage where c.optics.coefficient>0.3 {
            let stockView=camera(SIMD3(Float(p.x),Float(p.y),Float(p.z)),yaw:Float(p.yaw),attitude:.init(heading:Float(p.roadHeading),grade:Float(p.grade),bank:0),c)
            let scene=try full.prepareWide(stockCamera:stockView,station:p.s,coverage:c)
            railBody+=try compareBodies(full,scene);railViews+=1
        }}
        // Existing stock preparation must still refuse arbitrary widened
        // matrices; the new path requires exact width/aspect and proven plan.
        let c=coverage.first(where:{$0.radiusLaps>1})!,r=profile.stations[0],att=profile.attitude(at:0)
        let sv=camera(r.position,yaw:r.heading,attitude:att,c)
        let w=try full.prepareWide(stockCamera:sv,station:0,coverage:c)
        do{_=try full.prepare(camera:w.camera,station:0,drawableHeight:c.optics.height);throw Fault(detail:"stock admitted wide matrix")}catch CanyonSceneryError.invalid(_){refusals+=1}
        do{_=try full.prepareWide(stockCamera:sv,station:2401,coverage:c);throw Fault(detail:"wide admitted wrong station")}catch CanyonSceneryError.invalid(_){refusals+=1}
        let other=coverage.first(where:{$0.optics.width != c.optics.width || $0.optics.height != c.optics.height})!
        do{_=try full.prepareWide(stockCamera:sv,station:0,coverage:other);throw Fault(detail:"wide admitted wrong aspect")}catch CanyonSceneryError.invalid(_){refusals+=1}
        try require(refusals==3 && railViews>0 && railBody>0,"native counterexamples")
        print("ASHLEY_WIDE_CANYON_NATIVE_PASS views=\(views) comparisons=\(comparisons) stockOmittedViews=\(oldOmitted) newOmitted=0 bodyPlacements=\(actualBody+railBody) railViews=\(railViews) refusals=\(refusals) actualMesh=true GPU=false")
    }
}
