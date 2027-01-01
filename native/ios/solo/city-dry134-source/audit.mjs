import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const [source,northDir,southDir,resources]=process.argv.slice(2);
const digest=b=>createHash('sha256').update(b).digest('hex');
const readPinned=(p,sha)=>{let b=fs.readFileSync(p);assert.equal(digest(b),sha,p);return b};
const old48=JSON.parse(readPinned(path.join(resources,'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'),'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'));
const ninetyOne=JSON.parse(readPinned(path.join(resources,'CityHeliosPhysicalAssetsX44/terrain-observed-91.json'),'11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a'));
const old=new Set(old48.tiles.map(t=>t.id)), known=new Set(ninetyOne.tiles.map(t=>t.id));
assert.equal(old.size,48);assert.equal(known.size,91);
const atlasFile=path.resolve(source,'src/city/atlas.js');
readPinned(atlasFile,'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2');
const {reefBoundary,oceanDepth,districtName,region,wrap}=await import(pathToFileURL(atlasFile).href);
for(const [leaf,pin]of Object.entries({'keep-plan.js':'b9052ebd24ed12f00ddd2c6660ca03095337968de7b9f59397cc51258ab12048','keep.js':'6cb9f655b2f29b45fd41f0ac962fe9572a99a0b7fa0068c67ca8cab6de4b6ebe','reef-boundary.js':'e59c0facef49e22603639fc73425b6fd1acfb95329752f700d249e285a71fb24','tide.js':'bebb1aad79f1aea4f6b4dbc32fbf60afedeb3de725acca163c8302bf471e3e5f'}))readPinned(path.resolve(source,'src/city',leaf),pin);
const {keep}=await import(pathToFileURL(path.resolve(source,'src/city/keep-plan.js')).href);
const keepRadius=Math.min(546,305.76*1.23);
const keepRange=r=>keep.filter(s=>Math.hypot(wrap(s.x-r.state.x),wrap(s.z-r.state.z))<=keepRadius);
const keepAura=r=>Math.abs(wrap(480-r.state.x))<244&&Math.abs(wrap(480-r.state.z))<379;

const facade=JSON.parse(readPinned(path.join(resources,'CityPopulationAssetsV1/Buildings/buildings.v1.json'),'a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7'));
const extra=JSON.parse(readPinned(path.join(resources,'CityAsterionFacadePrior/SupplementReceipt.v1.json'),'9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226'));
const astr=JSON.parse(readPinned(path.join(resources,'CityAsterionFacades/AsterionFacadeReceipt.json'),'1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c'));
const packed=new Set([...facade.rows.filter(r=>r.packed).map(r=>r.id),...extra.records.map(r=>r.id),...astr.records.map(r=>r.id)]);
assert.equal(packed.size,177);
const srcPins={'north-spine':'d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914','east-glassline':'5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b','west-lateral':'6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb','west-bridge':'b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4','orrery-outer':'491c97b2332325f55bcb7e498244c11435478f435fdef7d287c56bfb6060638c','tape-inner':'27b7911b4f2ec7a3efd75cbf142fb0219da96b7285081e9ff6dbef23b99ae44a','tape-south':'7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499','basilica-west':'286908bb2acac3c28ebf812758bdc5cdb01b89e036d54a5b393ce49dfe53c081','basilica-middle':'c8f582209828cadf7bca5da94272406d85980ba33bef71cfb642f8373baec887','basilica-east':'3ff4e91eb31a0ecfe0a41dfda2b7b1f0fbfdb44256adeab5d77e4c29d053c16c'};
const point=(i,r)=>({tick:i+1,owner:r.state.owner,x:r.state.x,y:r.state.y,z:r.state.z,s:r.state.s,district:r.state.district,region:region(r.state.x,r.state.z),reefSDF:reefBoundary(r.state.x,r.state.z),depth:oceanDepth(r.state.x,r.state.z),required:r.sourceFootprint,missing:r.sourceFootprint.filter(id=>!old.has(id))});
const first=(rows,pred)=>{const i=rows.findIndex(pred);return i<0?null:point(i,rows[i])};
const last=(rows,i)=>i>0?point(i-1,rows[i-1]):null;
const sorted=s=>[...s].sort((a,b)=>a-b);
const range=(rows,start,end)=>{
 const selected=rows.slice(start,end),centers=new Set(),halo=new Set(),newCenterStarts={},newOwnerFirst={},newCenters91=new Set(),newHalo91=new Set();
 for(const [j,r]of selected.entries()){const id=r.state.owner,t=start+j+1;if(!old.has(id)){centers.add(id);newCenterStarts[id]??=t};if(!known.has(id))newCenters91.add(id);
 for(const id of r.sourceFootprint){if(!old.has(id)){halo.add(id);newOwnerFirst[id]??=t}if(!known.has(id))newHalo91.add(id)}}
 return {firstTick:start+1,lastTick:end,ticks:Math.max(0,end-start),newCenters:sorted(centers),newFootprint:sorted(halo),newCenterStarts,newOwnerFirst,newCenters91:sorted(newCenters91),newHalo91:sorted(newHalo91),first:selected.length?point(start,selected[0]):null,last:selected.length?point(end-1,selected.at(-1)):null,
   mileage:selected.length?selected.at(-1).state.s-(start?rows[start-1].state.s:0):0};
};
// Conservative geometry prerequisite only. This is the exact current
// radius/district traversal and player sphere gate before real frustum
// tests. No guessed camera or "actually visible" claim.
function facadeCandidates(row) {
 const {x,z}=row.state,reach=305.76,r=Math.ceil((reach+facade.margin)/120+.5),end=Math.min(r+1,18-r),cx=Math.floor((x+1080)/120),cz=Math.floor((z+1080)/120),mod=n=>(n%18+18)%18,out=[];
 for(let j=-r;j<end;j++) for(let i=-r;i<end;i++) {
  const id=mod(cz+j)*18+mod(cx+i),t=facade.rows[id],s=t.sphere,tx=2160*Math.floor((x-t.x)/2160+.5),tz=2160*Math.floor((z-t.z)/2160+.5),dx=tx+s[0]-x,dz=tz+s[2]-z,limit=reach+s[3]+13;
  if(dx*dx+dz*dz<limit*limit&&t.indices>0)out.push(id);
 }return out;
}
const receipts=[];
for(const [label,pin] of Object.entries(srcPins)) {
 const dir=['north-spine','east-glassline','west-lateral','west-bridge'].includes(label)?northDir:southDir;
 const d=JSON.parse(readPinned(path.join(dir,label+'.json'),pin)),rows=d.rows;
 assert.equal(d.label,label);assert.equal(d.ticks,rows.length);
 const oldBoundary=first(rows,r=>r.sourceFootprint.some(id=>!old.has(id)));
 const oldCenter=first(rows,r=>!old.has(r.state.owner));
 const firstDepth=first(rows,r=>oceanDepth(r.state.x,r.state.z)>0);
 const firstWall=first(rows,r=>Math.abs(reefBoundary(r.state.x,r.state.z))<182);
 const firstShoal=first(rows,r=>oceanDepth(r.state.x,r.state.z)>.002);
 const firstTide=first(rows,r=>oceanDepth(r.state.x,r.state.z)>.003);
 const firstKeepNear=first(rows,r=>Math.abs(wrap(480-r.state.x))<Math.min(546,305.76*1.23)+201&&Math.abs(wrap(480-r.state.z))<Math.min(546,305.76*1.23)+284);
 const firstKeepAura=first(rows,r=>Math.abs(wrap(480-r.state.x))<244&&Math.abs(wrap(480-r.state.z))<379);
 const firstKeepSitePotential=first(rows,r=>keepRange(r).length>0);
 const start=oldBoundary?oldBoundary.tick:rows.length; // post-footprint row => actual NEXT Stage admission
 const firstKeepExtension=first(rows,(r,i)=>i>=start&&(keepRange(r).length>0||keepAura(r)));
 // prior selected48 may itself have source site candidates; don't claim
 // old visual parity. Exclude new unqualified keep potential on extension.
 const strictEnd=Math.min(firstDepth?.tick??Infinity,firstWall?.tick??Infinity,firstKeepExtension?.tick??Infinity,rows.length+1)-1;
 const reefOnlyEnd=Math.min(firstDepth?.tick??Infinity,firstWall?.tick??Infinity,rows.length+1)-1;
 const dryEnd=Math.min(firstDepth?.tick??Infinity,rows.length+1)-1;
 const actualRefusal=d.old48Refusal??d.old91Refusal; assert.equal(actualRefusal.tick,oldBoundary.tick+1); assert.deepEqual(actualRefusal.missing,oldBoundary.missing);
 const strict=range(rows,start,Math.max(start,strictEnd)),dry=range(rows,start,Math.max(start,dryEnd)),wallFree=range(rows,start,Math.max(start,reefOnlyEnd));
 const potential=new Set(),firstMissing={},extensionPotential=new Set();
 for(let i=0;i<reefOnlyEnd;i++)for(const id of facadeCandidates(rows[i])){
   if(!packed.has(id)){potential.add(id);firstMissing[id]??=i+1;if(i>=start)extensionPotential.add(id)}
 }
 const ix=reefOnlyEnd>start?reefOnlyEnd-1:-1;
 const tailPotential=ix>=0?facadeCandidates(rows[ix]).filter(id=>!packed.has(id)):[];
 receipts.push({label,sha256:pin,ticks:rows.length,oldBoundary,oldCenter,firstDepth,firstWall,firstShoal,firstTide,firstKeepNear,firstKeepAura,firstKeepSitePotential,firstKeepExtension,actualOldRefusal:actualRefusal,strictDryNoCinematic:strict,dryNoWall:wallFree,dryOnlyWithWallPotential:dry,lastBeforeWall:last(rows,reefOnlyEnd),lastBeforeDepth:last(rows,dryEnd),potentialFacadeMissing:sorted(potential),extensionMissing:sorted(extensionPotential),firstPotentialFacadeMissing:firstMissing,tailPotentialMissing:sorted(tailPotential)});
}
const summary={sourceRevision:old48.sourceRevision,sourceTree:old48.sourceTree,sourceNoTravel:true,sourceTapePins:srcPins,existing48Owners:sorted(old),existingPackedFacadeOwners:sorted(packed),notes:['dryNoWall also excludes all raw abyss and pressure barrier, but no full camera/scene proof','strict excludes actual source aura or any authored keep site within pre-frustum radius during new extension; old prefix is not a full scene proof','potentialFacadeMissing is exact sphere broad phase, not actual selected GPU row or visibility','no product changes'],receipts};
fs.writeFileSync('DryRouteLedger.generated.json',JSON.stringify(summary,null,2)+'\n');
for(const r of receipts){console.log(r.label,'OLD',r.oldBoundary?.tick,r.oldCenter?.tick,'wall',r.firstWall?.tick,r.firstWall?.owner,'depth',r.firstDepth?.tick,'keep coarse/site/aura/extension',r.firstKeepNear?.tick,r.firstKeepSitePotential?.tick,r.firstKeepAura?.tick,r.firstKeepExtension?.tick,'strict',r.strictDryNoCinematic.ticks,r.strictDryNoCinematic.newCenters,r.strictDryNoCinematic.newFootprint,'dry-no-wall',r.dryNoWall.ticks,r.dryNoWall.newCenters,r.dryNoWall.newFootprint,'dry-only',r.dryOnlyWithWallPotential.ticks,r.dryOnlyWithWallPotential.newCenters,r.dryOnlyWithWallPotential.newFootprint,'missing-facades',r.extensionMissing,'tail',r.tailPotentialMissing)}
console.log('DRY_LEDGER_SHA',digest(fs.readFileSync('DryRouteLedger.generated.json')));
