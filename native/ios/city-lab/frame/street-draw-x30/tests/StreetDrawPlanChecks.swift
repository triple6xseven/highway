import Foundation
private struct RawBatch:Decodable{let kind:String;let keys:[Int];let words:[UInt32]}
private struct RawBody:Decodable{let x,z,altitude:Double}
private struct RawFrame:Decodable{let eye,clip,view,projection:[Double];let body:RawBody;let time,reach:Double;let eco:Bool;let batches:[RawBatch];let outside:Int}
private struct ContactRow:Decodable{let input:CityStreetVehicleBody;let normal:ContactSample}
private struct ContactSample:Decodable{let time:Double}
private struct ContactTrace:Decodable{let id:Int;let rows:[ContactRow]}
private struct ContactOracle:Decodable{let traces:[ContactTrace]}
private struct RawOracle:Decodable{let pin,tree:String;let frames:[RawFrame]}
private func columns(_ a:[Double])->[SIMD4<Double>]{(0..<4).map{i in SIMD4(a[i*4],a[i*4+1],a[i*4+2],a[i*4+3])}}
@main struct StreetDrawPlanChecks {
    @MainActor static func main()throws {
        let args=CommandLine.arguments;precondition(args.count==4);let root=URL(fileURLWithPath:args[1]),archive=try CityTileArchive.load(from:root.appendingPathComponent("CityPracticeAssets/world/HeliosOrbitalTiles.json")),cat=try CityStreetVisualCatalogue(archive:archive),packRoot=root.appendingPathComponent("StreetMeshes")
        let mesh=try CityStreetMeshPack.load(manifestURL:packRoot.appendingPathComponent("street-mesh-catalog.v1.json"),geometryURL:packRoot.appendingPathComponent("StreetMeshes.native.bin"),materialURL:packRoot.appendingPathComponent("StreetMaterial.source.bin"),catalogue:cat)
        let source=try JSONDecoder().decode(RawOracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])));precondition(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree)
        var counts=[0,0,0],outside=0,neg=0,actualDamage=0,actualDark=0;let contacts=try JSONDecoder().decode(ContactOracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        func reject(_ action:()throws->Void){do{try action();fatalError("negative admitted")}catch{neg+=1}}
        for (i,f) in source.frames.enumerated(){
            let eye=CityStreetVisualEye(x:f.eye[0],y:f.eye[1],z:f.eye[2]),input=CityStreetVisualInput(eye:eye,reach:f.reach,eco:f.eco,reduced:true),body=CityStreetVisualBody(x:f.body.x,z:f.body.z,altitude:f.body.altitude)
            let states=try CityStreetVisualProjection.project(catalogue:cat,keys:cat.sites.map(\.key),history:.init(),time:0,trafficClock:f.time,input:input,body:body)
            var m=Array(repeating:Array(repeating:Float(0),count:4),count:16);m[0]=[Float(eye.x),Float(eye.y),Float(eye.z),0];m[12][0]=Float(f.time);m[13]=[Float(f.reach),660.04,0,0]
            let material=try CityStockTerrainUniforms(m),c=columns(f.clip),v=columns(f.view),p=columns(f.projection)
            let uniforms=try CityStreetDrawUniforms(glClipColumns:c,glViewColumns:v,glProjectionColumns:p,material:material,width:896,height:414,eye:eye,eco:f.eco,sourceReach:f.reach)
            let plan=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:states,uniforms:uniforms)
            precondition(plan.batches.map{$0.model.kind}==f.batches.map(\.kind),"batch \(i)")
            for (a,b) in zip(plan.batches,f.batches){
                precondition(a.keys.map(\.id)==b.keys,"source traversal \(i) \(a.model.kind): \(a.keys.map(\.id)) expected \(b.keys)")
                let words=a.words.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                precondition(words==b.words,"original matrix/palette/event \(i) \(a.model.kind)")
                counts[0]+=1;counts[1]+=b.keys.count;counts[2]+=words.count
            }
            outside+=f.outside;precondition(plan.glowKeys.count==40&&plan.glows.count==80)
            // Reuse actual X27 source collision commands. A real authoritative
            // kernel's damaged sites hide in reduced mode, not by stripping
            // the damage ledger. The *same* intact camera and live damage map
            // in non-reduced mode must be refused before any Metal call.
            if let trace=contacts.traces.first(where:{$0.id==cat.sites[i].key.id}),let first=trace.rows.first {
                let owner=try CityStreetResponseOwner(archive:archive,referenceTrig:.node24LinuxX64),lease=owner.begin();_=try owner.admit(CityTileGrid.scopeIDs,lease:lease)
                let receipt=try owner.tick(first.input,time:first.normal.time,lease:lease);precondition(receipt.history.active.contains{$0.id==trace.id})
                let statesReduced=try CityStreetVisualProjection.project(catalogue:cat,keys:cat.sites.map(\.key),history:receipt.history,time:first.normal.time,trafficClock:f.time,input:input,body:body)
                let reducedPlan=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:statesReduced,uniforms:uniforms)
                let affected=statesReduced.first{$0.key.id==trace.id}!;precondition(affected.phase == .brokenHidden && affected.row==nil && !reducedPlan.batches.contains(where:{$0.keys.contains(affected.key)}))
                if affected.glow != nil {let j=reducedPlan.glowKeys.firstIndex(of:affected.key)!;precondition(reducedPlan.glows[j*2].y == -4000);actualDark+=1}
                let normal=CityStreetVisualInput(eye:eye,reach:f.reach,eco:f.eco,reduced:false)
                let fragments=try CityStreetVisualProjection.project(catalogue:cat,keys:cat.sites.map(\.key),history:receipt.history,time:first.normal.time,trafficClock:f.time,input:normal,body:body)
                precondition(fragments.contains{$0.phase == .fragments});reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:fragments,uniforms:uniforms)};actualDamage+=1;_ = owner.retire(lease)
            }

            if i==0 {
                reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:Array(states.dropLast()),uniforms:uniforms)}
                reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:Array(states.dropLast())+[states[0]],uniforms:uniforms)}
                var bad=c;bad[0].x+=0.1;reject{_=try CityStreetDrawUniforms(glClipColumns:bad,glViewColumns:v,glProjectionColumns:p,material:material,width:896,height:414)}
                reject{_=try CityStreetDrawUniforms(glClipColumns:c,glViewColumns:v,glProjectionColumns:p,material:material,width:0,height:414)}
                reject{_=try CityStreetDrawUniforms(glClipColumns:c,glViewColumns:v,glProjectionColumns:p,material:material,width:896,height:414,eye:.init(x:eye.x+1,y:eye.y,z:eye.z))}
                // Actual source row mutant: impossible physical matrix content
                // attached to the same authentic key (not new site authority).
                let n=states.firstIndex(where:{$0.row != nil})!,s=states[n],q=s.row!
                func mutated(_ row:CityStreetVisualRow)->[CityStreetVisualState]{var a=states;a[n] = .init(key:s.key,phase:s.phase,hitSequence:s.hitSequence,collisionSuppressed:s.collisionSuppressed,glow:s.glow,row:row,sphereRadius:s.sphereRadius);return a}
                reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:mutated(.init(batch:"unowned",matrix:q.matrix,palette:q.palette,event:q.event)),uniforms:uniforms)}
                var badPalette=q.palette;badPalette.x+=0.01;reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:mutated(.init(batch:q.batch,matrix:q.matrix,palette:badPalette,event:q.event)),uniforms:uniforms)}
                var badEvent=q.event;badEvent.w = .nan;reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:mutated(.init(batch:q.batch,matrix:q.matrix,palette:q.palette,event:badEvent)),uniforms:uniforms)}
                var badState=states;badState[n] = .init(key:s.key,phase:.fragments,hitSequence:1,collisionSuppressed:true,glow:s.glow,row:s.row,sphereRadius:16)
                reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:badState,uniforms:uniforms)}
                var badC=q.matrix.c1;badC.w+=1;let badMatrix=CityStreetVisualMatrix(c0:q.matrix.c0,c1:badC,c2:q.matrix.c2,c3:q.matrix.c3)
                reject{_=try CityStreetDrawPlan(mesh:mesh,catalogue:cat,states:mutated(.init(batch:q.batch,matrix:badMatrix,palette:q.palette,event:q.event)),uniforms:uniforms)}
            }
        }
        precondition(source.frames.count==140&&outside>2000&&neg==10+actualDamage&&actualDamage>=14&&actualDark>=2)
        print("X30 street actual source plan: \(source.frames.count) views, \(counts[0]) batches, \(counts[1]) original selected rows, \(counts[2]) exact Float32 words, \(outside) out-of-scope original rows omitted, \(neg) negatives, \(actualDamage) actual source contact histories refused non-reduced and accepted reduced, \(actualDark) actual extinguished points; no GPU or complete world claimed")
    }
}
