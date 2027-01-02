"""Append a source-only successor check to the immutable prior test."""
from pathlib import Path
import hashlib,sys
p,o=map(Path,sys.argv[1:]); raw=p.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='d5a70eea5c27bbc3ce94265de26097e83a32aafceb9f2ae3b46857023ed37f44'
s=raw.decode(); anchor='            // Actual first-contact point with two explicitly specified'
assert s.count(anchor)==1
extra='''            // Frozen previous receipt before any new candidate is used.
            precondition(r.completedCandidateTicks==1 && r.events.count==3)
            precondition(abs(r.terminal.t-0.008449931939442955)<1e-11)
            precondition(abs(r.terminal.com.x+54.71704528902022)<1e-8)
            precondition(abs(r.terminal.velocity.y-0.05757825070412616)<1e-8)
            precondition(abs(r.terminal.rotorMomentum[2]+0.14992843278788)<1e-9)
            let oldA=a.snapshot,oldS=s.snapshot,oldAR=a.revision,oldSR=s.revision
            try H.checkHiddenMidpoint(r,mesh:mesh,district:d)
            let remainder=try H.resumeSpinRemainder(r,mesh:mesh,district:d)
            precondition(remainder.before==r.terminal && remainder.completed && abs(remainder.after.t-2*H.dt)<1e-12 && remainder.remainingSeconds==0)
            precondition(remainder.afterPhysical.allSatisfy{$0>=(-1e-9)} && remainder.afterRubber.allSatisfy{$0>0})
            precondition(abs(remainder.advancedSeconds+remainder.remainingSeconds-(2*H.dt-r.terminal.t))<1e-12)
            precondition(remainder.events.count==3 && remainder.seamClearSteps==4 && remainder.steps==10 && remainder.rejectedTrials==0)
            precondition(abs(remainder.after.com.x+54.51348083616684)<1e-8 && abs(remainder.after.velocity.y+0.012013583234136444)<1e-8)
            precondition(abs(remainder.after.rotorMomentum[2]+0.14916666231401013)<1e-9)
            try printState("RESUMED_270",remainder.after)
            for e in remainder.events {print("REMAINDER_IMPULSE",e.contact.timeUpper,e.contact.wheel,e.contact.face.id,e.impulse.normalImpulse,e.impulse.energyBefore-e.impulse.energyAfter,e.afterGap)}
            print("REMAINDER_RESULT",remainder.completed,"advanced",remainder.advancedSeconds,"remaining",remainder.remainingSeconds,"steps",remainder.steps,"trialsRejected",remainder.rejectedTrials,"seamClearSteps",remainder.seamClearSteps,"faces",remainder.faces,"intervals",remainder.intervals,"obstacles",remainder.obstacles,"contacts",remainder.events.count,"workResidual",remainder.wholeEnergyResidual,"angularResidual",remainder.angularResidual,"rotorResidual",remainder.rotorResidual,"maxCorrection",remainder.maxCorrection,"totalCorrection",remainder.totalCorrection,"physical",remainder.afterPhysical,"rubber",remainder.afterRubber,"reason",remainder.reason)
            precondition(a.snapshot==oldA && s.snapshot==oldS && a.revision==oldAR && s.revision==oldSR)
            same(a.snapshot,s.snapshot)
'''
s=s.replace(anchor,extra+anchor,1)
anchor2='    try a.retire(a.lease);try s.retire(s.lease)'
assert s.count(anchor2)==1
extra2='''    // Actual historical unmodified stock control route still refuses
    // the later collision, with neither session's accepted tick changed.
    for _ in 272..<294 {same(try a.advance(noNitro,lease:a.lease),try s.advance(noNitro,lease:s.lease))}
    let a294=a.snapshot,s294=s.snapshot,ar=a.revision,sr=s.revision
    for _ in 0..<2 {
      do{_ = try a.advance(noNitro,lease:a.lease);fatalError("old stock wall guard lost")}catch TidalSportSession.Failure.unsupportedFlight{}
      do{_ = try s.advance(noNitro,lease:s.lease);fatalError("capture stock wall guard lost")}catch EarlyWitnessTidalSportSession.Failure.unsupportedFlight{}
      precondition(a.snapshot==a294 && s.snapshot==s294 && a.revision==ar && s.revision==sr)
    }
    print("ORIGINAL_WALL_GUARD_ATOMIC",a294.ticks,ar)
'''
o.write_text(s.replace(anchor2,extra2+anchor2,1))
