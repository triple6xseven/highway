import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'
import {normalizedBodyLooks,putBodyLook,deleteBodyLook,mergeBodyLooks} from '../../../../src/garage-body-looks.js'
import {signatureKit,fitPart,partAt,kitValue} from '../../../../src/body-kit-code.js'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..')
for(const [path,digest] of Object.entries({'src/garage-body-looks.js':'85695e9375a4288cde5cbfe1d1f8efd9b4338f82c7fa8c0b09c19f4c15a2af2f','src/body-kit-code.js':'717808a58cca52d3c9e5218090f6e780adc0cb13a6ef95ec82eb5618575aa106'}))assert.equal(createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex'),digest,`Pinned source changed: ${path}`)
const id=n=>n.toString(16).padStart(24,'0'),row=(n,name='Look '+n,kit=n)=>({id:id(n),name,kit})
const stock=row(1,'Factory',0),sig=row(2,'Signature',signatureKit()),custom=row(3,'Mixed',fitPart(0xb09,2,4))
const names=['  Кабрио   тест 🌌  ',' cafe\u0301  壱  ','ＣＡＦÉ  壱','CAFÉ 壱','İ','Σ','ΟΣ','K','ﬃ','foo\u00a0bar','foo\u2003bar','foo\ufeffbar','foo\u2028bar','⚙️','🌌'.repeat(24),'🌌'.repeat(25),' ','a\nb','\u202etest','\u2066safe','a\u0085b','x'.repeat(25),'   '+ ' '.repeat(100)+'x', '𝟙𝟚','👩‍🔧','\u0301','Straße','STRASSE','Straße\u2009GT','e\u0301','é','Å','Å']
const normalInputs=[null,[],{},17,{0:[stock,sig,custom]}, {0:[{...stock,id:'1'},null,{...stock,kit:'0'},{...stock,tint:'x'},stock,{...sig,name:stock.name},sig],1:Array(24).fill(null).concat(custom),33:[custom]},
 {0:[{...stock,kit:null},{...sig,kit:true},{...custom,kit:0x1001},stock]}, {0:[row(4,'CAFÉ 壱',1),row(5,'ＣＡＦÉ 壱',2),row(6,'Cafe\u0301 壱',3)], '01':[sig],32:[custom]},
 {1:Array.from({length:8},(_,i)=>row(i+1))}, {2:Array(23).fill(null).concat(stock,sig)},
 {0:['Σ','σ','ς','ΟΣ','ος','οσ'].map((name,i)=>row(i+1,name,0))}, {0:['İ','i\u0307','I','i','Straße','STRASSE'].map((name,i)=>row(i+1,name,0))},
 {0:['ΑΣ\u0301','ας\u0301','ασ\u0301','ΑΣ\u0301Β','ασ\u0301β','ας\u0301β'].map((name,i)=>row(i+1,name,0))}]
for(const n of names)normalInputs.push({0:[row(7,n,0)]})
const normalization=normalInputs.map(input=>({input,result:normalizedBodyLooks(input)}))
const mergeInputs=[
 [{0:[stock,sig],1:[stock]},{0:[stock,custom],2:[sig]},{0:[stock,sig,row(4)],1:[stock],3:[custom]}],
 [{0:[stock,sig]},{0:[sig,stock]},{0:[stock,sig]}],
 [{0:[stock]},{0:[{...stock,name:'Changed'}]},{}],
 [{0:[stock]},{},{0:[{...stock,name:'Changed'}]}],
 [{},{0:[stock]},{0:[{...stock,name:'Changed'}]}],
 [{},{0:[stock]},{0:[{...sig,name:' FACTORY '}]}],
 [{0:[stock]},{0:[stock]},{}],
 [{0:[stock]},{0:[sig]},{}],
 [{0:[1,2,3,4,5].map(x=>row(x))},{0:[1,2,3,4,5,6].map(x=>row(x)),1:[sig]},{0:[1,2,3,4,5,7].map(x=>row(x)),1:[custom]}]
]
for(let car=0;car<33;car++){
 const other=(car+1)%33;mergeInputs.push([{[car]:[stock]},{[car]:[stock,custom],[other]:[sig]},{[car]:[stock,sig]}]);
 mergeInputs.push([{[car]:[sig]},{[car]:[custom,sig]},{[car]:[]}])
}
const merges=mergeInputs.map(([previous,current,after])=>({previous,current,after,result:mergeBodyLooks(previous,current,after)}))
// Actual put/delete per car, distinct stable IDs, no reordering.
const inserts=[]
for(let car=0;car<33;car++){
 const saved={};const actions=[{kind:'insert',row:stock},{kind:'insert',row:sig},{kind:'insert',row:{...sig,id:id(9)}},{kind:'delete',id:sig.id},{kind:'insert',row:custom},{kind:'delete',id:id(99)}]
 const steps=actions.map(a=>({...a,result:a.kind==='insert'?putBodyLook(saved,car,a.row):deleteBodyLook(saved,car,a.id),book:JSON.parse(JSON.stringify(saved.garageBodyLooks||{}))})); inserts.push({car,steps})
}
const accepted=[];for(let raw=0; raw<0x100000; raw++)if(kitValue(raw)===raw)accepted.push(raw)
const keys=accepted.map((kit,i)=>({vehicleID:i%33,kit,parts:[0,1,2,3,4].map(slot=>partAt(kit,slot))}))
const json=JSON.stringify({normalization,merges,inserts,keys})
writeFileSync(process.argv[2],json)
console.log(`Appearance look oracle: ${normalization.length} legacy/Unicode imports, ${merges.length} atomic merge cases, ${inserts.length*6} insert/delete transitions, ${keys.length*5} stable authored keys; SHA256 ${createHash('sha256').update(json).digest('hex')}`)
