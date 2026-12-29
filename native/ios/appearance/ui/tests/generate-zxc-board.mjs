// Port only the original showroom choices/labels; this table is not authority
// to draw a mesh, activate a vehicle or change saved/physical state.
import {readFileSync, writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import {bodySlots, workshopNames, workshopPart, signatureName, signaturePart, fitPart, partAt, signatureKit} from "../../../../../src/body-kit.js"
const here=new URL("../",import.meta.url), dst=new URL("ZxcBodyBoardCatalog.swift",here)
const garage=readFileSync(new URL("../../../../../src/garage.js",import.meta.url),"utf8")
const yaws=JSON.parse(garage.match(/const focusAngles=(\[[^\]]+\])/)[1].replace(/(?<=[,\[])\./g,"0."))
const slots=["front","skirts","arches","rear","wing"]
const rows=bodySlots.map(([title,...opts],s)=>{
  const choices=opts.map((name,id)=>[id,name])
  if(workshopNames[s])choices.push([workshopPart,workshopNames[s]])
  choices.push([signaturePart(s),signatureName(31,s)])
  assert.equal(new Set(choices.map(c=>c[0])).size,choices.length)
  return {title,slot:slots[s],yaw:yaws[s],choices}
})
assert.equal(rows.flatMap(r=>r.choices).length,28)
const q=x=>JSON.stringify(x)
const code=`// Generated from src/body-kit.js and the garage's original inspection angles.
 // Regenerate using ui/tests/generate-zxc-board.mjs --write; do not reorder by title.
enum ZxcBodyBoardCatalog {
    static let vehicleID = 31
    struct Choice {
        let id: Int
        let title: String
    }
    struct Row {
        let slot: NativeBodySlot
        let title: String
        let inspectionYaw: Double
        let choices: [Choice]
    }
    static let rows: [Row] = [
${rows.map(r=>`        .init(slot: .${r.slot}, title: ${q(r.title)}, inspectionYaw: ${r.yaw}, choices: [
${r.choices.map(([id,n])=>`            .init(id: ${id}, title: ${q(n)})`).join(",\n")}
        ])`).join(",\n")}
    ]
}
`.replace("\n //", "\n//")
if(process.argv[2]==="--write")writeFileSync(dst,code)
else assert.equal(readFileSync(dst,"utf8"),code,"native choices no longer match the source")
if(process.argv[2]==="--oracle"){
  const samples=[]
  for(const w of [0,1,2,3,4,5]) for(const part of [0,1,4,5]){
    const from=fitPart(fitPart(fitPart(0,4,w),0,part),3,part)
    const targets=[1,2,3].map(p=>[0,1,2,3].reduce((k,s)=>fitPart(k,s,p),from))
    assert.ok(targets.every(k=>partAt(k,4)===w))
    samples.push({from,targets:[...targets,signatureKit()]})
  }
  writeFileSync(process.argv[3],JSON.stringify({samples,rows}))
}
console.log("ZXC_BODY_BOARD_SOURCE_PASS rows=5 choiceIDs=28 signatureAfterWorkshop=true")
