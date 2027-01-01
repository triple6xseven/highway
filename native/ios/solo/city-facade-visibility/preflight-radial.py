"""Cheap donor scan. Exact original asset bytes and recorded route positions;
proxy chase camera, not an actual live render or performance measurement."""
from pathlib import Path
import numpy as np, json,sys,hashlib,math
root=Path(sys.argv[1]); route=Path(sys.argv[2])
def load(n,sha):
 b=(root/n).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,n;return b
manifest=json.loads(load('buildings.v1.json','a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7'))
prior=json.loads(load('SupplementReceipt.v1.json','9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226'))
sup=json.loads(load('AsterionFacadeReceipt.json','1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c'))
base=load('BuildingTiles.native.bin','57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585')
extra=load('ExtraFacades.native.bin','7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7')
asterion=load('AsterionFacades.native.bin','28a3627018205db53aee52ae6a946fc26dcae7f4930d08bf8f7d5e64acd9d166')
chunks={}
for b,rs in [(base,[r for r in manifest['rows'] if r['packed']]),(extra,prior['records']),(asterion,sup['records'])]:
 for r in rs:
  vo,io,nv,ni,stride=map(r.__getitem__,('vertexOffset','indexOffset','vertices','indices','indexStride'))
  pos=np.ndarray((nv,3),'<f4',buffer=b,offset=vo,strides=(16,4)).astype(np.float64)
  tint=np.ndarray((nv,),np.uint8,buffer=b,offset=vo+15,strides=(16,))
  idx=np.frombuffer(b,dtype='<u'+str(stride),count=ni,offset=io)
  assert np.max(idx)<nv
  row=[]
  for j in range(0,ni,192):
   y=idx[j:j+192];p=pos[y];t=tint[y]
   row.append((p.min(axis=0),p.max(axis=0),bool(np.any((t>=160)&(t<184))or np.any((t>=200)&(t<228))),bool(np.any(np.isin(t,[0,1,4,5,33])))))
  # for independent exact-triangle oracle retain the original arrays.
  chunks[r['id']]=(row,pos,idx,tint)
assert len(chunks)==177
raw=route.read_bytes();assert hashlib.sha256(raw).hexdigest()=='1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293'
jr=json.loads(raw);samples=[jr['initial']]+[x['expected'] for x in jr['rows'][119::120]]+[jr['rows'][-1]['expected']]
reach=305.76; margin=manifest['margin']; rad=int(np.ceil((reach+margin)/120+.5))
total,baseline_calls=0,0
stats={k:[0,0,0] for k in [0,192,384,576,768,1024]}
total_dyn=0
fixtures=[]; missing=0
for sample in samples:
 x,z,baseY,_,_,_,yaw,_=sample['pose'];f=np.array([math.sin(yaw),0,-math.cos(yaw)])
 eye=np.array([x,baseY+2.32,z])-6.14*f;target=np.array([x,baseY+.91,z])+5*f
 back=eye-target;back/=np.linalg.norm(back);right=np.cross([0,1,0],back);right/=np.linalg.norm(right);up=np.cross(back,right)
 view=np.array([np.append(right,-right@eye),np.append(up,-up@eye),np.append(back,-back@eye),[0,0,0,1]])
 top=.23*math.tan(math.radians(53)/2);A=.23/(top*986/455);B=.23/top;C=-(915+.23)/(915-.23);D=-2*915*.23/(915-.23)
 gl=np.array([[A,0,0,0],[0,B,0,0],[0,0,C,D],[0,0,-1,0]])@view
 planes=np.array([gl[3]-gl[0],gl[3]+gl[0],gl[3]+gl[1],gl[3]-gl[1],gl[3]-gl[2],gl[3]+gl[2]])
 planes/=np.linalg.norm(planes[:,:3],axis=1)[:,None]
 gp=gl.astype(np.float32).astype(np.float64)
 gp=np.array([gp[3]-gp[0],gp[3]+gp[0],gp[3]+gp[1],gp[3]-gp[1],gp[3]-gp[2],gp[3]+gp[2]])
 def visible(v,tx,tz,pad,radial):
  lo=np.array(v[:3])+[tx,0,tz]-pad;hi=np.array(v[3:])+[tx,0,tz]+pad
  if radial and np.linalg.norm(np.maximum(0,np.maximum(lo-eye,eye-hi)))>=reach:return False
  return bool(np.all((planes[:,:3]*np.where(planes[:,:3]>0,hi,lo)).sum(axis=1)+planes[:,3]>=0))
 cx=int(math.floor((x+1080)/120));cz=int(math.floor((z+1080)/120))
 case={"clip":gl.T.astype(np.float32).tolist(),"eye":eye.astype(np.float32).tolist(),"rows":[]};fixtures.append(case)
 frame_tot=0;frame_save={k:0 for k in stats};frame_draw={k:0 for k in stats}
 for j in range(-rad,min(rad+1,18-rad)):
  for i in range(-rad,min(rad+1,18-rad)):
   id=(cz+j)%18*18+(cx+i)%18;t=manifest['rows'][id];s=t['sphere'];tx=2160*math.floor((x-t['x'])/2160+.5);tz=2160*math.floor((z-t['z'])/2160+.5)
   if (tx+s[0]-x)**2+(tz+s[2]-z)**2 >= (reach+s[3]+13)**2 or not visible(t['bounds'],tx,tz,0,False):continue
   n=len(t['window'])//6
   a,b=0,n-1
   while a<=b and not visible(t['window'][a*6:a*6+6],tx,tz,.035,True):a+=1
   while b>=a and not visible(t['window'][b*6:b*6+6],tx,tz,.035,True):b-=1
   if a>b:continue
   # Unoccluded camera proxy may select missing original tile, report
   # separately instead of inventing or treating missing geometry as a win.
   if id not in chunks:missing+=1;continue
   rows,pos,idx,tint=chunks[id];start=a*192;end=min(len(idx),(b+1)*192);count=end-start
   frame_tot+=count;baseline_calls+=1
   bounds=np.array(t["bounds"]);far=np.maximum(bounds[3:]+[tx,0,tz]-eye,eye-(bounds[:3]+[tx,0,tz]));inner=np.linalg.norm(far)<reach*.88*.76-.05
   case["rows"].append({"id":id,"start":start,"end":end,"x":float(tx),"z":float(tz),"inner":bool(inner)})
   kept=[]
   for k in range(a,b+1):
    lo,hi,dynamic,solid=rows[k]
    if dynamic:total_dyn+=1;kept.append(k);continue
    shift=np.array([tx,0,tz]);lo=lo+shift-.005;hi=hi+shift+.005
    vals=(gp[:,:3]*np.where(gp[:,:3]>=0,hi,lo)).sum(axis=1)+gp[:,3]
    scale=(abs(gp[:,:3])*np.maximum(abs(lo),abs(hi))).sum(axis=1)+abs(gp[:,3])+1
    if np.any(vals<-.0005*scale):continue
    if not inner and np.linalg.norm(np.maximum(0,np.maximum(lo-eye,eye-hi)))>(reach if solid else .88*reach)+.10:continue
    kept.append(k)
   for cut in stats:
    if not kept:frame_save[cut]+=count;continue
    a1=kept[0]*192;b1=min(end,(kept[-1]+1)*192)
    gaps=sorted([(j-i-1)*192 for i,j in zip(kept,kept[1:]) if (j-i-1)*192>=cut and j-i>1],reverse=True)[:2]
    frame_save[cut]+=count-(b1-a1)+sum(gaps);frame_draw[cut]+=1+len(gaps)
 total+=frame_tot
 for k in stats:
  stats[k][0]+=frame_save[k];stats[k][1]+=frame_draw[k];stats[k][2]+=1
print('donor proxy views=',len(samples),'actual static chunks=',sum(len(q[0]) for q in chunks.values()),'dynamic retained selected chunks=',total_dyn,'baselineIndices=',total,'baselineDraws=',baseline_calls)
for k,(saved,draws,n) in stats.items():print('gapThreshold=',k,'savedFraction=',saved/max(1,total),'extraDraws/view=',(draws-baseline_calls)/n)

print("proxy selected missing rows (excluded; not a claim about actual source selection):",missing)
if len(sys.argv)>3:Path(sys.argv[3]).write_text(json.dumps(fixtures))
