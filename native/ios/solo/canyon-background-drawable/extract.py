#!/usr/bin/env python3
"""Actual candidate code; host fake terminal is an explicit event-order stub, not GPU evidence."""
import hashlib,sys
from pathlib import Path
src,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
s=(src/'NativeRenderer.swift').read_text()
q=(src/'CanyonModeStageController.swift').read_text()
assert hashlib.sha256(s.encode()).hexdigest()=="a3de8a858a4c31d10b3ee4c56896bfa62e5914d9a2c3abfb58bdb235fa9846ac"
assert hashlib.sha256(q.encode()).hexdigest()=="6634d865a1d5fcf7dd2a782f3b1765136f2d7a890359a1b5c4f0b1c2de1f2c65"
a=s.index('private struct NativeRenderDrainCounts:')
b=s.index('private struct NativeRecordedScene',a)
body=s[a:b]
# Only API/access/logging shims for Linux. Preserve all counter/lock/
# continuation/idle request and exact terminal ordering statements.
def once(s,a,b):
 assert s.count(a)==1,(a[:150],s.count(a));return s.replace(a,b)
body=once(body,'private struct NativeRenderDrainCounts:','struct NativeRenderDrainCounts:')
body=once(body,'private struct NativeDrawableReleaseEpoch {','struct NativeDrawableReleaseEpoch {')
body=once(body,'private final class NativeRenderCompletion:','final class NativeRenderCompletion:')
body=once(body,'    private let log = Logger(subsystem: "io.github.triple6xseven.highway.nativeprototype", category: "render")\n','')
body=once(body,'_ command: MTLCommandBuffer, liveEpoch:','_ command: HostTerminal, liveEpoch:')
lines=[]
for line in body.splitlines():
 if 'log.notice(' in line or 'log.error(' in line:
  if line.strip().startswith('log.notice('):lines.append('                _ = self.vehicleID')
  elif line.strip().startswith('if liveMode { log.error('):lines.append('            if liveMode { _ = detail }')
  elif line.strip().startswith('else { log.error('):lines.append('            else { _ = detail }')
  else:raise AssertionError(line)
 else:lines.append(line)
body='\n'.join(lines)+'\n'
assert 'Logger(' not in body and 'MTLCommandBuffer' not in body
# Use exact source lifecycle edge predicates from actual adapter.
edge1='actual.foreground && !prior.foreground'
edge2='prior.foreground && !actual.foreground'
assert f'if {edge1}{{slot?.renderer?.cancelBackgroundDrawableRelease()}}' in q
assert f'if {edge2},let current=slot' in q
assert q.index('cancelBackgroundDrawableRelease()',q.index('private func synchronizeLifecycle')) < q.index('apply(coordinator.updateLifecycle(actual))',q.index('private func synchronizeLifecycle')) < q.index('requestBackgroundDrawableRelease(',q.index('private func synchronizeLifecycle'))
for name in ['releaseDrawables()','idleForDrawableRelease()','stillBackground()']:
 assert name in s
head='''import Foundation
// Host terminal statuses supplied explicitly by tests. No MTLCommandBuffer,
// queue/device/drawable, frame, submitted count or display is synthesized.
struct HostTerminal {
    enum Status {case completed,error}
    let status:Status
    let error:NSError?
    init(_ success:Bool){status=success ? .completed:.error;error=success ? nil:NSError(domain:"SourceTerminalStub",code:1)}
}
enum ExactLifecycleEdges {
    static func cancel(prior:NativeStageLifecycle,actual:NativeStageLifecycle)->Bool {COLDCANCEL}
    static func request(prior:NativeStageLifecycle,actual:NativeStageLifecycle)->Bool {COLDREQUEST}
}
'''.replace('COLDCANCEL',edge1).replace('COLDREQUEST',edge2)
(out/'NativeRenderCompletionHost.swift').write_text(head+body)
print("extracted actual count/idle/epoch witness",hashlib.sha256((out/'NativeRenderCompletionHost.swift').read_bytes()).hexdigest())
