"""Strict actual readback comparison. No ignored columns, image tolerance, or
FPS claim. Empirically repeated old variants diagnose baseline nondeterminism;
they do not entitle us to treat an approximate image as bit-identical."""
from pathlib import Path
import math,statistics,struct,hashlib,json,sys
MODES=['A1','O1','E1','O2','E2','A2','E3','A3','O3']
A=['A1','A2','A3'];O=['O1','O2','O3'];E=['E1','E2','E3']
STABLE=['tick','owner','window','depthSHA','alphaSHA','materialSHA','cameraSHA','clip','contact','trafficSHA','trafficIDs','parkedSHA','dynamicSHA','glowSHA','facadeSHA','terrainSHA','skylineSHA','airSHA','order','draws','occupiedDepth']
def require(ok,why):
    if not ok:raise ValueError(why)
def sha(b):return hashlib.sha256(b).hexdigest()
def inv(cols):
    # Exact Float32 clip columns used by terrain; Double arithmetic for
    # readback unprojection, independent of the shadow shader.
    require(len(cols)==16 and all(math.isfinite(v) for v in cols),'real finite clip matrix')
    m=[[cols[c*4+r] for c in range(4)]+[float(r==c) for c in range(4)] for r in range(4)]
    for i in range(4):
        row=max(range(i,4),key=lambda j:abs(m[j][i]))
        require(abs(m[row][i])>1e-14,'invertible clip matrix')
        m[i],m[row]=m[row],m[i];q=m[i][i];m[i]=[x/q for x in m[i]]
        for j in range(4):
            if i==j:continue
            q=m[j][i];m[j]=[x-q*y for x,y in zip(m[j],m[i])]
    return [r[4:] for r in m]
def receiver_test(record,width,height,depth):
    x,z,y,opacity,rx,rz,gx,gz=record['contact']
    require(all(math.isfinite(v) for v in record['contact']) and 0<=opacity<=0.431,'valid uniform receipt')
    if opacity==0:return lambda i:False
    m=inv(record['clip'])
    def test(i):
        d=struct.unpack_from('<f',depth,i*4)[0]
        if not math.isfinite(d) or not 0<=d<1:return False
        sx,sy=i%width,i//width
        p=[2*(sx+.5)/width-1,1-2*(sy+.5)/height,2*d-1,1]
        q=[sum(a*b for a,b in zip(row,p)) for row in m]
        if abs(q[3])<1e-14:return False
        wx,wy,wz=(c/q[3] for c in q[:3]);dx,dz=wx-x,wz-z
        # Slight conservative *geometric* envelope for Float32 clip/depth
        # reconstruction (not pixel/color tolerance). Actual shader extent
        # is <=3.5m horizontal radius and .45m vertical receiver mismatch.
        # If a changed fragment is behind another opaque surface we refuse.
        return dx*dx+dz*dz<=3.55**2 and abs(wy-(y+dx*gx+dz*gz))<=.50
    return test
def rgb(word):return word&255,(word>>8)&255,(word>>16)&255
def classify(words,local):
    av=tuple(words[m] for m in A);ov=tuple(words[m] for m in O);ev=tuple(words[m] for m in E)
    seen=set(av);base=av[0]
    aa=len(seen)>1;off=any(v!=base for v in ov)
    offNovel=any(v not in seen for v in ov)
    eNovel=any(v not in seen for v in ev)
    # Whole-image strict remains a separate condition even when every
    # differing value was observed in A/A.
    if not (aa or off or eNovel):return None
    localUnstable=local and (aa or off)
    localEffect=local and not (aa or off) and eNovel
    localDifferent=len(set(ev))>1 and localEffect
    bright=localEffect and any(any(new>old for new,old in zip(rgb(v),rgb(base))) for v in ev)
    if localEffect and not any(v!=base for v in ev):localEffect=False
    return {'aa':aa,'off':off,'offNovel':offNovel,'localUnstable':localUnstable,
            'localEffect':localEffect,'localDifferent':localDifferent,'localBright':bright,
            'outsideNovel':not local and eNovel,
            'outsideObservedVariation':not local and aa and (off or any(v!=base for v in ev)),
            'outsideExact':local or (not aa and not off and all(v==base for v in ev))}
def q95(a,p=.95):
    return sorted(a)[max(0,math.ceil(p*len(a))-1)]
def timing(rows):
    # Each lane first eight samples excluded as warm-up. Report raw matched
    # per-lane tails and paired median-frame delta, then conservative gate.
    samples={m:rows[m]['records'][8:] for m in MODES}
    metrics={}
    for col in ('gpuMS','cpuMS'):
        values={m:[f[col] for f in samples[m]] for m in MODES}
        require(all(v>0 and math.isfinite(v) for a in values.values() for v in a),'actual finite timing')
        summaries={m:{'p50':statistics.median(v),'p95':q95(v),'p99':q95(v,.99)} for m,v in values.items()}
        old95=[summaries[m]['p95'] for m in A];old99=[summaries[m]['p99'] for m in A]
        oldspread=max(old95)-min(old95)
        new95={k:statistics.median([summaries[m]['p95'] for m in modes]) for k,modes in [('off',O),('on',E)]}
        new99={k:statistics.median([summaries[m]['p99'] for m in modes]) for k,modes in [('off',O),('on',E)]}
        d95={k:v-statistics.median(old95) for k,v in new95.items()}
        d99={k:v-statistics.median(old99) for k,v in new99.items()}
        paired={}
        for k,modes in [('off',O),('on',E)]:
            ds=[statistics.median([values[m][i] for m in modes])-statistics.median([values[m][i] for m in A]) for i in range(len(values[A[0]]))]
            paired[k]={'p50Delta':statistics.median(ds),'p95Delta':q95(ds),'p99Delta':q95(ds,.99)}
        metrics[col]={'perLane':summaries,'old95Range':oldspread,'old99Range':max(old99)-min(old99),'deltaP95':d95,'deltaP99':d99,'paired':paired,
                      # Wide baseline variation means inconclusive, never an
                      # automatic pass with expanded timing tolerance.
                      'qualified':oldspread<=.10 and max(old99)-min(old99)<=.20 and all(v<=.10 for v in d95.values()) and all(v<=.20 for v in d99.values())}
    return metrics
def main(root):
    identities=json.loads((root/'identities.json').read_text())
    require(identities['baseGraph']=='379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408','selected Build51 graph')
    require(identities['originalTerrainSHA']=='efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146' and identities['candidateTerrainSHA']=='53914b8ec2c5219ac6d8c0074735cf9ca2419ffde2cde68918818fc24d05eddf','exact old and new Terrain source')
    require(len(identities['macLibrarySHA'])==14 and identities['candidateIOS16AIR']>0,'compiled actual library set')
    rows={m:json.loads((root/m/'receipt.json').read_text()) for m in MODES}
    baseline=rows['A1'];w,h=baseline['width'],baseline['height']
    require((w,h)==(986,455),'same iPhone landscape resolution')
    frames=baseline['frames'];require(frames>130 and frames+baseline['skipped']==11263,'complete route capture')
    ticks=[f['tick'] for f in baseline['records']]
    require(ticks==sorted(set(ticks)) and len(ticks)==frames and ticks[0]==0 and ticks[-1]==11262,'exact sample chronology')
    for m,r in rows.items():
        require(r['mode']==m and r['ticks']==11262 and r['owners']==[189,188,170,169,168,167,149,148] and r['peakTiles']==4,'exact physical route')
        require(r['actualOffscreen'] is True and r['actualPresented'] is False and r['physicalDevice'] is False,'no onscreen claim')
        require((r['width'],r['height'],r['frames'],r['skipped'],r['stateSHA'])==(w,h,frames,baseline['skipped'],baseline['stateSHA']),'equal matched physics state and dimensions')
        require([f['tick'] for f in r['records']]==ticks,'same sample ticks')
    totals={k:0 for k in ['aa','off','offNovel','localUnstable','localEffect','localDifferent','localBright','outsideNovel','outsideObservedVariation']}
    details=[];affectedOwners=set();localFrames=0;outsideExact=True
    for j,t in enumerate(ticks):
        ref=baseline['records'][j]
        for m,r in rows.items():
            f=r['records'][j]
            require(all(f[k]==ref[k] for k in STABLE),f'exact source/depth/geometry drift {m} tick={t}')
        require(len(ref['draws'])==17 and ref['draws'][0]>0 and ref['draws'][1]>0 and ref['draws'][7]>0,'actual terrain/facades/player')
        require(ref['occupiedDepth']>0,'actual nonempty depth')
        tag=f'{t:05d}'
        depth=(root/'A1'/(tag+'.depth')).read_bytes()
        require(len(depth)==w*h*4 and sha(depth)==ref['depthSHA'],'retained exact actual depth')
        colors={m:(root/m/(tag+'.bgra')).read_bytes() for m in MODES}
        for m,b in colors.items():
            f=rows[m]['records'][j]
            require(len(b)==w*h*4 and sha(b)==f['colorSHA'] and sha(b[3::4])==ref['alphaSHA'],'true raw readbacks/alpha')
        local=receiver_test(ref,w,h,depth)
        counts={k:0 for k in totals};maxAA=0;examples=[]
        # Fast exact block comparison, no approximate/inexact globally
        # accepted colors. Only differing blocks need world unprojection.
        first=colors['A1']
        for pos in range(0,len(first),4096):
            end=min(len(first),pos+4096);base=first[pos:end]
            if all(colors[m][pos:end]==base for m in MODES):continue
            for z in range(pos,end,4):
                words={m:struct.unpack_from('<I',colors[m],z)[0] for m in MODES}
                if len(set(words.values()))==1:continue
                i=z//4;loc=local(i);r=classify(words,loc)
                if r is None:continue
                for k in totals:counts[k]+=int(r[k])
                if r['aa']:
                    for m in A:maxAA=max(maxAA,*[abs(a-b) for a,b in zip(rgb(words[m]),rgb(words['A1']))])
                outsideExact &= r['outsideExact']
                if len(examples)<8 and (r['aa'] or r['offNovel'] or r['outsideNovel'] or r['localEffect']):
                    examples.append({'pixel':[i%w,i//w],'receiver':loc,'flags':{k:v for k,v in r.items() if v and k!='outsideExact'},'bgraWords':{m:f'{v:08x}' for m,v in words.items()}})
        for k,n in counts.items():totals[k]+=n
        if counts['localEffect']>0:localFrames+=1;affectedOwners.add(ref['owner'])
        if any(counts.values()):details.append({'tick':t,'owner':ref['owner'],'counts':counts,'maxOldRGBLSB':maxAA,'examples':examples})
    # Explicitly separate local bounded evidence from strict complete image
    # stability. Never call baseline-variation-adjusted evidence a pass.
    localBounded=not any(totals[k] for k in ('offNovel','localUnstable','localDifferent','localBright','outsideNovel')) and localFrames>=10 and len(affectedOwners)>=3
    strictOff = totals['aa']==0 and totals['off']==0
    strictPixels=strictOff and outsideExact and localBounded
    tr=timing(rows)
    memory={m:dict(peak=rows[m]['peakMetalBytes'],before=rows[m]['beforeMetalBytes'],delta=max(0,rows[m]['peakMetalBytes']-rows[m]['beforeMetalBytes'])) for m in MODES}
    memOld=max(memory[m]['delta'] for m in A)
    memoryBounded=all(memory[m]['delta']<=memOld for m in O+E)
    qualified=strictPixels and all(v['qualified'] for v in tr.values()) and memoryBounded
    verdict={'qualified':qualified,'strictWholeImageOffParity':strictOff,'strictOutsidePatchExact':outsideExact,'boundedLocalEvidenceOnly':localBounded,
             'oldRepeatabilityFailed':totals['aa']!=0,'counts':totals,'affectedFrames':localFrames,'affectedOwners':sorted(affectedOwners),
             'geometryDepthAlphaExact':True,'matchedOriginalSource':True,'framesPerLane':frames,'lanes':MODES,
             'timing':tr,'memory':memory,'memoryBounded':memoryBounded,'details':details,'actualOffscreen':True,'actualPresented':False,'physicalDevice':False,'noIPA':True}
    (root/'comparison.json').write_text(json.dumps(verdict,sort_keys=True,indent=2)+'\n')
    print('CONTACT_FULL_SCENE_'+('QUALIFIED' if qualified else 'NOT_QUALIFIED')+' '+json.dumps({k:v for k,v in verdict.items() if k not in ('details','timing','memory')},sort_keys=True))
    return qualified
def selftest():
    a=0xff606060;d=0xff505050;n=0xff616060
    def words(**kv):return {m:kv.get(m,a) for m in MODES}
    assert classify(words(),True) is None
    good=classify(words(E1=d,E2=d,E3=d),True);assert good['localEffect'] and not good['localBright'] and good['outsideExact']
    assert classify(words(E1=d,E2=d,E3=d),False)['outsideNovel']
    base=classify(words(A2=n,O2=n,E2=n),False);assert base['aa'] and base['off'] and not base['offNovel'] and not base['outsideNovel'] and not base['outsideExact']
    assert classify(words(O2=n),False)['offNovel']
    assert classify(words(A2=n,E1=d),True)['localUnstable']
    assert classify(words(E1=d,E2=d),True)['localDifferent']
    assert classify(words(E1=n,E2=n,E3=n),True)['localBright']
    ident=[1.,0,0,0,0,1.,0,0,0,0,1.,0,0,0,0,1.]
    sample={'contact':[0,0,0,.43,1,0,0,0],'clip':ident}
    depth=struct.pack('<16f',*[.5]*16)
    assert receiver_test(sample,4,4,depth)(5)
    sample['contact']=[10,0,0,.43,1,0,0,0];assert not receiver_test(sample,4,4,depth)(5)
    sample['contact']=[0,0,0,0,1,0,0,0];assert not receiver_test(sample,4,4,depth)(5)
    print('CONTACT_SCENE_COMPARATOR_SELFTEST_PASS cases=11 syntheticOnly=true noGPU=true')
if __name__=='__main__':
    if sys.argv[1]=='--self-test':selftest()
    else:
        root=Path(sys.argv[1])
        try:sys.exit(0 if main(root) else 2)
        except (ValueError,KeyError,OSError,json.JSONDecodeError) as err:
            # Partial or failed source/depth receipt cannot be turned into a
            # local-effect claim. Preserve first actual blocker for diagnosis.
            if root.is_dir():
                (root/'comparison.json').write_text(json.dumps({'qualified':False,'qualificationError':str(err),'actualPresented':False,'physicalDevice':False,'noIPA':True},indent=2)+'\n')
            print('CONTACT_FULL_SCENE_NOT_QUALIFIED '+str(err),file=sys.stderr)
            sys.exit(2)
