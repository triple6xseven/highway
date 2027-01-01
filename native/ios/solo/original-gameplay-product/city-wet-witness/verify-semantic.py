#!/usr/bin/env python3
"""Independent aggregate Apple same-API whale semantic gate. Strict original cross-API FAIL is retained.
No fixture PASS, no pixel thresholds, no tolerance relabeling. Requires actual raw capture artifacts.
"""
import base64,hashlib,json,math,struct,sys
from pathlib import Path
H=lambda x:hashlib.sha256(x).hexdigest()
ASSET='2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110'
STOCK='0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6'
SEMANTIC='2d8ddd1c84587877957a790d3e9b0bba0d944b1d4bd6612fd65bd74f949f7a38'
FAILED='240d6df4f5f15eef2b2dd1df0f00799dcc43be8836ae965b1b5ab4435006efc6'
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def pack(x):return struct.pack('<f',x)
def floats(b):assert len(b)%4==0;return struct.unpack('<'+'f'*(len(b)//4),b)
def pairs(x):
 d={}
 for k,v in x:
  assert k not in d,'duplicate key';d[k]=v
 return d
# All intervals below are source-dependent Float32 rounding envelopes, not
# flat geometry/pixel tolerances. Safe math (-fno-fast-math) still permits
# fused multiply-add WITHIN the original expression: union both exact paths.
def P(x):v=f(x);return(v,v)
def rawadd(a,b):return(a[0]+b[0],a[1]+b[1])
def rawmul(a,b):v=[a[i]*b[j] for i in (0,1) for j in (0,1)];return(min(v),max(v))
def roundi(a):return(f(a[0]),f(a[1]))
def add(a,b):return roundi(rawadd(a,b))
def neg(a):return(-a[1],-a[0])
def mul(a,b):return roundi(rawmul(a,b))
def union(*a):return(min(v[0] for v in a),max(v[1] for v in a))
def madd(a,b,c):return union(add(mul(a,b),c),roundi(rawadd(rawmul(a,b),c)))
def two(a,b,c,d):return union(madd(a,b,mul(c,d)),madd(c,d,mul(a,b)))
def three(a,b,c,d,e,g):return madd(e,g,two(a,b,c,d))
def div(a,b):assert b[0]>0;return roundi((a[0]/b[1],a[1]/b[0]))
def clamp(a,lo=0,hi=1):return(max(lo,min(hi,a[0])),max(lo,min(hi,a[1])))
def smooth(x,a,b):
 t=clamp(div(add(x,neg(P(a))),add(P(b),neg(P(a)))))
 return mul(mul(t,t),madd(P(-2),t,P(3)))
def dot(a,b):
 v=two(a[0],b[0],a[1],b[1]);v=madd(a[2],b[2],v);return madd(a[3],b[3],v)
def check(v,iv,label):assert math.isfinite(v) and iv[0]<=v<=iv[1],f'{label}: {v} not in original expression-rounding interval {iv}'
def check_record(row,trig,pigment_sn,source,uv,paint,matrix,uniform):
 # Read actual native binary32 words in original vertex/instance order.
 c,h,l,d,p,t,a,m=[row[i:i+4] for i in range(0,32,4)]
 for x,y in zip(l,(*source,uv[0])):assert pack(x)==pack(y),'original source local/skin.x changed'
 assert pack(d[3])==pack(uv[1]),'original skin.y changed'
 assert pack(a[2])==pack(uniform[32]) and pack(a[3])==pack(uniform[33]),'original clock/depth word changed'
 assert all(pack(x)==pack(y) for x,y in zip(t,trig)) and pack(a[1])==pack(pigment_sn),'stock math not exact same native precise intrinsic'
 clock=uniform[32];depth=uniform[33];x,y,z=source
 check(p[0],clamp(madd(P(-.0535),P(x),P(.41))),'source t')
 check(p[1],three(P(clock),P(2.15),P(x),P(.235),P(matrix[12]),P(.032)),'source phase')
 check(p[2],mul(P(p[1]),P(1.7)),'secondary phase');check(p[3],mul(P(clock),P(1.64)),'clock trig phase')
 s0,s1,cos,cs=t;t2=mul(P(p[0]),P(p[0]))
 check(d[2],madd(t2,two(P(2.44),P(s0),P(.31),P(s1)),P(z)),'deformed z')
 check(d[0],madd(mul(mul(t2,P(.6)),P(cos)),P(cos),P(x)),'deformed x')
 check(d[1],madd(mul(smooth(P(abs(d[2])),1.75,6),P(.73)),P(cs),P(y)),'deformed y')
 check(a[0],three(P(clock),P(1.32),P(d[0]),P(1.14),P(d[2]),P(2.1)),'pigment phase')
 for j,coeff in enumerate([.2,.8,1.]):check(h[j],madd(mul(P(.095),P(coeff)),P(a[1]),P(paint[j])),'pigment')
 # Actual source authored matmul left association; safe contractions only.
 vv=[P(v) for v in uniform[:16]];im=[P(v) for v in matrix];pv=[P(v) for v in uniform[16:32]]
 mm=[dot([vv[k*4+r] for k in range(4)],[im[j*4+k] for k in range(4)]) for j in range(4) for r in range(4)]
 point=[P(v) for v in d[:3]]+[P(1)]
 for j in range(4):check(m[j],dot([mm[k*4+j] for k in range(4)],point),'model-view')
 for j in range(4):check(c[j],dot([pv[k*4+j] for k in range(4)],[P(x) for x in m]),'Metal clip')
 norm=madd(P(m[2]),P(m[2]),two(P(m[0]),P(m[0]),P(m[1]),P(m[1])));assert norm[0]>=0
 length=roundi((math.sqrt(norm[0]),math.sqrt(norm[1])))
 check(h[3],mul(add(P(1),neg(smooth(length,46,158))),smooth(P(depth),.05,.76)),'source horizon visibility fade')
 # Source mathematical reported deviation, not an accepted color/depth
 # threshold. Hardware-native exact reference is the gate above.
 tt=p[0];idealZ=z+tt*tt*(2.44*math.sin(p[1])+.31*math.sin(p[2]));idealX=x+tt*tt*.6*math.cos(p[1])**2
 sy=max(0,min(1,(abs(idealZ)-1.75)/4.25));idealY=y+sy*sy*(3-2*sy)*.73*math.sin(p[3])
 # Bounds from measured precise-intrinsic errors, plus actual arithmetic
 # round-off versus the source real expression using those same intrinsics.
 e0=abs(s0-math.sin(p[1]));e1=abs(s1-math.sin(p[2]));ec=abs(cos-math.cos(p[1]));ey=abs(cs-math.sin(p[3]));rawZ=z+tt*tt*(2.44*s0+.31*s1);rawX=x+tt*tt*.6*cos*cos
 nz=tt*tt*(2.44*e0+.31*e1)+abs(d[2]-rawZ);nx=tt*tt*.6*ec*(2+ec)+abs(d[0]-rawX)
 ty=max(0,min(1,(abs(d[2])-1.75)/4.25));rawY=y+ty*ty*(3-2*ty)*.73*cs;ny=.73*(ey+1.5/4.25*nz)+abs(d[1]-rawY)
 # Numeric math discrepancy report with derived envelopes; no pixels are
 # accepted based on them. Roundoff of host Double evaluation is accounted
 # explicitly by one Float64 nextafter (not a Float32 or pixel tolerance).
 for diff,bound in zip([abs(d[0]-idealX),abs(d[1]-idealY),abs(d[2]-idealZ)],[nx,ny,nz]):assert diff<=math.nextafter(bound+math.ulp(max(abs(x),abs(y),abs(z),1.0))*8,math.inf),'measured deformation not explained by source trig and original arithmetic'
 assert 0<=h[3]<=1 and all(math.isfinite(v) for v in row),'invalid original fade or varying'
 return [max(e0,e1,ec,ey,abs(a[1]-math.sin(a[0]))),abs(d[0]-idealX),abs(d[1]-idealY),abs(d[2]-idealZ),max(nx,ny,nz)]
def main(root,assetPath,receiptPath,out):
 asset=assetPath.read_bytes();assert H(asset)==ASSET;g=json.loads(asset,object_pairs_hook=pairs)['mesh'];pos=floats(base64.b64decode(g['position']['b64']));uv=floats(base64.b64decode(g['uv']['b64']));pig=floats(base64.b64decode(g['pigment']['b64']));indices=base64.b64decode(g['index']['b64']);assert len(pos)==len(pig)==890*3 and len(uv)==890*2 and len(indices)==4128*2
 q=json.loads(receiptPath.read_bytes(),object_pairs_hook=pairs);assert q['schema']==1 and q['actualApple'] is True and q['productShaderSHA']==STOCK and q['semanticShaderSHA']==SEMANTIC and q['assetSHA']==ASSET and q['strictCrossAPI']=='FAILED' and q['priorStrictArtifactSHA']==FAILED
 assert '-fno-fast-math' in q['compileFlags'] and q['oneExistingSharedPass'] is True and q['physicalIPhone'] is False
 assert q['sourceGraph'] and len(q['sourceGraph'])==64
 leaves=q['leaves'];assert len(leaves)==len(set(leaves));seen=set()
 def read(name,n=None):
  p=root/name;assert p.is_file() and not p.is_symlink() and root in p.resolve().parents and name in leaves and name not in seen;seen.add(name);b=p.read_bytes();assert H(b)==leaves[name];assert n is None or len(b)==n,(name,len(b),n);return b
 actual=[];active=0;activeVisible=0;activeOccluded=0;dormant=0;variants=set();realRoutes=set();maxima=[0.]*5
 for case in q['cases']:
  assert case['actualCurrentStage'] is True and case['sourceSHA']==case['productReplaySourceSHA']==case['semanticReplaySourceSHA'] and len(case['sourceSHA'])==64
  assert H(read(case['sourcePacket']))==case['sourceSHA'],'independently exported exact source packet'
  w,h,n=case['width'],case['height'],case['instances'];assert (128<=w<=4096 and 128<=h<=4096 and 0<=n<=6)
  assert case['primitiveIndexCount']==4128 and case['cull']=='none' and case['depth']=='lessEqualWrite' and case['blend']=='normalStraightAlpha' and case['sampleCount']==1
  assert case['whaleDraws']==(1 if n else 0);order=case['minusFiveOrder'];assert len(order)==len(set(order)) and set(order)<=set(['far','whale','shoal']) and ('whale' in order)==(n>0)
  if len(order)>1:variants.add(tuple(order))
  # Strict same-API raw product repeat and raw native varying replay. Every
  # BGRA/alpha/depth word and every isolated primitive winner tag preserved.
  lanes=['color','depth','winner','isolatedColor','isolatedDepth','indexedColor','indexedDepth']+(['occludedWinner','occludedColor','occludedDepth','afterWinner','afterColor','afterDepth'] if n else [])
  raw={}
  for lane in lanes:
   names=case['planes'][lane];assert set(names)=={'A0','A1','B0','B1'}
   raws=[read(names[k],w*h*4) for k in ['A0','A1','B0','B1']];assert all(x==raws[0] for x in raws[1:]),f'{case["id"]}: raw same Apple {lane} differs';raw[lane]=raws[0]
  # The tagged expanded-index stream must equal the actual original indexed
  # raster, not merely its own A/B. Primitive tag never changes colour/depth.
  assert raw['indexedColor']==raw['isolatedColor'] and raw['indexedDepth']==raw['isolatedDepth'],'tagged isolation altered original index raster'
  tags=[x for (x,) in struct.iter_unpack('<I',raw['winner'])];coverage=sum(x!=0 for x in tags);assert coverage==case['isolatedWhalePixels'];assert (coverage>0)==case['expectVisible'];assert n or coverage==0
  assert all(t<=n*1376 for t in tags) and any(t>0 for t in tags)==(coverage>0)
  if n:
   assert not any(raw['occludedWinner']) and raw['occludedDepth']==struct.pack('<f',0.0)*(w*h) and raw['occludedColor']==bytes([255,0,255,255])*(w*h),'actual nearer marker did not occlude source'
   assert raw['afterDepth']==raw['isolatedDepth'] and raw['afterWinner']==raw['winner'],'original depth-writing whale lost far marker occlusion'
   z=floats(raw['isolatedDepth'])
   for i,t in enumerate(tags):
    actual=raw['afterColor'][i*4:i*4+4]
    if t:assert z[i]<1 and actual==raw['isolatedColor'][i*4:i*4+4],'covered source failed farther depth marker'
    else:assert actual==bytes([255,0,255,255]),'clear source pixel did not show farther marker'
  if n:
   active+=1;activeVisible+=int(coverage>0);activeOccluded+=1;
   if coverage:realRoutes.add(case['route'])
   fpath=case['inputs'];uniform=floats(read(fpath['uniform'],144));mat=floats(read(fpath['matrices'],n*64));assert uniform[33]>0.05 and all(math.isfinite(x) for x in uniform+mat)
   rec=read(fpath['records'],n*890*128);repeat=read(fpath['recordsRepeat'],len(rec));assert rec==repeat,'same-native varying records instability';tri=read(fpath['preciseTrig'],n*890*16);ps=read(fpath['precisePaint'],n*890*4)
   for i in range(n*890):
    v=i%890;m=i//890;r=struct.unpack_from('<32f',rec,i*128);g0=struct.unpack_from('<4f',tri,i*16);p0=struct.unpack_from('<f',ps,i*4)[0]
    result=check_record(r,g0,p0,pos[v*3:v*3+3],uv[v*2:v*2+2],pig[v*3:v*3+3],mat[m*16:m*16+16],uniform)
    maxima=[max(a,b) for a,b in zip(maxima,result)]
  else:dormant+=1;assert not case.get('inputs')
  actual.append({'id':case['id'],'instances':n,'coverage':coverage,'order':order})
 assert seen==set(leaves),'unverified artifact leaves';assert activeVisible>=2 and activeOccluded>=1 and len(realRoutes)>=2 and dormant>=1 and {('whale','far'),('far','shoal','whale'),('far','shoal')}<=variants,'missing actual original order/control coverage'
 result={'schema':1,'sameAppleRawProductReplayExactlyEqual':True,'strictOriginalCrossAPI':'FAILED','productGraph':q['sourceGraph'],'cases':actual,'nativeMeasuredMathAndDerivedBounds':maxima,'actualApple':True,'physicalIPhone':False,'automaticProductFlagGrant':False};out.write_text(json.dumps(result,sort_keys=True,indent=2)+'\n');print('WHALE_AGGREGATE_APPLE_SEMANTIC_PASS',len(actual),'strictCrossAPI=FAILED productFlagRequiresSeparateReviewedGate')
if __name__=='__main__':main(*[Path(a).resolve() for a in sys.argv[1:]])
