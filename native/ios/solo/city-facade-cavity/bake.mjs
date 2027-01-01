// Run exact source asphaltRelief over the exact existing native rough atlas.
// This extracts only the authored pure bake function; no Three/WebGL, browser,
// remote assets, fallback procedural substitutes or gameplay state.
import fs from 'node:fs'; import crypto from 'node:crypto';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const [source,grain,out]=process.argv.slice(2),src=fs.readFileSync(source),raw=fs.readFileSync(grain);
if(sha(src)!=='7a9fd2db9db0a2319942fba53476aca9f16f7b065cebbfb0973dd892c3630451'||sha(raw)!=='23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3'||raw.length!==512*512*4)throw new Error('original source or native rough changed');
const begin='export function asphaltRelief(grain){';const s=src.toString();if(s.split(begin).length!==2)throw new Error('source hook drift');
const core=s.slice(s.indexOf(begin)).replace('export function','function');
const bake=new Function('texture',core+'\nreturn asphaltRelief')((data,n)=>({image:{data,width:n,height:n}}));
const map=bake({image:{data:raw,width:512,height:512}}).image;
if(map.width!==128||map.height!==128||map.data.length!==65536)throw new Error('unexpected exact source atlas');
const bytes=Buffer.from(map.data);fs.writeFileSync(out,bytes,{flag:'wx'});
const stats=[];for(let i=0;i<4;i++){let min=255,max=0,sum=0;for(let j=i;j<bytes.length;j+=4){min=Math.min(min,bytes[j]);max=Math.max(max,bytes[j]);sum+=bytes[j]}stats.push({min,max,mean:sum/16384});}
console.log(JSON.stringify({exactOriginalBake:true,originalJS:sha(src),originalGrain:sha(raw),packed:sha(bytes),bytes:bytes.length,mipPayloadBytes:87380,channels:stats}));
