// Offline classifier compatibility: only synthetic data emitted by the exact host test.
import fs from 'node:fs'
import crypto from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [worker,file]=process.argv.slice(2)
const H=b=>crypto.createHash('sha256').update(b).digest('hex')
const bytes=fs.readFileSync(worker)
assert.equal(H(bytes),'359be53db41a687f5e4c7c645463ad1a95eb0a79fc987641ccb7cf5ee8f90362')
const {nativeKind}=await import(pathToFileURL(worker).href)
const data=JSON.parse(fs.readFileSync(file,'utf8'))
const cases={upload:['uploadTimeout','notSubmitted',false],noSubmit:['displayTimeout','notSubmitted',true],pendingTerminal:['displayTimeout','commandPending',true],missingPresented:['displayTimeout','terminalCompletedAwaitingPresentation',true],invalidClock:['invalidClock','notSubmitted',true]}
assert.deepEqual(Object.keys(data).sort(),Object.keys(cases).sort())
for(const [k,[reason,commandState,uploadReady]] of Object.entries(cases)){
 const report=data[k],f=report.cityStartup.lastRunTimeout
 assert.equal(nativeKind(report),'city');assert.deepEqual(f,{reason,commandState,firstTick:1,uploadReadyAtTerminalPoll:uploadReady})
 assert.equal(report.cityStartup.firstFrameDisplayed,false);assert.equal(report.ticks,1)
 // The existing receiver intentionally rejects new top-level fields. The
 // bounded typed record must remain inside already admitted cityStartup.
 assert.equal(nativeKind({...report,lastRunTimeout:f}),undefined)
}
console.log('CITY_STARTUP_OFFLINE_WIRE_CLASSIFIER_PASS syntheticReports=5 acceptedNested=5 refusedIncorrectTopLevel=5 networkSends=0')
