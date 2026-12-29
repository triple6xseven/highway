import assert from 'node:assert/strict'
import fs from 'node:fs'
import {mountainRoutes,tougeLength,tougeVersion} from '../../../../../src/mountain-contract.js'
import {profiles} from '../../../../../src/physics/profiles.js'
import {carAt} from '../../../../../src/city/record-identity.js'
import {cityVersion,cityScoring,cityBoardFor} from '../../../../../src/city/record-format.js'
import {versions} from '../../../../../src/physics/version.js'
import {activities} from '../../../../../src/city/atlas.js'
const q=JSON.stringify
const s=`// Generated from original source; regenerate with tests/generate-catalog.mjs --write.
enum NativeSoloRecordCatalog {
    static let source = "b1e271684919a5d8d928f78193dbdc6d9dae046b"
    static let courseLength = ${tougeLength}
    static let tapeCourseVersion = ${tougeVersion}
    static let physicsVersion = ${versions.physics}
    static let scoringVersion = ${versions.scoring}
    static let profilesVersion = ${versions.profiles}
    static let conditionsVersion = ${versions.conditions}
    static let cityVersion = ${cityVersion}
    static let cityScoring = ${cityScoring}
    static let cars = [${profiles.map((p,i)=>q(carAt(i))).join(', ')}]
    static let routes: [NativePassRoute] = [
${mountainRoutes.map(r=>`        .init(index: ${r.index}, id: ${q(r.id)}, name: ${q(r.name)}, pose: ${r.pose}, replay: ${r.replay}, layout: ${r.layout}, previousLayout: ${r.previousLayout??'nil'}, shared: ${r.shared})`).join(',\n')}
    ]
    static func route(_ index: Int) -> NativePassRoute? { routes.indices.contains(index) ? routes[index] : nil }
    static let cityStops: Set<String> = [${activities.map(a=>q(a.id)).join(', ')}]
    static let cityEventKinds: [String: NativeCityRecordKind] = [
${activities.filter(a=>cityBoardFor(a.id)).map(a=>`        ${q(a.id)}: .${cityBoardFor(a.id)}`).join(',\n')}
    ]
}
`
const path=new URL('../NativeSoloRecordCatalog.generated.swift',import.meta.url)
if(process.argv.includes('--write'))fs.writeFileSync(path,s)
else assert.equal(fs.readFileSync(path,'utf8'),s)
console.log('NATIVE_SOLO_RECORD_CATALOG_PASS routes='+mountainRoutes.length+' cars='+profiles.length+' cityStops='+activities.length+' cityCards='+activities.filter(a=>cityBoardFor(a.id)).length)
