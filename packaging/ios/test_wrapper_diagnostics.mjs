import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const script=readFileSync(new URL('./WrapperDiagnosticSample.js',import.meta.url),'utf8');
const local={protocol:'capacitor:',host:'localhost',port:'',username:'',password:''};
function probe(report, options={}){
  let calls=0;
  const context={location:local,document:{hidden:false},window:{highwayReport:report&&(()=>{calls++;return report()})},performance:{now:()=>30},...options};
  const result=JSON.parse(JSON.stringify(vm.runInNewContext(script,context)));
  return {result,calls};
}
const fixture={phase:'drive',timingSamples:180,lost:false,fps:120,callbackFps:120,frameMs:{p50:8.33,p95:16.67,p99:240,max:1500},simulationAndGameMs:{p95:4.22},renderSubmissionMs:{p95:7.09},gpuMs:null,draws:127,triangles:19000,resolution:[1792,828],loadLevel:1,targetFps:120};
test('real report counter projection and units, no private fields',()=>{
  const {result:r,calls}=probe(()=>({...fixture,peer:'secret',networkPath:'https://private/path?q=key',city:{discovered:['secret']},radio:{url:'secret'},coDrivers:[{nick:'secret'}]}));
  assert.equal(calls,1);assert.equal(r.frameP95,1667);assert.equal(r.frameMax,150000);assert.equal(r.fps100,12000);assert.equal(r.callbacks100,12000);assert.equal(r.gpuP95,null);assert.equal(r.phase,'drive');
  assert.ok(!JSON.stringify(r).includes('secret'));assert.equal(Object.keys(r).length,20);
});
test('skip wrong origin including alternate port and credentials, hidden and startup',()=>{
  for(const location of [{...local,host:'localhost.evil'}, {...local,protocol:'https:'}, {...local,port:'444'}, {...local,username:'owner'}]){
    const o=probe(()=>fixture,{location});assert.deepEqual(o.result,{status:'wrongOrigin'});assert.equal(o.calls,0);
  }
  assert.deepEqual(probe(()=>fixture,{document:{hidden:true}}),{result:{status:'hidden'},calls:0});
  assert.deepEqual(probe(null),{result:{status:'starting'},calls:0});
});
test('parked data, malformed values, exceptions, zero samples and unknown phase',()=>{
  const p=probe(()=>({...fixture,phase:'pause'})).result;
  assert.equal(p.timings,null);assert.equal(p.frameMax,null);assert.equal(p.fps100,null);
  const d=probe(()=>({...fixture,fps:Infinity,callbackFps:'token',draws:-1,resolution:[NaN,999999],frameMs:{p95:Infinity},gpuMs:{p95:-2}})).result;
  assert.equal(d.fps100,null);assert.equal(d.callbacks100,null);assert.equal(d.draws,null);assert.equal(d.width,null);assert.equal(d.height,null);assert.equal(d.frameP95,null);assert.equal(d.gpuP95,null);
  assert.deepEqual(probe(()=>{throw Error('private-url token')}).result,{status:'reportError'});
  assert.equal(probe(()=>({...fixture,phase:'private-token'})).result.phase,'other');
  assert.equal(probe(()=>({...fixture,timingSamples:0})).result.frameP95,null);
});

const failureScript=readFileSync(new URL('./WrapperStartupFailureEvidence.js',import.meta.url),'utf8');
test('caught startup error has fixed category + bounded exact local frame, no raw strings and original console intact',()=>{
  const state={},listeners=new Map(),calls=[];
  const consoleFixture={error:function(...args){calls.push([this,args]);return 47}};
  const original=consoleFixture.error;
  vm.runInNewContext(failureScript,{state,console:consoleFixture,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}});
  const value={name:'Error',message:'Error creating WebGL context. https://private.test/?token=secret',stack:'f@capacitor://localhost/assets/three-B1A8aE1Z.js:1:12345\ng@https://private.test/assets/index-ABC.js:50:30\nprivate-secret'};
  assert.equal(consoleFixture.error(value),47);assert.equal(calls.length,1);assert.equal(calls[0][0],consoleFixture);assert.equal(calls[0][1][0],value);
  const first=JSON.parse(JSON.stringify(state.startupEvidence.recent[0]));
  assert.deepEqual(first,{category:'context-creation',type:'Error',frames:[{module:'three',line:1,column:12345}]});
  assert.ok(!JSON.stringify(state.startupEvidence).includes('secret'));assert.equal(state.startupEvidence.consoleHookInstalled,true);
  for(let i=0;i<20;i++) consoleFixture.error({name:'private-name',message:'private text',stack:'https://remote.test/assets/index-C.js:5:6'});
  assert.equal(state.startupEvidence.recent.length,8);assert.equal(state.startupEvidence.consoleErrors,21);
  assert.deepEqual(JSON.parse(JSON.stringify(state.startupEvidence.recent.at(-1))),{category:'unknown',type:'other',frames:[]});
  listeners.get('webglcontextcreationerror')({target:{id:'probe'}});listeners.get('webglcontextcreationerror')({target:{id:'canvas'}});
  listeners.get('webglcontextlost')({target:{id:'canvas'}});
  assert.equal(state.startupEvidence.contextCreationErrors,1);assert.equal(state.startupEvidence.contextLosses,1);
  state.finishStartupEvidence();assert.equal(consoleFixture.error,original);assert.equal(listeners.size,0);assert.equal(state.startupEvidence.consoleHookActiveAtStop,true);
  consoleFixture.error('private text after ready');assert.equal(state.startupEvidence.consoleErrors,21);
});
test('unknown exception getters cannot disrupt original console',()=>{
  const state={},consoleFixture={error:()=>123};
  vm.runInNewContext(failureScript,{state,console:consoleFixture,addEventListener(){},removeEventListener(){}});
  const exotic={get name(){throw Error('private')},get type(){throw Error('private')}};
  assert.equal(consoleFixture.error(exotic),123);
  assert.ok(!JSON.stringify(state.startupEvidence).includes('private'));
});

test('smoke distinguishes initial about:blank from genuine nonlocal documents without raw URL',()=>{
  const swift=readFileSync(new URL('./SimulatorSmoke.swift',import.meta.url),'utf8');
  const body=swift.match(/private static let readState = #"""\n([\s\S]*?)\n    """#/)[1];
  const read=location=>JSON.parse(vm.runInNewContext(body,{location}));
  assert.deepEqual(read({protocol:'about:',pathname:'blank',search:'',hash:'',host:''}),{originState:'initial-blank'});
  for(const origin of [
    {protocol:'https:',host:'localhost'},
    {protocol:'capacitor:',host:'localhost.evil'},
    {protocol:'capacitor:',host:'localhost:444',port:'444'},
    {protocol:'capacitor:',host:'localhost',username:'private'},
    {protocol:'about:',pathname:'blank',search:'?private',hash:''},
    {protocol:'about:',pathname:'srcdoc',search:'',hash:''}
  ]) {
    const r=read(origin); assert.deepEqual(r,{originMismatch:true,originState:'foreign-document'});assert.ok(!JSON.stringify(r).includes('private'));
  }
});
