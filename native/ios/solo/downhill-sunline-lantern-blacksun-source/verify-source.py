#!/usr/bin/env python3
"""Independent source receipt/compressed-input/binary/identity verifier; never activates a native route."""
import pathlib,json,hashlib,struct,math,sys
root=pathlib.Path(sys.argv[1]).resolve();H=lambda b:hashlib.sha256(b).hexdigest()
rev='2bb35b1ea71b80acae63d5effbf8e616adc08274';tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
cases={'11':('sunline','Sunline','Sunline FM',8.9,43.2,'HWSUNL03',10405), '12':('lantern-rest','LanternRest','Lantern Rest',6.4,111,'HWLANT03',10450), '13':('black-sun','BlackSun','Black Sun',5.3,155,'HWBLKS03',10435)}
plan=json.loads((root/'DIGITAL-PLAN.json').read_text())['expected']
def load(p):return json.loads(p.read_bytes())
def ident(d,index):assert d['sourceRevision']==rev and d['sourceTree']==tree and d['route']['index']==index and d['route']['id']=='ridge'+str(index) and d['route']['layout']==2
def heq(b,h):assert H(b)==h
rows=[];totalticks=0;totalrays=0;totalwords=0
for i,(slug,name,title,width,drop,magic,probeCount) in cases.items():
 index=int(i);p=root/slug;g=p/'geometry';r=load(g/'source-receipt.json');ident(r,index);assert r['route']['name']==title and r['route']['halfWidth']==width and abs(r['route']['drop']-drop)<1e-10
 assert r['tableRows']==4801 and r['probes']==probeCount and r['renderRows']==1201 and not r['route']['divided'] and not r['route']['banked']
 c=(g/'centerline.bin').read_bytes();heq(c,r['tableSHA256']);assert len(c)==4801*16
 heq((g/(name+'RouteData.generated.swift')).read_bytes(),r['generatedSHA256']);raw=(g/'oracle.json').read_bytes();heq(raw,r['oracleSHA256']);o=json.loads(raw);ident(o,index);assert len(o['tableRows'])==4801 and len(o['probes'])==probeCount and len(o['renderRows'])==1201
 for n,x in enumerate(o['tableRows']):
  a,b=struct.unpack_from('<QQ',c,n*16);assert a==int(x['xBits'],16) and b==int(x['zBits'],16) and x['station']==n*.5
 for v in o['probes']:assert v['corridor']['min']==-width and v['corridor']['max']==width and v['road']['bank']==0 and v['road']['crossSlope']==0
 for sc in ('clean','tight-rail','high-speed'):
  t=load(p/(sc+'.json'));ident(t,index);s=t['summary'];ticks=len(t['steps']);cmd=(p/(sc+'-commands.bin')).read_bytes();assert len(cmd)==5*ticks
  assert [ticks,s['firstSeam']['tick'],s['hits'],s['contactTicks'],s['firstHit'],H(cmd)]==plan[i][sc]
  assert s['actualSourceTwin'] and not s['productActivation'] and s['controlKind']=='digital-held-keys' and not s['flightEnvelope']['actualAirborne']
  firstHit=firstSeam=None;contacts=0;oldtime=0
  for n,x in enumerate(t['steps'],1):
   q=x['command'];assert q['steer'] in (-1,0,1) and q['throttle'] in (0,1) and q['brake'] in (0,1) and not(q['throttle'] and q['brake']) and q['handbrake']==0 and isinstance(q['nitro'],bool)
   assert cmd[5*(n-1):5*n]==bytes([127+127*q['steer'],255*q['throttle'],255*q['brake'],0,int(q['nitro'])])
   e=x['expected'];h=e['history'];m=e['ground']['motion'];assert h['ticks']==n and e['ground']['tick']==n and h['started'] and h['time']==oldtime+1/120;oldtime=h['time']
   assert not e['crest']['airborne'] and e['crest']['landings']==0 and e['ground']['suspension']['tumbleRoll']==0 and e['ground']['suspension']['tumblePitch']==0
   if h['hits'] and firstHit is None:firstHit=n
   if m['s']>=2400 and firstSeam is None:firstSeam=n
   contacts+=h['railGap']==0
   assert all(math.isfinite(v) for v in x['world'].values())
  end=t['steps'][-1]['expected'];assert end['ground']['motion']['s']>=2500 and end['history']['hits']==s['hits'] and firstHit==s['firstHit'] and firstSeam==s['firstSeam']['tick'] and contacts==s['contactTicks'];totalticks+=ticks
 scene=p/'scene';receipt=load(scene/'scene-receipt.json');ident(receipt,index);assert not receipt['actualGPU'] and not receipt['productActivation'] and receipt['priorCanyonBytesEqual']
 manraw=(scene/(name+'FullScenery.json')).read_bytes();heq(manraw,receipt['sceneryManifestSHA']);man=json.loads(manraw);ident(man,index)
 bin=(scene/(name+'FullScenery.bin')).read_bytes();heq(bin,receipt['sceneryBinarySHA']);heq(bin,man['binary']['sha256']);assert bin[:8].decode()==magic and struct.unpack_from('<II',bin,8)==(3,len(bin));assert len(man['sections'])==20 and man['skyline']['packed']==False and man['skyline']['sourceVisible']==False and man['authoredSky']['sourceVisibleRidgeLayers']==0
 desc=[]
 for s in man['sections']:desc+=list(s['body'][k] for k in ('vertices','indices','windows'))+list(s['halos'][k] for k in ('points','windows'))
 desc += [man['far']['vertices'],man['far']['indices']]
 old=16
 for d in desc:
  at,n=d['offset'],d['byteLength'];assert at%4==0 and 0<=at-old<4 and all(b==0 for b in bin[old:at]) and n==d['count']*d['stride'];heq(bin[at:at+n],d['sha256']);old=at+n
 assert old==len(bin)
 d=man['far']['vertices'];wet=[struct.unpack_from('<f',bin,d['offset']+j*d['stride']+36)[0] for j in range(d['count'])];assert all(x in (0.,1.) for x in wet);assert sum(wet)==receipt['farMaterial']['wetVertices']==(168 if index==11 else 0)
 planraw=(scene/(name+'RibbonPlan.json')).read_bytes();heq(planraw,receipt['ribbonPlanSHA']);ribbon=json.loads(planraw);assert ribbon['rowCount']==3601 and ribbon['columns']==14 and abs(ribbon['sourceActualRailBoundaries'][0]+width)<2e-6 and abs(ribbon['sourceActualRailBoundaries'][1]-width)<2e-6
 sceneRaw=(scene/(name+'RibbonRows.bin')).read_bytes();heq(sceneRaw,receipt['ribbonRowsSHA']);heq(sceneRaw,ribbon['worldRowsSHA']);assert len(sceneRaw)==3601*ribbon['rowStride']
 for j in range(3601):assert struct.unpack_from('<d',sceneRaw,j*ribbon['rowStride'])[0]==-2400+j*2
 appraw=(scene/(name+'SourceAppearance.json')).read_bytes();heq(appraw,receipt['appearanceSHA']);app=json.loads(appraw);ident(app,index)
 for suffix,expected in [('SkySphere.xyz',app['sky']['spherePositionsSHA']),('SkySphere.u16',app['sky']['sphereIndicesSHA']),('Sky.vertex.glsl',app['sky']['sphereVertexShaderSHA']),('Sky.fragment.glsl',app['sky']['sphereFragmentShaderSHA']),('Road.vertex.glsl',app['road']['vertexShaderSHA']),('Road.fragment.glsl',app['road']['fragmentShaderSHA']),('Far.vertex.glsl',app['far']['sourceVertexShaderSHA']),('Far.fragment.glsl',app['far']['sourceFragmentShaderSHA'])]:heq((scene/(name+suffix)).read_bytes(),expected)
 assert app['road']['passPaint']==index-10 and app['road']['physicalHalfWidth']==width and app['sky']['specialEclipseShader']==(index==13)
 assert receipt['rays']['clear']==3005 and not receipt['rays']['intersections'];totalrays+=receipt['rays']['clear'];totalwords+=receipt['words'];rows.append({'index':index,'title':title,'probes':probeCount,'centerlineRows':4801,'sceneWords':receipt['words'],'bodyTriangles':receipt['totals']['bodyTriangles'],'haloPoints':receipt['totals']['haloPoints'],'farTriangles':receipt['totals']['farTriangles'],'driveTicks':sum(x[0] for x in plan[i].values()),'allSourceGrounded':True,'nativeQualification':False})
print(json.dumps({'sourceRevision':rev,'sourceTree':tree,'actualOriginalSource':True,'routes':rows,'totalDriveTicks':totalticks,'totalDecodedInteriorRays':totalrays,'totalScenePackedWords':totalwords,'nativeQualification':False,'actualGPU':False,'productActivation':False},indent=2))
