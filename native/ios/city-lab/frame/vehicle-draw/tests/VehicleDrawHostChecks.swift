import Foundation
private struct DrawOracle:Decodable {
    struct Resource:Decodable {let sourceRevision,baseSHA256,sidecarSHA256:String;let vehicleID,opaqueVertices,opaqueIndices,opticVertices,opticIndices:Int
        var value:CityVehicleDrawResource {.init(sourceRevision:sourceRevision,baseSHA256:baseSHA256,sidecarSHA256:sidecarSHA256,vehicleID:vehicleID,opaqueVertices:opaqueVertices,opaqueIndices:opaqueIndices,opticVertices:opticVertices,opticIndices:opticIndices)} }
    struct View:Decodable {let eye,projection:[Float]}
    struct Sample:Decodable {let tick:Int,dt:Double,reset:Bool,braking:Double,matrices:[[Double]],views:[View]}
    struct Trace:Decodable {let name:String,start:CitySessionStart,commands:[PassAssistCommand],samples:[Sample]}
    let pin,tree,artPin,shaderSHA256:String,resource:Resource,optics:[[Int]],parts:[[Int]],views,bufferBytes:Int,traces:[Trace]
}
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Fail(why)}}
@main enum VehicleDrawHostChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==3,"source world/archive + draw oracle")
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1]))),f=try JSONDecoder().decode(DrawOracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try require(f.pin==CityTileGrid.sourceRevision&&f.tree==CityTileGrid.sourceTree&&f.artPin==CityVehiclePoseAsset.sourceRevision&&f.resource.value == .stock&&f.bufferBytes==CityVehicleDrawResource.stock.bufferBytes&&f.bufferBytes==1_415_328,"actual pinned immutable source mesh identity/layout")
        try require(f.optics==[[1,0,567,0,2736],[2,567,336,2736,1656]],"real source optical panes before covers, one contiguous index order")
        var views=0,steps=0,draws=0,maxMatrix=0.0,maxView:Float=0,rejected=0
        for trace in f.traces {
            let session=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64),lease=session.lease,binding=try CityVehiclePoseBinding(session:session,lease:lease)
            var old:CityVehiclePoseFrame?
            for s in trace.samples {
                while session.snapshot.ticks<s.tick {_=try session.step(trace.commands[session.snapshot.ticks],lease:lease);steps+=1}
                let frozen=session.snapshot,history=try session.wheelHistory(lease:lease)
                let frame=try binding.sample(frozen,lease:lease,displaySeconds:s.dt,resetView:s.reset)
                if let old{try require(try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:old,reference:.sectorOverhead,width:512,height:512){_ in true}==nil,"stale generation before draw plan");rejected+=1}
                for (i,ref) in CityVehicleDrawReference.allCases.enumerated(){
                    let r=try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:frame,reference:ref,width:512,height:512){p in
                        try require(p.resource == .stock&&p.snapshot==frozen&&p.uniformBytes==1056&&p.opaque.count==5&&p.optical.indices==0..<4392&&p.optical.model==p.opaque[0].model,"actual exact draw plan")
                        try require(p.opaque.map{[$0.indices.lowerBound,$0.indices.count]}==f.parts&&p.opaque.map(\.offsetBytes)==[0,183792,194640,205488,216336],"four actual independent wheel index ranges without overlap/buffer duplication")
                        let actual=(p.opaque+[p.optical]).map(\.model),wanted=[s.matrices[1],s.matrices[2],s.matrices[3],s.matrices[4],s.matrices[5],s.matrices[1]]
                        for (m,w) in zip(actual,wanted){for (g,e) in zip(m.columns,w){let d=abs(g-e);maxMatrix=max(maxMatrix,d);try require(d<2e-8,"original actual indexed part transform \(d)")};draws+=1}
                        let view=p.view,source=s.views[i],matrix=view.projection.flatMap{[$0.x,$0.y,$0.z,$0.w]}
                        for (g,w) in zip(matrix,source.projection){let delta=abs(g-w);maxView=max(maxView,delta);try require(delta<=max(2e-6,abs(w)*2e-7),"fixed source/Three Metal clip reference \(g) vs \(w)")}
                        try require([view.eye.x,view.eye.y,view.eye.z]==source.eye&&p.eyeBrake.w==Float(s.braking),"same admitted fixed reference eye and actual brake")
                        return true
                    }
                    try require(r==true&&session.snapshot==frozen&&history==(try session.wheelHistory(lease:lease)),"draw never changes physics or patch owner")
                    views+=1
                }
                old=frame
            }
        }
        try require(views==f.views&&draws==views*6,"all source fixed camera/draw matrix witnesses")
        let owner=try CityVehicleSession(archive:archive),foreign=try CityVehicleSession(archive:archive),binding=try CityVehiclePoseBinding(session:owner,lease:owner.lease),other=try CityVehiclePoseBinding(session:foreign,lease:foreign.lease)
        let frame=try binding.sample(owner.snapshot,lease:owner.lease,displaySeconds:0),different=try other.sample(foreign.snapshot,lease:foreign.lease,displaySeconds:0)
        for (w,h) in [(0,512),(127,127),(1025,1025),(512,256),(-1,-1)]{
            do{_=try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:frame,reference:.detailWitness,width:w,height:h){_ in throw Fail("invalid view invoked callback")};throw Fail("invalid view accepted")}
            catch CityVehicleDrawError.invalidView{rejected+=1}
        }
        try require(try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:different,reference:.detailWitness,width:512,height:512){_ in true}==nil,"foreign binding cannot draw");rejected+=1
        try binding.invalidateFrame()
        try require(try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:frame,reference:.detailWitness,width:512,height:512){_ in true}==nil,"same-tick epoch invalidation before plan");rejected+=1
        let fresh=try binding.sample(owner.snapshot,lease:owner.lease,displaySeconds:0)
        _=try owner.retire(lease:owner.lease)
        try require(try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:fresh,reference:.detailWitness,width:512,height:512){_ in true}==nil,"retired actual physics before plan");rejected+=1
        print("CITY_VEHICLE_DRAW_HOST_PASS steps=\(steps) sourceViews=\(views) actualPartMatrices=\(draws) maxMatrixAbs=\(maxMatrix) maxViewAbs=\(maxView) exactGeometryBytes=\(f.bufferBytes) uniformBytes=1056 rejected=\(rejected); no Apple GPU/decoder runtime claim")
    }
}
