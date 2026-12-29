import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {saveSetup,renameSetup,deleteSetup,loadSetup,setupError,mergeSetupBooks} from '../../../../../../src/garage-setups.js';
import {selectPreset,tuneCustom,tuneParts,tuneAdvanced,profiles} from '../../../../../../src/physics/profiles.js';
for(const [file,hash] of Object.entries({
  'garage-setups.js':'bb541698712ba4f36b0b8f77199fce75621dbf8978b0577291852d5b6a500eac',
  'garage-setup-library.js':'c8ab162f09937ec44ade1aedc7d3e9cae7d08e369d7f2dab6f7ed77c7b070f67'
})) assert.equal(createHash('sha256').update(readFileSync(new URL('../../../../../../src/'+file,import.meta.url))).digest('hex'),hash);
const stock=selectPreset(null,'street'), cars=[];
for(let car=0; car<profiles.length; car++) {
  let tuning=tuneAdvanced(tuneParts(tuneCustom(stock,{diff:car%25-12,lock:car%9-4}),{engine:car%4,compound:'sport'}),{rackSpeed:car%21-10,gear3:3});
  if(car===31) tuning=selectPreset(tuning,'zxc-raw',car);
  const saved={},before=structuredClone(saved.garageSetups ?? {});
  const x=saveSetup(saved,car,'  Café   Ｘ  ',tuning);
  assert(x);assert.equal(x.name,'Café Ｘ'); assert.equal(setupError(saved,car,'cafe\u0301 x'),'duplicate');
  const second=saveSetup(saved,car,'ΣΟΣ',stock); assert(second);
  assert.equal(setupError(saved,car,'σος'),'duplicate');
  const initial=structuredClone(saved.garageSetups);
  const r=renameSetup(saved,car,x.id,'  👀\uFEFF pass  '); assert.equal(x.id,r.id);
  const after=structuredClone(saved.garageSetups);
  const concurrent={garageSetups:structuredClone(initial)};
  deleteSetup(concurrent,car,second.id);
  const merged=mergeSetupBooks(concurrent.garageSetups,initial,after);
  assert.deepEqual(Object.keys(merged[car]),[x.id]);assert.deepEqual(merged[car][x.id].tuning,loadSetup(saved,car,x.id));
  const names=['','\nraw','A\u2066B','x'.repeat(25),'\u00a0','x'.repeat(101),'Bend   run','👀'.repeat(24),'👀'.repeat(25),'__proto__'];
  cars.push({car,name:x.name,renamed:r.name,tuning:x.tuning,nameCases:names.map(label=>({label,accepted:setupError(saved,car,label)===''}))});
}
assert.equal(cars.length,33);writeFileSync(process.argv[2],JSON.stringify(cars));
console.log('ORIGINAL_SETUP_SHELF_JS_PASS cars='+cars.length+' nameCases='+cars.length*10+' disjointMerges='+cars.length);
