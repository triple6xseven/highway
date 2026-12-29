from pathlib import Path
import sys,json
def parse(f):
    m={}
    for l in Path(f).read_text().splitlines():
        p=l.split('\t')
        if len(p)<3 or not p[0].isdigit():continue
        k=(int(p[0]),p[1])
        assert k not in m,(f,k)
        m[k]=p[2:]
    return m
schema={
 'axles':'u w yawRate frontWheel rearWheel frontLoad rearLoad transfer gradeForce deflection heaveRate',
 'input':'u v load rest skew loadFactor wheel scale spinning alpha frontLoad rearLoad',
 'flex':'length expArg expResult k stored alpha response',
 'lateral':'response contact limit corner stiffness shape sideArg atan side',
 'force':'torque brake free stopping braked demand lateral sideDemand combined share fx fy next',
 'moment':'a b c s frontY ax ay moment inertia oldYaw deltaYaw yawRate',
 'final':'azimuth yawRate mx mz s'
}
def compare(a,b):
    first=None;n=0;signedzero=0;counts={}
    for k,w in a.items():
        assert k in b,k
        q=b[k];fields=schema[k[1].split('.')[-1]].split()
        assert len(w)==len(q)==len(fields),(k,w,q,fields)
        for name,x,y in zip(fields,w,q):
            if x==y:continue
            if int(x,16)&0x7fffffffffffffff==0 and int(y,16)&0x7fffffffffffffff==0:
                signedzero+=1;continue
            label=k[1]+'.'+name
            counts[label]=counts.get(label,0)+1
            if first is None:first={'tick':k[0],'field':label,'source':x,'native':y}
            n+=1
    assert a.keys()==b.keys()
    return dict(records=len(a),nonzeroDifferences=n,zeroSignDifferences=signedzero,first=first,counts=counts)
expect=None
args=sys.argv[1:]
if args[0].startswith('--expect='):
    expect=args.pop(0).split('=',1)[1]
    assert expect in ('baseline','exact')
a=parse(args[0])
assert len(a)==2634 and sum(map(len,a.values()))==26358,'source trace scope drift'
first_native=None
for path in args[1:]:
 b=parse(path)
 result=compare(a,b)
 print(Path(path).name,json.dumps(result))
 if expect=='baseline':
     assert result['nonzeroDifferences']==4351 and result['zeroSignDifferences']==0
     assert result['first']==dict(tick=111,field='R.flex.expResult',source='3febd23e1d61c2e8',native='3febd23e1d61c2e7')
 elif expect=='exact':
     assert result['nonzeroDifferences']==0 and result['zeroSignDifferences']==0
 if first_native is not None and expect:assert b==first_native,'Swift optimization changed any traced word'
 first_native=b
 if (111,'F.flex') in a:
    for k in a:
        if k[0] in range(108,113) and a[k]!=b[k]:
            fields=schema[k[1].split('.')[-1]].split()
            print(k,[(f,x,y) for f,x,y in zip(fields,a[k],b[k]) if x!=y])
            if k[1]=='moment':print('moment source/native',a[k],b[k])
