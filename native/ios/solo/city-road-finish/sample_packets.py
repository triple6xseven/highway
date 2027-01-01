#!/usr/bin/env python3
"""CPU material-term samples on actual selected Stage terrain triangles.
Not a GPU rasterizer, not a Metal/visual-performance receipt. The source
material is evaluated at visible projected triangle interiors and existing
mip-filtered texture samples; only the two altered pre-emission terms are
compared. Mac/phone exact full-frame proof remains separate.
"""
from pathlib import Path
import hashlib,json,math,sys
import numpy as np
from PIL import Image,ImageDraw
root,log,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
ctx=root/'CityComposedVisualAssetsV1/CityTerrainVisualContextV1';asset=root/'CityComposedVisualAssetsV1/CityPracticeAssets'
raw=(ctx/'TerrainVisualContextManifest.json').read_bytes();assert sha(raw)=='72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4';manifest=json.loads(raw)
def checked(path,digest):
 b=path.read_bytes();assert sha(b)==digest,(path,sha(b),digest);return b
files={r['name']:checked(ctx/r['name'],r['sha256']) for r in manifest['files']};rows=manifest['templates']
vertices=np.frombuffer(files['TerrainLODVertices.bin'],dtype='<f4').reshape(-1,3).astype(float);indices=np.frombuffer(files['TerrainLODIndices.bin'],dtype='<u2');height=np.frombuffer(files['HeightField.r32f'],dtype='<f4').reshape(720,720)
texs={r['id']:r for r in manifest['material']['textures']};rough=np.frombuffer(checked(asset/'textures/rough.bin',texs['rough']['sha256']),np.uint8).reshape(512,512,4);assert texs['rough']['sha256']=='23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3';bend=np.frombuffer(checked(asset/'textures/bendField.bin',texs['bendField']['sha256']),dtype='<f4');assert len(bend)==720
# GPU mip generation rounding is platform-dependent; this conventional
# box average / UNORM round is a labelled CPU filtering approximation.
mips=[rough[:,:,:3]]
while mips[-1].shape[0]>1:
 a=mips[-1].astype(float);mips.append(np.rint(a.reshape(a.shape[0]//2,2,a.shape[1]//2,2,3).mean(axis=(1,3))).astype(np.uint8))
sourceLog=log.read_text();assert 'ASHLEY_CITY_SCOPE41_STAGE_HOST_PASS realInput=true realSourcePackets=true map41=true defaultOrbital=true recover=true prior39SourceAlreadyQualified=true noFakeDrawable=true physicalDevice=false'in sourceLog
packets=[json.loads(line[len('ROAD_SOURCE_PACKET '):]) for line in sourceLog.splitlines() if line.startswith('ROAD_SOURCE_PACKET ')];assert len(packets)==97 and packets[0]['tick']==0 and packets[-1]['tick']==10134 and packets[0]['owner']==189 and packets[-1]['owner']==115
assert all(b['tick']>a['tick'] for a,b in zip(packets,packets[1:])) and all(len(p['material'])==16 and p['extent']==[986,455] and p['batches'] for p in packets)
# Actual triangle indices: deterministic low-discrepancy barycentrics, count
# proportional to source triangle area (one sample per ~1.5 m², bounded).
# Interpolate only inside triangles emitted by the actual draw packet.
templates=[]
for t in rows:
 v=vertices[t['vertexOffsetBytes']//12:t['vertexOffsetBytes']//12+t['vertexCount']];ii=indices[t['indexOffsetBytes']//2:t['indexOffsetBytes']//2+t['indexCount']].astype(int).reshape(-1,3);q=v[ii][:,:,[0,2]];d=q[:,1:]-q[:,0:1];det=d[:,0,0]*d[:,1,1]-d[:,0,1]*d[:,1,0];assert all(abs(det)>0)
 inv=np.linalg.inv(d);area=np.abs(det)*.5;counts=np.clip(np.ceil(area/1.5).astype(int),3,1200)
 sampleTriangles=[];weights=[]
 for i,n in enumerate(counts):
  u=(np.arange(n)+.5)/n;z=np.mod((np.arange(n)+.5)*.6180339887498949+.237,1);flip=u+z>1;u=np.where(flip,1-u,u);z=np.where(flip,1-z,z);w=np.column_stack([1-u-z,u,z]);assert (w>=0).all() and np.allclose(w.sum(1),1);sampleTriangles.extend([i]*n);weights.append(w)
 ts=np.array(sampleTriangles,dtype=int);w=np.concatenate(weights);templates.append((v,ii,inv,ts,w))

def unorm_bilinear(image,uv):
 n=image.shape[0];p=np.mod(uv,1)*n-.5;base=np.floor(p).astype(int);r=p-base;x,z=base[:,0],base[:,1];u=r[:,0:1];v=r[:,1:2]
 return ((1-u)*(1-v)*image[z%n,x%n]+u*(1-v)*image[z%n,(x+1)%n]+(1-u)*v*image[(z+1)%n,x%n]+u*v*image[(z+1)%n,(x+1)%n])/255.
def filtered(uv,lod):
 lod=np.clip(lod,0,len(mips)-1);base=np.floor(lod).astype(int);mix=lod-base;ans=np.empty((len(uv),3))
 for b in np.unique(base):
  at=np.flatnonzero(base==b);x=unorm_bilinear(mips[b],uv[at]);y=unorm_bilinear(mips[min(b+1,len(mips)-1)],uv[at]);ans[at]=x+(y-x)*mix[at,None]
 return ans

def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def wrap(x):return np.mod(x+1080,2160)-1080

def material(q,shift,has,m,dx,dz):
 # Exact source geographic classification from original MSL, using actual
 # selected triangle-interpolated lane bend and district-finish flag.
 x,z=q[:,0],q[:,2];p=q[:,[0,2]].copy();phase=np.mod(p[:,0]+1080+480,2160)-1080;lane=np.abs(np.mod(p+60,120)-60);special=np.abs(phase)<180;first=np.abs(phase-shift);other=np.abs(np.abs(phase)-120);lane[:,0]=np.where(special,np.minimum(first,other),lane[:,0]);p[:,0]=np.where(special&(first<other),p[:,0]-shift,p[:,0]);a=lane.min(1);local=wrap(q[:,[0,2]]);cathedral=wrap(q[:,[0,2]]-480);focus=np.linalg.norm(local,axis=1);radius=np.linalg.norm(cathedral,axis=1);plaza=np.where(has,1-smooth(72,73,focus),0);orbit=np.where(has,1-smooth(135,136,radius),0);track=np.where(has,(1-smooth(19,19.43,np.abs(phase)))*(1-smooth(197,247,np.abs(local[:,1]))),0);yard=np.maximum(np.maximum(plaza,orbit),track);path=np.abs(cathedral[:,0]);court=np.where(has,(1-smooth(153,218,path))*(1-smooth(213,249,np.abs(cathedral[:,1]))),0);suburb=(1-yard)*smooth(10.3,12.7,lane.max(1))
 dist=np.linalg.norm(q-m[0,:3],axis=1);glancing=1-np.clip((m[0,1]-q[:,1])/np.maximum(dist,.001),0,1);shine=glancing**3
 # Approximate pixel texture footprints from actual projection / triangle
 # plane Jacobian. Explicit mip-resident source atlas, no extra shader reads.
 rho=np.maximum(np.linalg.norm(dx*(512/30),axis=1),np.linalg.norm(dz*(512/30),axis=1));lod=np.log2(np.maximum(rho,1e-8));n=filtered(q[:,[0,2]]/30,lod)
 scale=np.array([512/80,512/160]);rhoWet=np.maximum(np.linalg.norm(dx*scale,axis=1),np.linalg.norm(dz*scale,axis=1));wet=filtered(q[:,[0,2]]/np.array([80,160])+np.array([.003*m[12,0],0]),np.log2(np.maximum(rhoWet,1e-8)))[:,1]
 assert m[14,0]==0, 'qualified Eco source only; full mirror terms deliberately not modeled'
 pools=.23+.24*n[:,2];fleck=n[:,0]-.47;submerged,abyss,rain,mirror=m[12,2],m[12,3],m[10,1],m[14,0]
 # Original two pre-emission diffuse/grazing sums. This deliberately does
 # not claim a final rendered pixel (later ink, emission, marks/fog etc.).
 base=np.array([.096,.071,.172])+(np.array([.025,.092,.146])-np.array([.096,.071,.172]))*submerged
 diffuse=base[None,:]+(.16*fleck+.13*wet+.04*n[:,1])[:,None];sheen=m[2,:3][None,:]*(shine*(.14+.49*pools+.13*wet))[:,None];before=diffuse+sheen
 dry=np.clip(1-4*max(submerged,abyss,rain),0,1);band=np.clip(1.5*np.minimum(a-.32,8.55-a),0,1)*np.clip(3*(np.abs(a-5)-.22),0,1);close=1-smooth(14,36,dist);mask=band*close*suburb*(1-court)*dry*dry*(3-2*dry)
 outside=(mirror>.5)|(dist>=36)|(a<=.32)|(a>=8.55)|(np.abs(a-5)<=.22)|(suburb<=0)|(court>=1)|(dry<=0);mask=np.where(outside,0,mask);assert np.all((mask>=0)&(mask<=1+1e-12))
 aggregate=.70*(n[:,0]-.49751612)+.30*(n[:,2]-.45068455);r=(n[:,1]-.49054625)+.50*(n[:,2]-.45068455);delta=.038*mask*aggregate;mult=1-mask*(.055+.42*r);after=before.copy();active=mask>0;after[active]=diffuse[active]+delta[active,None]+sheen[active]*mult[active,None]
 assert np.array_equal(before[~active].view(np.uint64),after[~active].view(np.uint64)), 'outside candidate classification must be bit identity in host term model'
 assert np.all((a[active]>.32)&(a[active]<8.55)&(np.abs(a[active]-5)>.22)&(dist[active]<36)&(suburb[active]>0)&(court[active]<1)), 'effective road classification'
 return dict(before=before,after=after,mask=mask,a=a,dist=dist,dry=dry,suburb=suburb,court=court,coords=q,lod=np.clip(lod,0,len(mips)-1),delta=delta,mult=mult,n=n,shade=sheen,wetness=float(submerged),sourceShine=shine,sourceWetLOD=np.clip(np.log2(np.maximum(rhoWet,1e-8)),0,len(mips)-1))

stats=[];total=excluded=activeCount=quantizedChanged=0;sumSq=0.;maximum=0.;allDiff=[];allMip=[];allMask=[];allA=[];allWet=[];best=None;packOwners=set();activeOwners=set();far=wetExcl=junction=centreMark=outer=0
for p in packets:
 m=np.asarray(p['material'],float);clip=np.asarray(p['clip'],float);eye=np.asarray(p['eye'],float);assert np.allclose(m[0,:3],eye,rtol=0,atol=2e-5);width,h=p['extent'];packOwners.add(p['owner']);qL=[];screenL=[];shiftL=[];hasL=[];dxL=[];dzL=[]
 for b in p['batches']:
  tile=b['bin']%4;tt=rows[tile];assert (b['vertexOffset'],b['indexOffset'],b['indexCount'],b['vertexCount'])==(tt['vertexOffsetBytes'],tt['indexOffsetBytes'],tt['indexCount'],tt['vertexCount']);v,ii,inv,ts,w=templates[tile]
  for orig in b['origins']:
   ox,oz=orig;ax=max(0,abs(ox-eye[0])-30);az=max(0,abs(oz-eye[2])-30)
   if ax*ax+az*az>95**2:continue
   vv=v.copy();vv[:,[0,2]]+=np.array([ox,oz]);ix=np.floor((vv[:,0]+1081.5)/3).astype(int)%720;iz=np.floor((vv[:,2]+1081.5)/3).astype(int)%720;vv[:,1]=height[iz,ix];bendV=bend[iz];tri=vv[ii];pts=np.einsum('ij,ijk->ik',w,tri[ts]);lc=np.column_stack([pts,np.ones(len(pts))])@clip;valid=(lc[:,3]>0)&np.all(np.abs(lc[:,:3])<=lc[:,3,None],axis=1)&(np.linalg.norm(pts-eye,axis=1)<95)
   if not np.any(valid):continue
   pts=pts[valid];lc=lc[valid];tsv=ts[valid];wv=w[valid];bShift=np.einsum('ij,ij->i',wv,bendV[ii][tsv]);central=wrap(np.array([ox,oz]));ct=central-480;temple=central[0]+480;has=((abs(central[0])<104 and abs(central[1])<104)or(abs(ct[0])<249 and abs(ct[1])<280)or(abs(temple)<50.43 and abs(central[1])<278));
   # dY/dX,dY/dZ of exact selected height triangle; compute actual clip
   # projection derivative for screen footprint then inverse Jacobian.
   g=np.einsum('ijk,ik->ij',inv,tri[:,1:,1]-tri[:,0:1,1])[tsv];cx=clip[0][None,:]+g[:,0,None]*clip[1][None,:];cz=clip[2][None,:]+g[:,1,None]*clip[1][None,:];dxyx=(cx[:,:2]*lc[:,3,None]-lc[:,:2]*cx[:,3,None])/lc[:,3,None]**2*np.array([width/2,-h/2]);dxyz=(cz[:,:2]*lc[:,3,None]-lc[:,:2]*cz[:,3,None])/lc[:,3,None]**2*np.array([width/2,-h/2]);det=dxyx[:,0]*dxyz[:,1]-dxyz[:,0]*dxyx[:,1];safe=np.abs(det)>1e-10
   if not np.any(safe):continue
   pts=pts[safe];lc=lc[safe];bShift=bShift[safe];dxyx=dxyx[safe];dxyz=dxyz[safe];det=det[safe];dx=np.column_stack([dxyz[:,1],-dxyx[:,1]])/det[:,None];dz=np.column_stack([-dxyz[:,0],dxyx[:,0]])/det[:,None];screen=(lc[:,:2]/lc[:,3,None]+1)*np.array([width/2,h/2]);screen[:,1]=h-screen[:,1];qL.append(pts);screenL.append(screen);shiftL.append(bShift);hasL.append(np.full(len(pts),has));dxL.append(dx);dzL.append(dz)
 if not qL:raise AssertionError('no projected triangle sample')
 q=np.concatenate(qL);screen=np.concatenate(screenL);result=material(q,np.concatenate(shiftL),np.concatenate(hasL),m,np.concatenate(dxL),np.concatenate(dzL));mask=result['mask'];active=mask>0;n=int(np.count_nonzero(active));count=len(q);b=result['before'];c=result['after'];diff=c-b;total+=count;excluded+=count-n;activeCount+=n;far+=int(np.sum(result['dist']>=36));wetExcl+=int(count if result['dry']==0 else 0);junction+=int(np.sum(result['suburb']<=0));centreMark+=int(np.sum((result['a']<=.32)|(np.abs(result['a']-5)<=.22)));outer+=int(np.sum(result['a']>=8.55));maximum=max(maximum,float(np.max(np.abs(diff))));sumSq+=float(np.sum(diff**2));quantizedChanged+=int(np.sum(np.any(np.rint(np.clip(b,0,1)*255)!=np.rint(np.clip(c,0,1)*255),axis=1)))
 if n:
  activeOwners.add(p['owner']);allDiff.append(diff[active]);allMip.append(result['lod'][active]);allMask.append(mask[active]);allA.append(result['a'][active]);allWet.append(np.full(n,result['wetness']))
  # Select a body of visible points with actual original source values for
  # a diagnostic *sample chart*, not a final rendered screenshot.
  score=float(np.sum(mask))
  if best is None or score>best[0]:best=(score,p,screen,result)
 stats.append({'tick':p['tick'],'owner':p['owner'],'visibleTriangleSamples':count,'eligible':n,'submerged':float(m[12,2]),'dry':float(result['dry']),'meanMask':float(mask.mean()),'maxRGBTermDelta':float(np.max(np.abs(diff)))})
 print('ROAD_PACKET_SAMPLE',json.dumps(stats[-1],sort_keys=True))
assert total>100000 and activeCount>10000 and excluded>100000 and len(activeOwners)>=2 and best is not None
D=np.concatenate(allDiff);L=np.concatenate(allMip);M=np.concatenate(allMask);A=np.concatenate(allA);W=np.concatenate(allWet)
summary={'packets':len(packets),'owners':sorted(packOwners),'activeOwners':sorted(activeOwners),'visibleTriangleSamples':total,'eligible':activeCount,'excludedExactHostTermWords':excluded*3,'farExcluded':far,'wetOwnerSamplesExcluded':wetExcl,'junctionOrYardSamples':junction,'protectedCentreDashSamples':centreMark,'protectedOuterSamples':outer,'RGBTermApproxChanged8bit':quantizedChanged,'maxAbsTermDelta':maximum,'eligibleRMS':float(np.sqrt(np.mean(D**2))),'eligibleMeanRGBDelta':D.mean(0).tolist(),'eligibleMeanMask':float(M.mean()),'eligibleMaxMask':float(M.max()),'eligibleMipP50P95':np.quantile(L,[.5,.95]).tolist(),'activeLaneRange':[float(A.min()),float(A.max())],'activeSubmergedRange':[float(W.min()),float(W.max())],'packetSubmergedRange':[min(x['submerged']for x in stats),max(x['submerged']for x in stats)],'maxSourcePacketDryFadeDelta':max(abs(a['dry']-b['dry']) for a,b in zip(stats,stats[1:])),'actualMetal':False,'physicalDevice':False,'notFullRenderedImage':True}
print('ROAD_ACTUAL_STAGE_MATERIAL_TERM_SAMPLES_PASS',json.dumps(summary,sort_keys=True));(out/'numeric-summary.json').write_text(json.dumps({'summary':summary,'packets':stats},sort_keys=True,indent=2)+'\n')
# Actual screen-projected triangle samples: draw only isolated pre-emission
# source diffuse/grazing terms and a signed amplified candidate-minus-base.
# Intentionally blank elsewhere; diagnostic dot cloud, not game screenshot.
_,p,screen,r=best;w,h=p['extent'];scale=.9;cw,ch=int(w*scale),int(h*scale);pad=20;caption=54;canvas=Image.new('RGB',(3*cw+4*pad,ch+caption+60),(11,12,17));draw=ImageDraw.Draw(canvas);draw.text((pad,10),f'ACTUAL SOURCE PACKET tick {p["tick"]}, owner {p["owner"]} - CPU material terms only, NOT Metal screenshot', fill='white');labels=['Original diffuse + grazing','Dry aggregate candidate','Signed RGB term delta x12'];before=np.rint(np.clip(r['before'],0,1)*255).astype(np.uint8);after=np.rint(np.clip(r['after'],0,1)*255).astype(np.uint8);d=after.astype(int)-before.astype(int);delta=np.clip(128+12*d,0,255).astype(np.uint8);mask=r['mask']>0
# Plot road eligible sample and surrounding actual terrain source geometric
# context as dim dots. No invented lighting/full scene or rendered camera.
for k,arr in enumerate([before,after,delta]):
 ox=pad+k*(cw+pad);oy=caption;draw.rectangle([ox,oy,ox+cw,oy+ch],fill=(19,20,27));draw.text((ox,oy-18),labels[k],fill='white')
 for j,(sx,sy) in enumerate(screen):
  x=int(ox+sx*scale);y=int(oy+sy*scale);color=tuple(int(a)for a in arr[j]) if mask[j] else (33,35,43);rad=2 if mask[j] else 1;draw.ellipse([x-rad,y-rad,x+rad,y+rad],fill=color)
 draw.rectangle([ox,oy,ox+cw,oy+ch],outline=(66,67,77))
draw.text((pad,ch+caption+16),f'Eligible {int(mask.sum())}/{len(mask)} visible source triangle samples; unchanged outside material mask; grey dots excluded. No final scene / GPU performance claim.',fill='white');canvas.save(out/'source-material-sample-chart.png')

# Magnified *controlled material specimen* at one real eligible source sample.
# Camera, dry mask, distance, source palette and texture footprint are held at
# that actual sample; no claim that this is a rasterized road or a full frame.
valid=np.flatnonzero(r['mask']>.70);idx=int(valid[np.argmin(r['lod'][valid])]);point=r['coords'][idx];lod=float(r['lod'][idx]);wetLod=float(r['sourceWetLOD'][idx]);mask=float(r['mask'][idx]);shine=float(r['sourceShine'][idx]);m=np.asarray(p['material'],float);nPix=420;extent=1.6;offset=(np.arange(nPix)+.5)/nPix*extent-extent/2;xx,zz=np.meshgrid(offset+point[0],offset+point[2]);coords=np.column_stack([xx.ravel(),zz.ravel()]);n=filtered(coords/30,np.full(len(coords),lod));wet=filtered(coords/np.array([80,160])+np.array([.003*m[12,0],0]),np.full(len(coords),wetLod))[:,1];base=np.array([.096,.071,.172])+(np.array([.025,.092,.146])-np.array([.096,.071,.172]))*m[12,2];diffuse=base+(.16*(n[:,0]-.47)+.13*wet+.04*n[:,1])[:,None];sheen=m[2,:3]*(shine*(.14+.49*(.23+.24*n[:,2])+.13*wet))[:,None];before=diffuse+sheen;aggregate=.70*(n[:,0]-.49751612)+.30*(n[:,2]-.45068455);roughness=(n[:,1]-.49054625)+.50*(n[:,2]-.45068455);after=diffuse+(.038*mask*aggregate)[:,None]+sheen*(1-mask*(.055+.42*roughness))[:,None];delta=after-before
mat=Image.new('RGB',(3*nPix+80,nPix+92),(12,13,16));dr=ImageDraw.Draw(mat);dr.text((20,8),f'CONTROLLED ASPHALT SPECIMEN - actual packet tick {p["tick"]}, owner {p["owner"]}, {extent:.1f}m crop, approx mip {lod:.2f} (NOT full Metal image)',fill='white');labels=['Original diffuse + grazing','Dry aggregate candidate','Signed term delta x12'];arrs=[before,after,.5+12*delta]
for k,a in enumerate(arrs):
 i=Image.fromarray(np.rint(np.clip(a,0,1)*255).astype(np.uint8).reshape(nPix,nPix,3));x=20+k*(nPix+20);mat.paste(i,(x,32));dr.text((x,nPix+39),labels[k],fill='white')
dr.text((20,nPix+61),f'Fixed actual source mask {mask:.3f}, material packet palette, camera/footprint. No additional read in candidate shader; diagnostic magnification only.',fill='white');mat.save(out/'controlled-asphalt-specimen.png');spec={'tick':p['tick'],'owner':p['owner'],'point':point.tolist(),'fixedMask':mask,'fixedApproxMip':lod,'patchMetres':extent,'rmsRGBDelta':float(np.sqrt(np.mean(delta**2))),'maxAbsRGBDelta':float(np.max(np.abs(delta))),'notFullMetalImage':True};(out/'specimen.json').write_text(json.dumps(spec,sort_keys=True,indent=2)+'\n');print('ROAD_CONTROLLED_SPECIMEN',json.dumps(spec,sort_keys=True))
