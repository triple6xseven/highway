// Port exact workshop labels, IDs, ranges and help; no setup calculations here.
import {readFileSync,writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import vm from "node:vm"
import {upgradeSlots,advancedControls} from "../../../../../../src/physics/upgrade-parts.js"
import {tuningRanges,ZXC_RAW_PRESET} from "../../../../../../src/physics/profiles.js"
const source=readFileSync(new URL("../../../../../../src/garage-workshop.js",import.meta.url),"utf8")
const fieldsText=source.match(/const fields=(\{[\s\S]*?\n\})\nconst groups=/)?.[1]
const presetsText=source.match(/const presets=(\{[^\n]+\})\nfunction el/)?.[1]
assert.ok(fieldsText && presetsText,"source catalog no longer matches")
const fields=vm.runInNewContext("("+fieldsText+")",{percent:n=>Math.round(n*100)+"%"},{timeout:1000})
const presets=vm.runInNewContext("("+presetsText+")",{ZXC_RAW_PRESET},{timeout:1000})
const quote=x=>JSON.stringify(x), title=s=>s[0].toUpperCase()+s.slice(1)
const groupsText=source.match(/const groups=(\[[\s\S]*?\n\])\nconst advancedGroups=/)?.[1]
const advancedText=source.match(/const advancedGroups=(\{[^\n]+\})\nconst advancedEnds=/)?.[1]
assert.ok(groupsText && advancedText)
const groups=vm.runInNewContext("("+groupsText+")",{},{timeout:1000})
const advGroups=vm.runInNewContext("("+advancedText+")",{},{timeout:1000})
const scalars=groups.flatMap(([group,_,parts,offsets])=>[
  ...offsets.map(k=>({key:k,type:"offset",group,title:fields[k][0],help:fields[k][2],limit:tuningRanges[k]})),
  ...(advGroups[group]??[]).map(k=>{
    const d=advancedControls.find(x=>x.key===k)
    assert.ok(d)
    return {key:k,type:"dial",group,title:d.label,help:d.description,limit:d.max}
  })
])
assert.equal(scalars.length,17)
let swift=`// Original worksheet labels/limits; regenerate with tests/generate-workshop-catalog.mjs --write.
enum GarageTuningCatalog {
    struct Preset {
        let key: TuningPreset
        let title, help: String
    }
    struct Compound {
        let key: TuningCompound
        let title, help: String
    }
    struct Part {
        let key: TuningPartStage
        let title, help: String
    }
    struct PartRow {
        let key: TuningPartSlot
        let title, help: String
        let choices: [Part]
    }
    static let presets: [Preset] = [
${Object.entries(presets).map(([k,h])=>`        .init(key: .${k===ZXC_RAW_PRESET?"zxcRaw":k}, title: ${quote(k===ZXC_RAW_PRESET?"ZXC Raw":title(k))}, help: ${quote(h)})`).join(",\n")}
    ]
    static let compoundTitle = ${quote(upgradeSlots[0].label)}
    static let compoundHelp = ${quote(upgradeSlots[0].description)}
    static let compounds: [Compound] = [
${upgradeSlots[0].options.map(o=>`        .init(key: .${o.value}, title: ${quote(o.label)}, help: ${quote(o.description)})`).join(",\n")}
    ]
    static let parts: [PartRow] = [
${upgradeSlots.slice(1).map(s=>`        .init(key: .${s.key}, title: ${quote(s.label)}, help: ${quote(s.description)}, choices: [
${s.options.map(o=>`            .init(key: .${["factory","one","two","three"][o.value]}, title: ${quote(o.label)}, help: ${quote(o.description)})`).join(",\n")}
        ])`).join(",\n")}
    ]
    static let scalars: [GarageTuningScalarSpec] = [
${scalars.map(c=>`        .init(key: .${c.type}(.${c.key}), group: .${c.group}, title: ${quote(c.title)}, help: ${quote(c.help)}, limit: ${c.limit})`).join(",\n")}
    ]
}
`
assert.equal(upgradeSlots.length,6);assert.equal(advancedControls.length,10)
assert.equal(Object.keys(fields).length,7);assert.equal(Object.keys(presets).length,6)
const dst=new URL("../GarageTuningCatalog.swift",import.meta.url)
if(process.argv[2]==="--write")writeFileSync(dst,swift)
else assert.equal(readFileSync(dst,"utf8"),swift,"native workshop labels/limits differ from source")
console.log("NATIVE_WORKSHOP_CATALOG_SOURCE_PASS presets=6 compound=5 parts=20 offsets=7 dials=10")
