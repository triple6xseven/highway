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
