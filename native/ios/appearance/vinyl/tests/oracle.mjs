import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {motifs,faces,inkColors,collections,liveries,cleanLayer,paintSheet,words} from '../../../../../src/vinyl.js'
import {fromWire,printWire} from '../../../../../src/vinyl-book.js'
const cases=[]
globalThis.Path2D=class{}
const nil=()=>{}
function observe(layer) {
  let depth=0, part=null, rows=[]
  const ctx=new Proxy({save(){++depth}, restore(){--depth}, rect(x,y,w,h){ if(depth===1)part={clip:[x,y,w,h]} },
    translate(x,y){if(depth===1&&part&&!part.t)part.t=[x,y]},rotate(r){if(depth===1&&part&&part.r===undefined)part.r=r},
    scale(x,y){if(depth===1&&part&&!part.s){part.s=[x,y];rows.push(part);part=null}},
    measureText:()=>({width:72})}, {get:(t,k)=>k in t?t[k]:nil})
  paintSheet({getContext:()=>ctx},[layer])
  return rows
}
for(let id=0;id<motifs.length;id++)for(let f=0;f<6;f++)for(let i=0;i<5;i++){
  const l=[id,f,[0,1000,501,166,200][i],[1000,0,500,877,133][i],[2,160,52,10,19][i],[-180,180,90,7,-66][i],inkColors[(id+i)%8]]
  if(id===16)l.push(['','A','С','A/♥','🌅'][i])
  assert(cleanLayer(l));cases.push({layer:l,placement:observe(l)})
}
const wordInputs=['ABC','Привет🌅','a'.repeat(19)+'🔥abc','c\u007f1\u202e2\u20663','Á'.repeat(15),'A'.repeat(30)+'\u0000']
const all=liveries.map(l=>printWire(l.layers))
const testRasters=[]
// Ask actual source to flatten grayscale/colored transparent rows, including 256-run splitting.
// A borrowed canvas supplies only raw getImageData pixels; this checks its original bytecode, not Canvas AA.
for(const pattern of [0,1,2]){
  const n=512,rgba=new Uint8ClampedArray(n*n*4)
  for(let i=0;i<n*n;i++){
    const band=(i>>9)%8
    rgba.set(pattern===0?[255,10,234,7]:pattern===1?[123,56,254,8+band*14]:[(band*113)&255,255,1,band?254:0],i*4)
  }
  const wire=printWire(Array.from({length:97},()=>[13,0,500,500,30,0,255]),{width:512,getContext:()=>({getImageData:()=>({data:rgba})})})
  assert(fromWire(wire));testRasters.push(wire)
}
writeFileSync(process.argv[2],JSON.stringify({motifs,faces,inkColors,collections,liveries,cases,all,testRasters,wordInputs,wordOutputs:wordInputs.map(words)}))
console.log('VINYL_ORIGINAL_JS catalog='+liveries.length+' motifs='+motifs.length+' layers='+liveries.reduce((n,x)=>n+x.layers.length,0)+' placementCases='+cases.length+' wireRasters='+testRasters.length)
