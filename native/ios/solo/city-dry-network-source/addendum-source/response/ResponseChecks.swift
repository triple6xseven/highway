import Foundation
@main @MainActor enum OrchidResponseChecks{
    enum Failure:Error{case check(String)}
    struct Witness:Decodable {
        struct Row:Decodable{
            struct Pressure:Decodable{
                let serial:Int,nx,nz,depth,forward,right,low,high:Double,hasSolid,hasVertical:Bool
            }
            let serial,owner:Int,group:String,input,expected:CityWallState,hit:Pressure?
        }
        let sourceRevision,sourceTree,ledgerSHA:String,walls:[Row]
    }
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),url=URL(fileURLWithPath:args[2]),data=try Data(contentsOf:url)
        try require(CityArchiveDigest.hex(data)=="93c4c318c985f15703de62fdf00459dd0136eefa6324f0524d369c26f0aed6bc","source exact fixture")
        let witness=try JSONDecoder().decode(Witness.self,from:data)
        try require(witness.sourceRevision==CityTileGrid.sourceRevision&&witness.sourceTree==CityTileGrid.sourceTree&&witness.ledgerSHA=="c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788","source identity")
        let p=root.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=root.appendingPathComponent("CityFullHeightStoreV1"),c=root.appendingPathComponent("CityFullCollisionStoreV1"),receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let archive=try CityTileArchive(data:Data(contentsOf:p.appendingPathComponent("terrain-observed-134.json")),scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        let store=try CityFullCollisionStore(fileURL:c.appendingPathComponent("collision.bin"),manifestURL:c.appendingPathComponent("collision.json")),impulse=try CityGroundedWallResponseKernel(archive:archive,referenceTrig:.node24LinuxX64)
        var kernels=[Int:CityOrchidSourceKernel]()
        for owner in [109,110,111,112]{for value in try CityOrchidSourceKernel.authenticated(owner:owner,store:store){kernels[value.record.serial]=value}}
        var comparisons=0,maxResidual=0.0,hits=0,clear=0,projections=0,counted=0,scraped=0
        func numbers(_ x:[Double],_ y:[Double],_ label:String)throws{
            try require(x.count==y.count,"shape size")
            for (a,b) in zip(x,y){let r=abs(a-b);maxResidual=max(maxResidual,r);try require(r<=max(2e-12,abs(b)*2e-13),label+" residual "+String(r));comparisons+=1}
        }
        for r in witness.walls{
            guard let k=kernels[r.serial],k.owner==r.owner else{throw Failure.check("exact authenticated shape")}
            let result=try impulse.orchidComponentProbe(r.input,orchid:k)
            let a=result.0,b=r.expected
            switch(result.1,result.2,r.hit){
            case(nil,nil,nil):clear+=1
            case(let strike?,let source?,let expected?):
                hits+=1;try require(!expected.hasSolid && !expected.hasVertical && source.serial==expected.serial&&strike.heightArm==0&&strike.rotMass==0&&a.body.bankRate==0&&a.body.endRate==0,"actual non-rollable source branch")
                try numbers([source.nx,source.nz,source.depth,source.forward,source.right,source.low,source.high],[expected.nx,expected.nz,expected.depth,expected.forward,expected.right,expected.low,expected.high],"exact source shaped pressure")
                projections+=Int(strike.projectionOnly ? 1:0);counted+=Int(strike.countedHit ? 1:0);scraped+=Int(strike.scraped ? 1:0)
            default:throw Failure.check("source hit presence mismatch serial "+String(r.serial)+" "+r.group)
            }
            let x=a.body,y=b.body,h=a.history,j=b.history
            try require(x.airborne==y.airborne&&x.reverse==y.reverse&&h.hits==j.hits&&h.gameHits==j.gameHits&&h.hitSide==j.hitSide&&(h.hitArm==nil)==(j.hitArm==nil),"discrete source response")
            try numbers([x.x,x.z,x.altitude,x.mx,x.mz,x.azimuth,x.s,x.yawRate,x.rollRate,x.pitchRate,x.airV,x.tumbleRoll,x.tumblePitch,x.bankRate,x.endRate,h.invulnerable,h.impact,h.impactSpeed,h.scrape,h.bump,h.hitArm ?? 0],[y.x,y.z,y.altitude,y.mx,y.mz,y.azimuth,y.s,y.yawRate,y.rollRate,y.pitchRate,y.airV,y.tumbleRoll,y.tumblePitch,y.bankRate,y.endRate,j.invulnerable,j.impact,j.impactSpeed,j.scrape,j.bump,j.hitArm ?? 0],"actual original grounded shaped contact body/state")
        }
        try require(witness.walls.count==5096&&hits==1288&&clear==3808&&projections==440&&counted==424&&scraped==80&&maxResidual==0,"exact source outcome counts")
        guard let k=kernels[1164],let r=witness.walls.first(where:{$0.serial==1164&&$0.hit != nil})else{throw Failure.check("real hit")}
        var invalid=r.input;invalid.body.airborne=true;invalid.body.airV=1
        do{_=try impulse.orchidComponentProbe(invalid,orchid:k);throw Failure.check("airborne accepted")}catch CityWallError.unsupportedScope{}
        invalid=r.input;invalid.body.tumbleRoll=0.1
        do{_=try impulse.orchidComponentProbe(invalid,orchid:k);throw Failure.check("existing rigid tumble accepted")}catch CityWallError.unsupportedScope{}
        invalid=r.input;invalid.body.x=0;invalid.body.z=127
        do{_=try impulse.orchidComponentProbe(invalid,orchid:k);throw Failure.check("foreign owner accepted")}catch CityWallError.unsupportedProjection{}
        print("ORCHID_ACTUAL_SHAPED_GROUNDED_RESPONSE_PASS cases="+String(witness.walls.count)+" hits="+String(hits)+" clear="+String(clear)+" projections="+String(projections)+" counted="+String(counted)+" scraped="+String(scraped)+" numericWords="+String(comparisons)+" maxResidual="+String(maxResidual)+" noVerticalImpulse=true airTumbleForeignRejected=true noNewPhysicalScope=true")
    }
}
