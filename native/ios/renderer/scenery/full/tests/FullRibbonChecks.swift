// macOS host (no GPU submission): actual native old/new mesh A/B. The JS
// resource oracle separately validates the archived original world source.
import Foundation
import simd

@main
struct FullRibbonChecks {
    static func require(_ value: @autoclosure ()->Bool,_ message: String) { precondition(value(),message) }
    struct Face: Hashable { let a,b,c: UInt32 }
    static func main() throws {
        let asset=try SliceAsset.load(from:URL(fileURLWithPath:CommandLine.arguments[1]))
        let profile=try NativeRoadProfile(asset.route), old=profile.buildMesh(includePreviewRoadside:false), candidate=try CanyonFullRibbonData.build(profile:profile),full=candidate.mesh
        require(old.vertices.count==9358 && old.indices.count==8312*3,"qualified previous geometry receipt")
        require(full.vertices.count==27774 && full.indices.count==74052 && candidate.sections.count==60,"complete exact planned ribbon")
        let oldRows=1213,newRows=3601,firstRow=1188
        var vertexMap: [UInt32] = Array(repeating:0,count:old.vertices.count)
        for strip in 0..<3 {
            for i in 0..<oldRows { for side in 0..<2 {
                let oldID=strip*oldRows*2+i*2+side,newID=strip*newRows*2+(firstRow+i)*2+side
                let a=old.vertices[oldID],b=full.vertices[newID]
                require(a.position==b.position && a.color==b.color,"old source road corner/paint changed")
                // Extended outer endpoints legitimately gain a neighbour;
                // every old interior shared strip normal is byte-exact.
                if i>0 && i<oldRows-1 { require(a.normal==b.normal,"old interior normal changed") }
                vertexMap[oldID]=UInt32(newID)
            } }
        }
        // Absolute dash quads before old -24m starting row; not a repeated
        // local-lap pattern. All old dashes share exact original normal order.
        var before=0
        for s in stride(from:-2400,to:-24,by:2) {
            let a=Double(s),b=Double(s+2)
            for dash in Int(floor(a/14))...Int(floor(b/14)) where min(b,Double(dash)*14+6)-max(a,Double(dash)*14)>=0.001 { before+=1 }
        }
        for i in oldRows*6..<old.vertices.count {
            let j=newRows*6+before*4+i-oldRows*6, a=old.vertices[i],b=full.vertices[j]
            require(a.position==b.position && a.normal==b.normal && a.color==b.color,"old absolute dash geometry changed")
            vertexMap[i]=UInt32(j)
        }
        var faces=Set<Face>(),end=0
        for (i,s) in candidate.sections.enumerated() {
            require(s.indices.lowerBound==end && s.indices.count%3==0 && s.firstStation == -2400+Double(i)*120,"full contiguous section coverage")
            for j in stride(from:s.indices.lowerBound,to:s.indices.upperBound,by:3) {
                let a=full.indices[j],b=full.indices[j+1],c=full.indices[j+2]
                require(Int(max(a,max(b,c)))<full.vertices.count,"bounded index")
                require(s.bounds.contains(full.vertices[Int(a)].xyz) && s.bounds.contains(full.vertices[Int(b)].xyz) && s.bounds.contains(full.vertices[Int(c)].xyz),"actual section hull")
                require(faces.insert(.init(a:a,b:b,c:c)).inserted,"duplicate triangle")
            }
            end=s.indices.upperBound
        }
        require(end==full.indices.count,"all planned faces submitted exactly once when visible")
        for i in stride(from:0,to:old.indices.count,by:3) {
            let f=Face(a:vertexMap[Int(old.indices[i])],b:vertexMap[Int(old.indices[i+1])],c:vertexMap[Int(old.indices[i+2])])
            require(faces.contains(f),"lost/reversed original triangle")
        }
        // A genuine rear view at grid must include more than old 24m tail.
        let road=NativeRendererMath.RoadAttitude(heading:0,grade:-0.027,bank:0)
        let camera=NativeRendererMath.chase(position:.zero,vehicle:NativeRendererMath.vehicleAxes(yaw:Float.pi,road:road),aspect:Float(896)/414)
        let clip=CanyonFullRibbonFrustum(camera:camera)
        require(candidate.sections.contains(where:{$0.firstStation < -120 && clip.visible($0.bounds)}),"missing previous lap ribbon now visible")
        let last=profile.stations.last!
        let endCamera=NativeRendererMath.chase(position:last.position,vehicle:NativeRendererMath.vehicleAxes(yaw:last.heading,road:road),aspect:Float(896)/414)
        require(candidate.sections.contains(where:{$0.firstStation>=2400 && entryVisible($0,endCamera)}),"missing next-lap ribbon now visible")
        print("NATIVE_FULL_RIBBON_HOST_CHECKS_PASS oldTriangles=8312 fullTriangles=24684 oldInteriorNormalsExact previousAndNextLapVisible")
    }
    static func entryVisible(_ s: CanyonFullRibbonData.Section,_ camera: NativeRendererMath.Camera) -> Bool { CanyonFullRibbonFrustum(camera:camera).visible(s.bounds) }
}
