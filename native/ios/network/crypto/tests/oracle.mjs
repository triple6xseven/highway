import fs from 'node:fs';
import {lanScope} from '../../../../../src/lan-route.js';
const source=fs.readFileSync(new URL('../../../../../src/link/bridge.js',import.meta.url),'utf8');
// Test-only export of the exact internal browser class, not a second crypto implementation.
const {Channel}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {Channel};\n').toString('base64'));
const profiles=[{a:'g0123456789abcdef01234567',b:'r3',group:' ZXC88 ',world:true},{a:'p0123456789abcdef',b:'p1123456789abcdef',group:'HOME42',world:false}];
const result=[];
for(const f of profiles){
 const scope=await lanScope(f.group,undefined,f.world),key='7'.repeat(24);
 const parent=wire=>({scope,wire,label:'test-only',expand:id=>id,channels:new Map(),writes:[],post(c,op,payload){this.writes.push({op,payload})}});
 const pa=parent(f.a),pb=parent(f.b);
 const a=new Channel(pa,f.b,key,true),b=new Channel(pb,f.a,key,false);
 const ea=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
 const eb=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
 a.pair=Promise.resolve(ea);b.pair=Promise.resolve(eb);
 const privateA=Buffer.from((await crypto.subtle.exportKey('jwk',ea.privateKey)).d,'base64url').toString('base64');
 const privateB=Buffer.from((await crypto.subtle.exportKey('jwk',eb.privateKey)).d,'base64url').toString('base64');
 await a.hello();const hi=pa.writes.shift().payload;
 b.accept('hi',hi);await b.incoming;const ack=pb.writes.shift().payload;
 a.accept('ack',ack);await a.incoming;
 if(!a.open||!b.open)throw Error('original handshake failed');
 const messages=['{"type":"ping","time":7}','Привет 高速道路 🌇','\ufeff\ufefftwo BOM','界'.repeat(8192),'😀'.repeat(4096),''];
 const packets=[];
 for(const text of messages){
   let got;a.on('data',v=>got=v);
   b.send(text);await b.queue;
   const fromB=pb.writes.shift().payload;a.accept('data',fromB);await a.incoming;
   const clearB=got;
   let gotA;b.on('data',v=>gotA=v);a.send(text);await a.queue;
   const fromA=pa.writes.shift().payload;b.accept('data',fromA);await b.incoming;
   if(gotA!==clearB||gotA!==text.replace(/^\ufeff/,''))throw Error('source packet mismatch');
   packets.push({text,clear:gotA,fromA,fromB});
 }
 result.push({...f,id:scope.id,tag:scope.tag,key,privateA,privateB,hi,ack,packets});
 a.close(true);b.close(true);
}
fs.writeFileSync(process.argv[2],JSON.stringify(result));
console.log('ORIGINAL_CHANNEL_WEBCRYPTO_PASS',result.length,'directions',result.length*2,'packets',result.reduce((a,b)=>a+b.packets.length*2,0));
