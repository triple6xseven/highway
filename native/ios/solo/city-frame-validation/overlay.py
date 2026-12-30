"""Lossless optimization of the actual Build41 shared Stage frame admission."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='74e4ccb7596e5e70b4097599d9fd1a96d96a5f51c979b82bf9593e1f0a2cad4e'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'source seam '+a);return s.replace(a,b,1)
def transform(files):
 need(len(files)==286 and digest(files)==BASE,'exact Build41 executable graph')
 out=dict(files); n='CityAdvancedViewAdmission.swift';s=out[n].decode()
 # Keep the original three-way strict numeric+live check for the first
 # actual admission and all new candidates. Only avoid repeating immutable
 # bit comparisons in the SAME uninterrupted synchronous encoding scope.
 s=edit(s,'    /// Only a source-qualified candidate for an isolated encoder gate.', '''    /// The exact immutable pair was checked on the first current() in this
    /// scope. Frame, receipt and their nested numeric arrays are let values;
    /// their constructors are private to the original owners. No cache
    /// survives this local scope. Recheck EVERY independently mutable
    /// capability in the same order, including both look snapshots and the
    /// stable material owner's actual synchronous read.
    private func liveAfterExact(_ frame:Binding.Frame,_ receipt:CityAdvancedClearMaterialFrame,
                               binding:Binding,owner:CityAdvancedClearMaterialOwner)->Bool {
        let cut=cutID
        func looks(_ m:CityAdvancedClearMaterialFrame)->Bool {
            owner.acceptsLook(frame.look) && owner.acceptsLook(m.look)
        }
        guard !retired,self.binding === binding,self.materialOwner === owner,
              binding.current(frame),looks(receipt) else{return false}
        let result=try? owner.withAccepted(receipt){ accepted in
            accepted.id==receipt.id && looks(accepted)
        }
        return result==true && cutID==cut && !retired && self.binding === binding
            && self.materialOwner === owner && binding.current(frame) && looks(receipt)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Only the comparative host test can select the original unmodified
    // sourceCurrent path; never present in the iPhone app.
    static var referenceForHost=false
    #endif

    /// Only a source-qualified candidate for an isolated encoder gate.''')
 s=edit(s,'            @MainActor func current()->Bool {','''            var exactInThisScope=false
            @MainActor func current()->Bool {''')
 s=edit(s,'''                return self.sourceCurrent(actual,candidate.source,binding:binding,owner:materialOwner)
                    && self.scopeID==scope && self.issued==candidate.ticket''','''                #if HIGHWAY_CITY_STAGE_HOST_ONLY
                if Self.referenceForHost {
                    return self.sourceCurrent(actual,candidate.source,binding:binding,owner:materialOwner)
                        && self.scopeID==scope && self.issued==candidate.ticket
                }
                #endif
                let valid=exactInThisScope
                    ? self.liveAfterExact(actual,candidate.source,binding:binding,owner:materialOwner)
                    : self.sourceCurrent(actual,candidate.source,binding:binding,owner:materialOwner)
                guard valid,self.scopeID==scope,self.issued==candidate.ticket else{return false}
                exactInThisScope=true
                return true''')
 out[n]=s.encode()
 # A host-only seam exercises the exact current() closure used by real
 # Metal encoding, not a surrogate timing loop or manufactured receipt.
 n='CityPracticeStage.swift';s=out[n].decode()
 s=edit(s,'    func x33CanAttemptForHost(_ frame:CityStageAdvancedQualificationFrame)->Bool{','''    func benchmarkAcceptedForHost(_ frame:CityStageAdvancedQualificationFrame,checks:Int,
                  revoke:(()throws->Void)?=nil)throws->(Double,CityAdvancedViewAdmission.Candidate)? {
        guard checks>0,let source=x33ViewOwners,x33ClaimAttempt(frame,source:source),let admission=source.admission else{return nil}
        return try admission.withAccepted(frame.candidate){_,accepted,current in
            let t=DispatchTime.now().uptimeNanoseconds
            for _ in 0..<checks {guard current() else{throw CityStageError.staleSubmission}}
            let elapsed=Double(DispatchTime.now().uptimeNanoseconds-t)/1_000_000
            if let revoke {
                try revoke()
                guard !current(),!current() else{throw CityStageError.staleSubmission}
            }
            return (elapsed,accepted)
        }
    }
    func x33CanAttemptForHost(_ frame:CityStageAdvancedQualificationFrame)->Bool{''')
 out[n]=s.encode()
 return out
if __name__=='__main__':
 src,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists(),'fresh output required')
 files={p.name:p.read_bytes() for p in src.iterdir()};res=transform(files);out.mkdir()
 for n,b in res.items():(out/n).write_bytes(b)
 print('ASHLEY_CITY_FRAME_VALIDATION_GRAPH_PASS inputs='+str(len(res))+' graphSHA='+digest(res)+' hostOnlyBenchmark=true')
