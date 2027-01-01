import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
export async function contract(root){
 const commitments={
  'src/lan.js':'5a044ab6df592d8e1cf4c3359b16cb14eac701c6',
  'src/link/route-peer.js':'7f629e72617f526adff621b85b804822174120d4',
  'src/online.js':'0e3b4432d379ab3ac39fee8a03e64cdf24dc4a7a',
  'src/party.js':'3fa03900891dda102195e3a18a48e7ac322c817b',
  'src/duel.js':'98f73bd04381d4571830f58a705db6c8a6a2baec',
  'src/open-ride.js':'963031af05c9befa220f0bae59fbdcdf7448e4be',
  'src/physics/version.js':'5aa85b9e7083ef6719b56ea30bc82265de2f9ea7',
  'src/city/session.js':'ceed5c549c320066516068e4bc57d0f21bb3a5b0',
  'src/city/record-format.js':'0f6597278d398689caea2cd067792154d62037ea',
  'src/online-pause.js':'67002b997e6ef14863c49edc00e183fedf047503',
  'src/conditions.js':'c1da34ef3402f87200b43eb392c81aaddc8f543a',
  'src/records.js':'c706a2bd9d95fcdd9eac1b34faba6c8b683d8cdc'
 }
 const read=n=>readFileSync(root+'/'+n,'utf8')
 for(const [name,blob] of Object.entries(commitments)){
  const b=readFileSync(root+'/'+name)
  assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob)
 }
 const imp=n=>import(pathToFileURL(root+'/'+n))
 const {ruleset}=await imp('src/physics/version.js'),{profiles}=await imp('src/physics/profiles.js')
 const {pauseVersion}=await imp('src/online-pause.js'),{weatherVersion,skies}=await imp('src/conditions.js')
 const {cityVersion}=await imp('src/city/record-format.js')
 const {openVersion,openCard,sameRide}=await imp('src/open-ride.js')
 const {isSharedPass,tougeVersion}=await imp('src/mountain-contract.js')
 const cityWorldRevision=Number(read('src/city/session.js').match(/^const cityWorldRevision=(\d+)/m)[1])
 const city='cg'+cityVersion+'-a'+cityWorldRevision,drive='drive2-'+ruleset
 const compat=[pauseVersion,drive,weatherVersion,city].join('/')
 const duel=read('src/duel.js')
 // Execute the unmodified pure original matchRules body and its exact pure
 // helper declarations without importing Garage/DOM-dependent renderer code.
 const helpers=['mountainMode','freeHandling','driveOptions'].map(n=>duel.match(new RegExp('^export const '+n+'=[^\\n]+','m'))[0].replace('export ','')).join('\n')
 const fn=duel.slice(duel.indexOf('export function matchRules('),duel.indexOf('\nexport const number')).replace('export ','')
 const normalize=new Function('isSharedPass','skies',helpers+'\n'+fn+'\nreturn matchRules')(isSharedPass,skies)
 const rules=normalize({length:-5,physics:'sport',weather:'clear'})
 assert.deepEqual(rules,{abyss:false,lives:1,traffic:false,length:-5,physics:'sport',collisions:true})
 assert.equal(profiles.length,33)
 const host={nick:'Host',hero:1,variant:31,paint:1,rim:1,stripe:false}
 const preview={driver:host,rules,openRide:openVersion,rideId:42,compat}
 assert(openCard(preview)&&sameRide({...preview,size:1,max:2},rules))
 const profile={type:'profile',pause:pauseVersion,sky:weatherVersion,city,drive,tandem:'t3-'+tougeVersion+'-'+ruleset,descent:'d5-'+tougeVersion+'-'+ruleset,fleet:profiles.length,arcade:true,friends:true,driverId:'a'.repeat(32),data:host}
 const rule={type:'rules',data:rules,revision:0}
 return {preview,profile,rule,compat}
}
if(process.argv[2]&&process.argv[3]==='--print'){
 const c=await contract(process.argv[2])
 console.log('ORIGINAL_OPEN_CITY_CONTRACT_PASS '+JSON.stringify(c))
}
