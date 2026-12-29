import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Color, Object3D, Scene} from 'three'
import {makeEffects} from '../../../../../src/effects.js'
import {installRev} from '../../../../../src/rev.js'
import {profiles} from '../../../../../src/physics/profiles.js'
import {nitroPalette, nitroEffects, setNitroLook, nitroLook} from '../../../../../src/nitro-looks.js'
import assert from 'node:assert/strict'
const [out,fragment]=process.argv.slice(2)
const scene=new Scene(), hero=new Object3D(), fx=makeEffects(scene)
hero.userData.exhaust=[[.2,.3,1.9],[-.2,.3,1.9]]
const [plume,embers]=scene.children, u=plume.material.uniforms
const p={s:1500,v:42,nitro:1,rpm:5000,gear:2,boost:0,airY:0,pitch:0,roll:0}
const rows=[], colors=[...nitroPalette.map(r=>r[1]),0,0x010101,0x113399,0xFFFFFF]
const shapeSource=embers.material.fragmentShader
for(const [effect] of nitroEffects)for(const color of colors){
    hero.userData.nitroLook={color,effect}
    for(const mode of ['drive','eco','reduced','fp','menu','preview','rev','suppress','stock-afterburn','weak']){
        const reduced=mode==='reduced',fp=mode==='fp',eco=mode==='eco',preview=['preview','rev'].includes(mode)
        const menu=preview||mode==='menu'
        p.nitro=mode==='weak'?.13:mode==='stock-afterburn'?0:1;p.nitroDemo=mode==='preview'
        fx.update(hero,p,1/60,fp,reduced,menu,eco,0,preview,p.nitro,true,mode==='suppress')
        rows.push({effect,color,tech:!!u.tech.value,firing:plume.visible,visible:embers.visible,eco,
            shape:u.nitroShape.value,linear:u.nitroTint.value?u.nitroColor.value.toArray().map(Math.fround):null,
            count:embers.visible?embers.geometry.instanceCount:0})
    }
}
// Read the actual saved JSON back for every registered ID; do not generate
// native state from a look-alike fixture or coerce malformed legacy values.
const variants=[]
for(let id=0;id<profiles.length;id++){
  const saved={},effect=nitroEffects[id%nitroEffects.length][0],color=colors[id%colors.length]
  setNitroLook(saved,id,{effect,color})
  const result=nitroLook(JSON.parse(JSON.stringify(saved)),id)
  variants.push({id,effect:result?.effect??'stock',color:result?.color??null})
}
const button=new EventTarget()
button.querySelector=()=>({});button.offsetWidth=40;button.classList={toggle(){},add(){},remove(){}}
button.style={getPropertyValue(){},setProperty(){}}
globalThis.window=new EventTarget()
globalThis.document={getElementById:()=>button,documentElement:{classList:{contains:()=>false}}}
const rev=installRev({variant:31,effects:true,levels:{}},{unlock(){},preview(){}})
rev.refresh();rev.playNitro()
const ticks=[];for(let i=0;i<95;i++){
  const dt=[1/30,1/60,1/90,.008][i%4];rev.tick(dt);ticks.push([dt,rev.preview()?.nitro??0])
}
assert(ticks.some(t=>t[1]>.85)&&ticks.at(-1)[1]===0)
const actual=colors.map(c=>c===null?null:new Color(c).toArray());assert(actual.length===12)
const sha=createHash('sha256').update(shapeSource).digest('hex')
const data={version:1,fragmentSHA:sha,rows,variants,palette:nitroPalette.map(([name,color])=>({name,color})),
    effects:nitroEffects.map(([id,label])=>({id,label})),ticks}
fs.writeFileSync(out,JSON.stringify(data),{flag:'wx'})
if(fragment)fs.writeFileSync(fragment,shapeSource,{flag:'wx'})
console.log('NITRO_SOURCE_PASS',JSON.stringify({frames:rows.length,cars:variants.length,ticks:ticks.length,fragmentSHA:sha}))
