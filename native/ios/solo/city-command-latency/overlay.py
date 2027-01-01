"""Exact Build54 source-only diagnostic overlay; never changes draw admission."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent
CONTROLLER="CityAsterionProductController.swift"
GRAPH="2da35631e139a117c10188efeb432b675003a21138272ccf8fab68a870f93c2f"
def digest(files):
    return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def patch(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new,1)
a,b=map(Path,sys.argv[1:])
assert not b.exists() and a.resolve()!=b.resolve()
files={p.name:p.read_bytes() for p in a.iterdir()}
assert len(files)==343 and digest(files)==GRAPH
raw=files[CONTROLLER]
assert hashlib.sha256(raw).hexdigest()=="b8093e2d28b8e962ba4b7fff94163a7c4ee5f77ec0d98849a769594de7b1b9f9"
s=raw.decode()
s=patch(s,"private var drawableWait=CityDrawableWaitSamples()",
"""private var drawableWait=CityDrawableWaitSamples()
    private var commandLatency=CityCommandLatency()
    // One retained observation; proof.pending is still the sole gate.
    private var observedCommand:(identity:CityStageCommandIdentity,command:MTLCommandBuffer)?""")
s=patch(s,"drawCadence.reset();budget = .init();drawableWait.reset();",
          "drawCadence.reset();budget = .init();drawableWait.reset();commandLatency.reset();observedCommand=nil;")
s=patch(s,"budget.record(busy ? .gpuBusy : .rateLimited)\n                    guard",
"""budget.record(busy ? .gpuBusy : .rateLimited)
                    if busy {
                        if let tracked=observedCommand,tracked.identity==proof.pending {
                            switch tracked.command.status {
                            case .notEnqueued,.enqueued,.committed:commandLatency.skipped(.queued)
                            case .scheduled:commandLatency.skipped(.scheduled)
                            case .completed,.error:commandLatency.skipped(.terminal)
                            @unknown default:commandLatency.skipped(.unavailable)
                            }
                        }else{commandLatency.skipped(.unavailable)}
                    }
                    guard""")
s=patch(s,"submitted.command.addCompletedHandler{[weak self] command in\n                let value=CityStageCommandCompletion(identity:i,status:command.status == .completed ? .completed:.failed,\n                    gpuStartTime:command.gpuStartTime,gpuEndTime:command.gpuEndTime)\n                Task{@MainActor in self?.completed(value)}",
"""observedCommand=(i,submitted.command)
            // Timestamp before registration/present/commit, NOT an exact driver queue-entry time.
            let issuedAt=CACurrentMediaTime()
            submitted.command.addCompletedHandler{[weak self] command in
                let arrivedAt=CACurrentMediaTime()
                let gpuStart=command.gpuStartTime,gpuEnd=command.gpuEndTime
                let value=CityStageCommandCompletion(identity:i,status:command.status == .completed ? .completed:.failed,
                    gpuStartTime:gpuStart,gpuEndTime:gpuEnd)
                Task{@MainActor in self?.completed(value,issuedAt:issuedAt,gpuStart:gpuStart,gpuEnd:gpuEnd,arrivedAt:arrivedAt)}""")
s=patch(s,"private func completed(_ event:CityStageCommandCompletion){\n        let result=proof.complete(event)\n        if result.matched{",
"""private func completed(_ event:CityStageCommandCompletion,issuedAt:Double,gpuStart:Double,gpuEnd:Double,arrivedAt:Double){
        let consumedAt=CACurrentMediaTime()
        let result=proof.complete(event)
        if result.matched{
            if observedCommand?.identity==event.identity{
                commandLatency.matchedTerminal(commit:issuedAt,gpuStart:gpuStart,gpuEnd:gpuEnd,handler:arrivedAt,consumed:consumedAt,success:event.completed)
                observedCommand=nil
            }""")
s=patch(s,"let actualBudget=budget,tail=metrics.exportTail(),wait=drawableWait.export()",
          "let actualBudget=budget,tail=metrics.exportTail(),wait=drawableWait.export(),latency=commandLatency.export()")
s=patch(s,'if let bytes=try? JSONEncoder().encode(tail),let obj=try? JSONSerialization.jsonObject(with:bytes){report["frameTailLast60"]=obj}',
'''if let bytes=try? JSONEncoder().encode(tail),let obj=try? JSONSerialization.jsonObject(with:bytes){report["frameTailLast60"]=obj}
            if let bytes=try? JSONEncoder().encode(latency),let obj=try? JSONSerialization.jsonObject(with:bytes){report["commandLatencyLastRun"]=obj}''')
out=dict(files);out[CONTROLLER]=s.encode();out['CityCommandLatency.swift']=(HERE/'CityCommandLatency.swift').read_bytes()
assert {n for n in files if out[n]!=files[n]}=={CONTROLLER}
b.mkdir()
for n,data in out.items():(b/n).write_bytes(data)
print("CITY_COMMAND_LATENCY_GRAPH_OK",digest(out),len(out))
