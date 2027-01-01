from pathlib import Path
import array,hashlib,json,math,sys
p=Path(sys.argv[1]);w,h=1120,518
rows=json.loads((p/'receipt.json').read_text())
assert len(rows)==6 and len({(r['name'],r['variant']) for r in rows})==6
for scene in ['interior','outskirts']:
    def read(v,ext):
        arr=(p/f'{scene}-{v}.{ext}').read_bytes()
        assert len(arr)==w*h*4
        return arr
    old,z0=read('base','bgra'),read('base','depth')
    a,za=read('annexA','bgra'),read('annexA','depth')
    assert a==read('annexB','bgra') and za==read('annexB','depth')
    op=next(r for r in rows if r['name']==scene and r['variant']=='base')
    np=next(r for r in rows if r['name']==scene and r['variant']=='annexA')
    assert np['indexCount']-op['indexCount']==28416 and all(r['gpuMS']>0 for r in rows)
    d0=array.array('f');d0.frombytes(z0);d1=array.array('f');d1.frombytes(za)
    assert all(math.isfinite(v) and 0<=v<=1 for d in [d0,d1] for v in d)
    if scene=='interior':
        assert old==a and z0==za and sum(v<1 for v in d0)>w*h*.9
    else:
        gained=sum(v==1 and u<1 for v,u in zip(d0,d1));changed=sum(old[i:i+4]!=a[i:i+4] for i in range(0,len(a),4))
        assert gained>w*h*.8 and changed>w*h*.8
        print(f'TIDAL_OUTSKIRTS_APPLE_PASS originalAndCandidateInteriorByteExact=true newGroundPixels={gained} colorChanged={changed} repeatByteExact=true realOffscreen=true physicalDevice=false noFPSGuarantee=true')
