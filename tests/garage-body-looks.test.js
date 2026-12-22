import test from 'node:test'
import assert from 'node:assert/strict'
import {profiles} from '../src/physics/profiles.js'
import {fitPart,signatureKit} from '../src/body-kit-code.js'
import {normalizedBodyLooks,listBodyLooks,bodyLookError,makeBodyLook,putBodyLook,deleteBodyLook,mergeBodyLooks,MAX_BODY_LOOKS,MAX_BODY_LOOK_NAME} from '../src/garage-body-looks.js'

const id=n=>n.toString(16).padStart(24,'0')
const row=(n,name='Look '+n,kit=n)=>({id:id(n),name,kit})
const plain=book=>JSON.parse(JSON.stringify(book))
const stock=row(1,'Factory',0),sig=row(2,'Signature',signatureKit()),custom=row(3,'Mixed',fitPart(0xb09,2,4))

test('fresh garage is read-only until inserted; a look contains the code, not any other cosmetics or state',()=>{
  const existing={variant:32,tunes:[{kit:3,bodyTint:'#981'}],garageSpareKits:{32:128},garageSetups:{0:{}},physics:'Sport',plate:'ORBIT'}
  const saved=structuredClone(existing)
  assert.deepEqual(listBodyLooks(saved,32),[])
  const look=makeBodyLook(saved,32,'  Кабрио   тест 🌌  ',0)
  assert.match(look.id,/^[a-f0-9]{24}$/)
  assert.deepEqual({...look,id:0},{id:0,name:'Кабрио тест 🌌',kit:0})
  assert.deepEqual(saved,existing)
  assert.equal(putBodyLook(saved,32,{...look,paint:0xff,nitro:true}),true)
  look.name='modified object'
  const first=listBodyLooks(saved,32)
  assert.equal(first[0].name,'Кабрио тест 🌌')
  first[0].kit=12
  const persisted=JSON.parse(JSON.stringify(saved))
  assert.deepEqual(listBodyLooks(persisted,32),[{id:look.id,name:'Кабрио тест 🌌',kit:0}])
  assert.deepEqual(listBodyLooks(persisted,0),[])
  assert.equal(deleteBodyLook(persisted,0,look.id),false)
  assert.equal(deleteBodyLook(persisted,32,look.id),true)
  assert.deepEqual(persisted,existing)
})

test('all 33 garage IDs preserve stock, legacy wing and Signature codes independently',()=>{
  const saved={}
  assert.equal(profiles.length,33)
  for(let v=0;v<profiles.length;v++){
    for(const entry of [stock,sig,custom])assert.equal(putBodyLook(saved,v,entry),true)
    assert.deepEqual(listBodyLooks(saved,v),[stock,sig,custom])
  }
  assert.equal(deleteBodyLook(saved,32,sig.id),true)
  assert.deepEqual(listBodyLooks(saved,31),[stock,sig,custom])
  for(const v of [-1,33,'0',NaN,undefined]){
    assert.equal(bodyLookError(saved,v,'New',0),'missing')
    assert.equal(makeBodyLook(saved,v,'New',0),null)
    assert.equal(putBodyLook(saved,v,stock),false)
    assert.deepEqual(listBodyLooks(saved,v),[])
  }
})

test('normalized names, length, safe labels, per-car quotas, independent stable IDs',()=>{
  const saved={}
  const look=makeBodyLook(saved,0,' cafe\u0301  壱  ',1)
  assert.equal(look.name,'café 壱')
  assert.equal(putBodyLook(saved,0,look),true)
  assert.equal(bodyLookError(saved,0,'ＣＡＦÉ  壱',1),'duplicate')
  assert.equal(putBodyLook(saved,0,{...look,id:id(10),name:'CAFÉ 壱'}),false)
  assert.equal(putBodyLook(saved,0,{...look,name:'collision'}),false)
  for(const invalid of [' ','\u202etest','a\nb','x'.repeat(25),null,{}])assert.equal(bodyLookError(saved,0,invalid,0),'name')
  assert.equal(bodyLookError(saved,0,'🌌'.repeat(MAX_BODY_LOOK_NAME),0),'')
  assert.equal(bodyLookError(saved,0,'🌌'.repeat(MAX_BODY_LOOK_NAME+1),0),'name')
  for(let j=1;j<MAX_BODY_LOOKS;j++){
    const r=makeBodyLook(saved,0,'Set '+j,0)
    assert.ok(r);assert.equal(putBodyLook(saved,0,r),true)
  }
  assert.equal(bodyLookError(saved,0,'One too many',0),'limit')
  assert.equal(makeBodyLook(saved,0,'One too many',0),null)
  assert.equal(putBodyLook(saved,0,row(30)),false)
  assert.equal(putBodyLook(saved,1,look),true)
  assert.equal(new Set(listBodyLooks(saved,0).map(r=>r.id)).size,MAX_BODY_LOOKS)
  assert.equal(deleteBodyLook(saved,0,look.id),true)
  assert.equal(putBodyLook(saved,0,row(30)),true)
})

test('exact canonical kit codes: roundtrip all 3750 combinations; malformed input must not turn into Stock',()=>{
  let combos=0
  function visit(code,slot){
    if(slot<5){
      for(let p=0;p<=(slot===4?5:4);p++)visit(fitPart(code,slot,p),slot+1)
      return
    }
    combos++
    assert.equal(bodyLookError({},0,'OK',code),'')
    assert.equal(normalizedBodyLooks({0:[row(4,'OK',code)]})[0][0].kit,code)
  }
  visit(0,0);assert.equal(combos,3750)
  for(const code of [undefined,null,true,false,NaN,-1,'0','42',Infinity,1.3,0x800,0x1001,0x10900,0x20000]){
    assert.equal(bodyLookError({},0,'No',code),'kit')
    assert.equal(putBodyLook({},0,{id:id(2),name:'No',kit:code}),false)
  }
})

test('malformed saves load with bounded traversal; rows are detached and limited to owned schema fields',()=>{
  const inherited=Object.create(stock),sparse=[]
  sparse[99999999]=custom
  const partial={0:[{...stock,id:'1'},inherited,{...stock,kit:'0'},{...stock,tint:'x'},stock,{...sig,name:stock.name},sig],1:sparse,33:[custom]}
  const out=normalizedBodyLooks(partial)
  assert.deepEqual(plain(out),{0:[stock,sig]})
  out[0][0].name='changed';assert.equal(partial[0][3].name,'Factory')
  assert.deepEqual(plain(normalizedBodyLooks(Object.create({0:[stock]}))),{})
  for(const f of [null,[],{},17])assert.deepEqual(plain(normalizedBodyLooks(f)),{})
  assert.equal(putBodyLook({},0,{}),false)
  assert.equal(deleteBodyLook({},0,'__proto__'),false)
})

test('independent changes to same shelf and different car merge without stale rows or reorders',()=>{
  const before={0:[stock,sig],1:[stock]},latest={0:[stock,custom],2:[sig]}
  const next={0:[stock,sig,row(4)],1:[stock],3:[custom]}
  const input=JSON.stringify([before,latest,next])
  const merged=mergeBodyLooks(before,latest,next)
  assert.deepEqual(plain(merged),{0:[stock,custom,row(4)],2:[sig],3:[custom]})
  assert.equal(JSON.stringify([before,latest,next]),input)
  assert.deepEqual(plain(mergeBodyLooks(before,merged,next)),plain(merged))
  assert.deepEqual(plain(mergeBodyLooks(before,{},{})),{})
  assert.deepEqual(plain(mergeBodyLooks(before,{0:[sig,stock]},before)),{0:[sig,stock]})
})

test('concurrent row, removal, label, and capacity conflicts fail without partial writes',()=>{
  const a={0:[stock]},different={...stock,name:'Changed'}
  assert.equal(mergeBodyLooks(a,{0:[different]},{}),null)
  assert.equal(mergeBodyLooks(a,{}, {0:[different]}),null)
  assert.equal(mergeBodyLooks({},a,{0:[different]}),null)
  assert.equal(mergeBodyLooks({},a,{0:[{...sig,name:'  FACTORY  '}]}),null)
  assert.deepEqual(plain(mergeBodyLooks(a,a,{})),{})
  assert.deepEqual(plain(mergeBodyLooks(a,{0:[sig]},{})),{0:[sig]})
  const five={0:[1,2,3,4,5].map(n=>row(n))}
  const latest={0:[...five[0],row(6)],1:[sig]},latestBytes=JSON.stringify(latest)
  assert.equal(mergeBodyLooks(five,latest,{0:[...five[0],row(7)],1:[custom]}),null)
  assert.equal(JSON.stringify(latest),latestBytes)
})
