// Actual original menu/route/lesson exports. No rendering, saves or network.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {mountainRoutes,tougeLength,tougeVersion} from '../../../../src/mountain-contract.js'
import {passes,mountainSampler} from '../../../../src/touge-track.js'
import {mountainCard} from '../../../../src/mountain-cards.js'
import {skies} from '../../../../src/touge-sky.js'
import {worldName,nextWorld} from '../../../../src/districts.js'
import {lessons} from '../../../../src/academy.js'
import {events} from '../../../../src/touge-run.js'
import {rideNames,bike,heli,plane} from '../../../../src/city/test-rides.js'
const root=new URL('../../../../',import.meta.url), read=p=>readFileSync(new URL(p,root),'utf8')
const html=read('index.html'), main=read('src/main.js'), trials=read('src/touge-ui.js'), hangar=read('src/city/hangar.js')
function button(id){const m=html.match(new RegExp(`<button\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/button>`));if(!m)throw Error('Missing button '+id);return m[1]}
function tag(s,t){return s.match(new RegExp(`<${t}(?:\\s[^>]*)?>([^<]+)<\\/${t}>`))?.[1]??null}
function literalArray(source,name){const m=source.match(new RegExp(`const ${name}=\\[([\\s\\S]*?)\\]`));if(!m)throw Error(name);const items=[...m[1].matchAll(/'([^']*)'/g)].map(x=>x[1]);if(!items.length)throw Error(name);return items}
const menuRows=['arcade','city','downhill','start','lightSolo','drift','tougeEvents','testFleet','explore'].map((id,i)=>{
 const s=button(id), title=tag(s,'b'), subtitle=tag(s,i<3?'span':'small');if(!title||!subtitle)throw Error(id);return {id,title,subtitle}
})
const worlds=[];let world=false
for(let i=0;i<3;i++){worlds.push({id:world===false?'isles':world===true?'neon':world==='crown'?'moon':null, legacy:world,name:worldName(world)});world=nextWorld(world)}
if(world!==false||worlds.some(w=>!w.id))throw Error('Unknown world cycle')
const directions=[...(main.match(/id='summits'[\s\S]*?modal\.innerHTML='([^\n]*)'/)?.[1]??'').matchAll(/data-side="(-?1)">[^<]*?(Downhill|Uphill)<\/button>/g)].map(m=>({code:Number(m[1]),title:m[2]}))
if(JSON.stringify(directions)!==JSON.stringify([{code:1,title:'Downhill'},{code:-1,title:'Uphill'}]))throw Error('Direction picker drift')
const objectiveLabels=literalArray(trials,'labels'), objectiveTips=literalArray(trials,'tips'), rideTypes=literalArray(hangar,'type'), rideHints=literalArray(hangar,'hints')
if(objectiveLabels.length!==events.length||objectiveTips.length!==events.length||rideTypes.length!==3||rideHints.length!==3||lessons.length!==8||mountainRoutes.length!==17)throw Error('Source inventory drift')
const routes=mountainRoutes.map(r=>{
 const card=mountainCard(r.index,passes[r.index][1],skies[r.index][3]);const route=mountainSampler(r.index)
 return {...r,dropMetres:Math.round(route.height(0)-route.height(tougeLength)),lengthMetres:tougeLength,subtitle:card.subtitle,family:card.family??null,line:card.line,branches:card.branches??[]}
})
const objectives=events.map((id,i)=>({id,label:objectiveLabels[i],tip:objectiveTips[i]}))
const rides=[bike,heli,plane].map((id,i)=>({id,name:rideNames[id],type:rideTypes[i],hint:rideHints[i]}))
const academy=lessons.map(([title,goal,hint],id)=>({id,title,goal,hint}))
const oracle={version:tougeVersion,menuRows,worlds,directions,objectives,rides,academy,routes}
const swift=s=>{if(typeof s!=='string')throw Error('String expected');return JSON.stringify(s)}
const optional=s=>s===null?'nil':swift(s), bool=x=>x?'true':'false'
const out=`// Generated from current original source by generate-launch.mjs. Do not edit.\nimport Foundation\n\nenum NativeSoloLaunchSource {\n    static let routeVersion = ${tougeVersion}\n    static let menuRows: [NativeSoloMenuRow] = [\n${menuRows.map(r=>`        .init(id: ${swift(r.id)}, title: ${swift(r.title)}, subtitle: ${swift(r.subtitle)}),`).join('\n')}\n    ]\n    static let worlds: [NativeSoloWorldRow] = [\n${worlds.map(w=>`        .init(id: ${swift(w.id)}, name: ${swift(w.name)}),`).join('\n')}\n    ]\n    static let directions: [NativeSoloDirectionRow] = [\n${directions.map(d=>`        .init(code: ${d.code}, title: ${swift(d.title)}),`).join('\n')}\n    ]\n    static let objectives: [NativeSoloObjectiveRow] = [\n${objectives.map(o=>`        .init(id: ${swift(o.id)}, label: ${swift(o.label)}, tip: ${swift(o.tip)}),`).join('\n')}\n    ]\n    static let rides: [NativeSoloHangarRow] = [\n${rides.map(r=>`        .init(id: ${r.id}, name: ${swift(r.name)}, type: ${swift(r.type)}, hint: ${swift(r.hint)}),`).join('\n')}\n    ]\n    static let academy: [NativeSoloAcademyRow] = [\n${academy.map(r=>`        .init(id: ${r.id}, title: ${swift(r.title)}, goal: ${swift(r.goal)}, hint: ${swift(r.hint)}),`).join('\n')}\n    ]\n    static let routes: [NativeSoloRouteRow] = [\n${routes.map(r=>`        .init(index: ${r.index}, id: ${swift(r.id)}, name: ${swift(r.name)}, pose: ${r.pose}, replay: ${r.replay}, layout: ${r.layout}, previousLayout: ${r.previousLayout??'nil'}, number: ${swift(r.number)}, shared: ${bool(r.shared)}, dropMetres: ${r.dropMetres}, lengthMetres: ${r.lengthMetres}, subtitle: ${swift(r.subtitle)}, family: ${optional(r.family)}, line: ${swift(r.line)}, branches: [${r.branches.map(b=>`\n            .init(lane: ${b.lane}, color: ${swift(b.color)}, name: ${swift(b.name)}, points: ${swift(b.points)})`).join(',')}${r.branches.length?'\n        ':''}]),`).join('\n')}\n    ]\n}\n`
const path=new URL('NativeSoloLaunchSource.generated.swift',import.meta.url)
if(process.argv[2]==='--write')writeFileSync(path,out)
else if(process.argv[2]==='--check'){
 if(readFileSync(path,'utf8')!==out)throw Error('Generated Swift differs from original menu and route exports')
 if(process.argv[3])writeFileSync(resolve(process.argv[3]),JSON.stringify(oracle)+'\n')
 console.log('SOLO_ORIGINAL_SOURCE_PASS modes='+menuRows.length+' routes='+routes.length+' routeVersion='+tougeVersion+' branches='+routes.reduce((n,r)=>n+r.branches.length,0)+' worlds='+worlds.length+' lessons='+academy.length+' hangar='+rides.length)
}else throw Error('generate-launch.mjs --write or --check [oracle.json]')
