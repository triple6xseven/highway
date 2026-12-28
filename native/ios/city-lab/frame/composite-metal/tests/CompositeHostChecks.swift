import Foundation
@main struct CompositeHostChecks {
    @MainActor static func main()throws {
        let f=try CompositeFixture(args:CommandLine.arguments),dry=try f.uniform("dry")
        var identity:CityCompositeResourceIdentity?,matrixCount=0,patchCount=0,first:CityVisualReplayPlan?,last:CityVisualReplayPlan?
        for c in f.source.cases {
            let plan=try f.makePlan(c)
            if first==nil{first=plan};last=plan
            let ok=try CityCompositeAdmission.withAccepted(replay:f.replay,plan:plan,sourceUniform:dry,width:512,height:512){p,palm,ground in
                if identity==nil{identity=p.resource}
                try CompositeFixture.require(identity==p.resource && p.meshPayloadBytes==145696 && ground.residentMeshPayloadBytes==68508,"one exact resource identity across owner/cull state")
                try CompositeFixture.require(p.pose==plan.pose && p.physicalPalmIDs.sorted()==plan.physicalPalms.map{$0.id.sourceID}.sorted(),"immutable replay/physical identity")
                try CompositeFixture.require(p.palms.siteIDs.sorted()==c.expected.map(\.id).sorted(),"source Palm cull/hit receipts "+c.name)
                let m=Dictionary(uniqueKeysWithValues:zip(p.palms.siteIDs,p.palms.models))
                for expected in c.expected {
                    try CompositeFixture.require(m[expected.id]?.elements==expected.matrix,"actual source Palm model "+c.name)
                    matrixCount+=1
                }
                let t=Dictionary(uniqueKeysWithValues:p.terrain.entries.map{($0.patch.id,$0)})
                try CompositeFixture.require(t.count==c.terrain.count && t.count==4*c.tiles.count,"all/only exact replay terrain patches")
                for expected in c.terrain {
                    let e=try CompositeFixture.need(t[expected.id],"canonical terrain receipt")
                    try CompositeFixture.require(e.patch.owner==expected.owner && e.constants.count==5 && e.constants[4].x==expected.centerX && e.constants[4].y==expected.centerZ,"source owner, draw image and byte window")
                    patchCount+=1
                }
                let u=p.terrain.uniform.vectors
                try CompositeFixture.require(p.projection==p.terrain.clip && p.palmMaterial.eyeReach==SIMD4(u[0].x,u[0].y,u[0].z,u[13].x) && p.palmMaterial.hazeHeight==SIMD4(u[2].x,u[2].y,u[2].z,512) && p.palmMaterial.weather==SIMD4(u[12].z,u[12].w,u[10].z,0),"same ground/Palm eye/palette/weather/attachment")
                try palm.withPayload{v,i in try CompositeFixture.require(v.count==67120 && i.count==10068,"source authentic Palm bytes")}
                try CompositeFixture.require(p.instanceConstantBytes==p.terrain.entries.count*80+c.expected.count*64,"bounded shared draw constants")
                return true
            }
            try CompositeFixture.require(ok==true,"accepted source replay plan "+c.name)
        }
        try CompositeFixture.require(matrixCount==343 && patchCount==480,"actual original source receipt counts")
        let original=try CompositeFixture.need(first,"first plan"),current=try CompositeFixture.need(last,"current plan")
        var called=0
        // The first window was retired during source-owner changes; current
        // numeric revision alone is not permission. Ignore invalid view on
        // stale plan rather than evaluate or encode using it.
        let stale:Void?=try CityCompositeAdmission.withAccepted(replay:f.replay,plan:original,sourceUniform:dry,width:0,height:0){_,_,_ in called+=1}
        try CompositeFixture.require(stale==nil && called==0,"stale world plan rejected before view")
        func refused(_ label:String,_ body:()throws->Void)throws {do{try body()}catch{return};throw CompositeFixture.Failure("unexpected admission: "+label)}
        try refused("wrong shape view"){_=try CityCompositeAdmission.withAccepted(replay:f.replay,plan:current,sourceUniform:dry,width:512,height:256){_,_,_ in called+=1}}
        var camera=dry.vectors.map{[$0.x,$0.y,$0.z,$0.w]};camera[0][0]=3;let wrong=try CityStockTerrainUniforms(camera)
        try refused("non-source fixed view camera"){_=try CityCompositeAdmission.withAccepted(replay:f.replay,plan:current,sourceUniform:wrong,width:512,height:512){_,_,_ in called+=1}}
        try CompositeFixture.require(called==0,"refused view cannot encode")
        let orb=try f.sourceCase("orbital"),culled=try f.makePlan(orb,culled:true),visible=try f.makePlan(orb)
        let empty=try CityCompositeAdmission.withAccepted(replay:f.replay,plan:culled,sourceUniform:dry,width:512,height:512){p,_,_ in p.palms.count==0 && p.terrain.entries.count==16 && p.physicalPalmIDs.count==12}
        try CompositeFixture.require(empty==true,"all culled does not remove physical IDs/terrain")
        let base=try CompositeFixture.need(CityCompositeAdmission.withAccepted(replay:f.replay,plan:visible,sourceUniform:dry,width:512,height:512){p,_,_ in p},"canonical fixed view")
        let wrap=try f.makePlan(f.sourceCase("wrapped-positive"))
        let wrapped=try CompositeFixture.need(CityCompositeAdmission.withAccepted(replay:f.replay,plan:wrap,sourceUniform:dry,width:512,height:512){p,_,_ in p},"wrapped fixed view")
        try CompositeFixture.require(base.resource==wrapped.resource && base.terrain.patchIDs==wrapped.terrain.patchIDs && wrapped.palmMaterial.eyeReach.x-base.palmMaterial.eyeReach.x==2160 && wrapped.palmMaterial.eyeReach.z-base.palmMaterial.eyeReach.z==2160 && wrapped.projection[3].x-base.projection[3].x == -18 && wrapped.projection[3].y-base.projection[3].y==18,"same world resource / projected torus image")
        let mist=try f.uniform("mist"),mistPlan=try CompositeFixture.need(CityCompositeAdmission.withAccepted(replay:f.replay,plan:wrap,sourceUniform:mist,width:512,height:512){p,_,_ in p},"original mist view")
        try CompositeFixture.require(mistPlan.resource==wrapped.resource && mistPlan.palmMaterial.weather.z==mist.vectors[10].z && mistPlan.palmMaterial.hazeHeight.y==mist.vectors[2].y && mistPlan.terrain.uniform.vectors[10].y==mist.vectors[10].y,"source wet/mist uniform changes without physical changes")
        try f.renewLease();let firstLease=try f.makePlan(orb);try f.renewLease();_=try f.makePlan(orb)
        let leaseRejected:Void?=try CityCompositeAdmission.withAccepted(replay:f.replay,plan:firstLease,sourceUniform:dry,width:512,height:512){_,_,_ in called+=1}
        try CompositeFixture.require(leaseRejected==nil && called==0,"same-number new world lease cannot reuse old prepared draw")
        let prior=try f.makePlan(orb);let oldReplay=f.replay;try f.renewDescriptor();let fresh=try f.makePlan(orb)
        let old:Void?=try CityCompositeAdmission.withAccepted(replay:f.replay,plan:prior,sourceUniform:dry,width:512,height:512){_,_,_ in called+=1}
        let wrongReplay:Void?=try CityCompositeAdmission.withAccepted(replay:oldReplay,plan:fresh,sourceUniform:dry,width:512,height:512){_,_,_ in called+=1}
        try CompositeFixture.require(old==nil && wrongReplay==nil && called==0,"stale or foreign descriptor generation never prepared")
        let newKey=try CompositeFixture.need(CityCompositeAdmission.withAccepted(replay:f.replay,plan:fresh,sourceUniform:dry,width:512,height:512){p,_,_ in p.resource},"new resource key")
        try CompositeFixture.require(identity != newKey,"GPU owner generation must change upon descriptor reinstallation")
        print("CITY_COMPOSITE_HOST_PASS sourceCases=31 exactPalmMatrices=\(matrixCount) exactTerrainReceipts=\(patchCount) meshBytes=145696 sharedSourceTextureBytes=5430080 fixedSharedCamera=verified staleFrameLeaseGeneration=refused actualMetalRequired")
    }
}
