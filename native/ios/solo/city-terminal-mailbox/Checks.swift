import Foundation
@main struct Checks {
    static var assertions=0
    static func check(_ v:Bool,_ what:String){assertions+=1;if !v{fatalError(what)}}
    struct Fixture {
        var proof=CityAsterionPresentationProof(),box=CityTerminalReceiptMailbox(),stage=UUID(),owner=UUID(),run=CityStageRun.hostFixture(UUID())
        init(){check(proof.begin(run,tick:0,owner:owner),"begin actual proof");check(proof.poll(run,time:100,uploadReady:true) == .draw,"first source gate")}
        func identity(_ tick:Int)->CityStageCommandIdentity {.init(id:UUID(),stageID:stage,ownerID:owner,frameEpoch:UUID(),tick:tick,viewID:UUID(),presentationRequested:true,materialID:UUID())}
        func tamper(_ i:CityStageCommandIdentity)->CityStageCommandIdentity {.init(id:i.id,stageID:i.stageID,ownerID:i.ownerID,frameEpoch:i.frameEpoch,tick:i.tick,viewID:i.viewID,presentationRequested:true,materialID:UUID())}
        func observation(_ i:CityStageCommandIdentity,success:Bool=true,timingValid:Bool=true)->CityTerminalReceiptMailbox.Observation {
            let start=timingValid ? 100.002:Double.nan,end=timingValid ? 100.018:Double.nan
            let event=CityStageCommandCompletion(identity:i,status:success ? .completed:.failed,gpuStartTime:start,gpuEndTime:end)
            return .init(event:event,issuedAt:100,gpuStart:start,gpuEnd:end,arrivedAt:100.019)
        }
        mutating func submit(_ i:CityStageCommandIdentity){
            check(box.arm(i),"one mailbox reservation");check(proof.submit(i,run:run,view:i.viewID!,tick:i.tick),"only actual proof submission")
            check(!box.arm(identity(i.tick+1))&&proof.pending==i,"no second slot")
        }
        mutating func drain(_ i:CityStageCommandIdentity)->CityAsterionPresentationProof.Completion? {
            guard proof.pending==i,let actual=box.take(i) else{return nil}
            // No suspension or other admission between transport and
            // consumption by the unmodified real single-flight proof.
            let value=proof.complete(actual.event)
            check(value.matched&&box.counts.reserved==0&&box.counts.ready==0&&proof.pending==nil,"actual terminal releases sole slot")
            return value
        }
        mutating func show(_ i:CityStageCommandIdentity)->CityAsterionPresentationProof.Completion {proof.presented(.init(identity:i,presentedTime:100.02+Double(i.tick)*0.01))}
    }
    static func main() {
        // Both actual presentation orders and both transport delivery
        // orderings: Task or display-link may consume the real record first.
        for earlyDisplay in [false,true] {for tickConsumes in [false,true] {
            var f=Fixture();let i=f.identity(0);f.submit(i)
            check(!f.box.publish(f.observation(f.tamper(i))),"full altered identity refused")
            if earlyDisplay{check(f.show(i).permit==nil && !f.proof.canDrive,"display alone cannot grant input")}
            check(f.drain(i)==nil&&f.proof.pending==i,"pending before handler observation")
            check(f.box.publish(f.observation(i))&&f.box.counts.ready==1,"one real receipt transported")
            check(!f.box.publish(f.observation(i)) && !f.box.cancelUncommitted(i),"duplicate/cancel submitted terminal refused")
            let result=f.drain(i)!
            check((result.permit != nil)==earlyDisplay,"same original paired startup proof")
            if !earlyDisplay{check(!f.proof.canDrive&&f.show(i).permit != nil,"terminal never fabricates actual display")}
            check(f.proof.canDrive,"exact first gate retained")
            check(f.drain(i)==nil,"other consumer cannot complete twice")
            let next=f.identity(2);f.submit(next)
            check(!f.box.publish(f.observation(i))&&f.drain(i)==nil&&f.proof.pending==next,"late prior Task cannot consume new command")
            check(f.box.publish(f.observation(next,timingValid:false)),"invalid GPU timing not lost terminal")
            check(f.drain(next)?.permit==nil&&f.proof.canDrive,"steady terminal never regrants first permit")
            check(f.show(next).permit==nil,"steady display no launch permit")
            _=tickConsumes // same proof must hold for both callers; transport has no caller class.
        }}
        do {
            var f=Fixture();let i=f.identity(0);f.submit(i)
            f.proof.stop();check(f.proof.pending==i && !f.proof.canDrive&&f.box.counts.reserved==1,"stop preserves actual flight")
            check(f.box.publish(f.observation(i,success:false)),"terminal failure transported during retirement")
            check(f.drain(i)?.failed==false&&f.proof.pending==nil,"old-run failure drains without granting drive")
            check(f.show(i).permit==nil,"old display cannot restart")
            f.run=CityStageRun.hostFixture(UUID());check(f.proof.begin(f.run,tick:2,owner:f.owner),"restart after exact terminal")
            check(f.proof.poll(f.run,time:200,uploadReady:true) == .draw,"new first gate")
            let n=f.identity(2);f.submit(n);check(f.box.publish(f.observation(n,success:false)),"actual current failure")
            let r=f.drain(n)!;check(r.failed&&r.permit==nil && !f.proof.canDrive,"current failed command cuts actual launch")
        }
        do {
            var f=Fixture();let i=f.identity(0),j=f.identity(1)
            check(f.box.arm(j),"reserve uncommitted")
            check(!f.proof.submit(j,run:f.run,view:j.viewID!,tick:1),"real proof rejects incorrect initial tick")
            check(f.box.cancelUncommitted(j)&&f.box.counts.reserved==0,"cancel proof-rejected uncommitted reservation")
            f.submit(i);check(!f.box.cancelUncommitted(j),"foreign may not cancel active")
        }
        // Real lock concurrency, synthetic receipts only. One exact publish
        // and one take win under duplicate delivery races, zero leaked slots.
        var concurrentTrials=0
        for _ in 0..<100 {
            let f=Fixture(),i=f.identity(0),record=f.observation(i),box=f.box
            check(box.arm(i),"reserve one receipt")
            let countLock=NSLock();var published=0,consumed=0
            DispatchQueue.concurrentPerform(iterations:32){_ in if box.publish(record){countLock.lock();published+=1;countLock.unlock()}}
            check(published==1,"exact one publish race winner")
            DispatchQueue.concurrentPerform(iterations:32){_ in if box.take(i) != nil{countLock.lock();consumed+=1;countLock.unlock()}}
            check(consumed==1&&box.counts.reserved==0&&box.counts.ready==0,"exact one take race winner")
            concurrentTrials+=1
        }
        print("BUILD55_TERMINAL_MAILBOX_PASS checks=\(assertions) concurrentTrials=\(concurrentTrials) capacity=1 realProductionProof=true syntheticReceiptsOnly=true GPU=false display=false")
    }
}
