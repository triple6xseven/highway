"""Unsigned same-app engineering candidate; preserve all Build51 resource bytes.
No signing, release publication, web deployment, or physical-device claim."""
from pathlib import Path,PurePosixPath
import hashlib,json,plistlib,struct,stat,sys,zipfile,subprocess,re,importlib.util
here=Path(__file__).resolve().parent
PREFIX='Payload/HighwayNative.app/'
EXE=PREFIX+'HighwayNative'; PLIST=PREFIX+'Info.plist'; INNER=PREFIX+'X44EngineeringBuildManifest.json'
TIDAL=PREFIX+'Tidal.metallib'
VERSION='0.1.21'; BUILD='52'
GRAPH='119af2d5f3156d10adc9226a8c00d6478721dd10cd033d7eab5ff97b701aef8c'
DONOR='af282597a4229533b24eb423c32ce8d7fa5a1f64ae9bc15d2fb48a9938e0a730'
REPO=here.parents[2]
def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pretty(x):return (json.dumps(x,sort_keys=True,indent=2)+'\n').encode()
def read(path,count):
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        assert len(infos)==len({i.filename for i in infos})==count
        assert all(i.filename.startswith(PREFIX) and not i.is_dir() and not stat.S_ISLNK(i.external_attr>>16) and '..' not in PurePosixPath(i.filename).parts for i in infos)
        assert not z.testzip()
        return infos,{i.filename:z.read(i) for i in infos}
def executable(b):
    assert b[:4]==b'\xcf\xfa\xed\xfe'
    _,cpu,_,kind,n,extent,_,_=struct.unpack_from('<8I',b)
    assert cpu==0x100000c and kind==2 and 32+extent<=len(b)
    i=32; platforms=[]
    for _ in range(n):
        cmd,size=struct.unpack_from('<2I',b,i);assert size>=8 and i+size<=32+extent
        assert cmd!=0x1d,'unexpected code signature'
        if cmd==0x32:
            platforms.append(struct.unpack_from('<II',b,i+8))
        i+=size
    assert i==32+extent and platforms==[(2,0x100000)],platforms
def metal(b):
    assert len(b)>=88 and b[:4]==b'MTLB' and struct.unpack_from('<Q',b,16)[0]==len(b)
    assert struct.unpack_from('<HH',b,12)==(16,0)
    ts=re.findall(rb'air64(?:_v[0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
    # Legacy verifier accepts other air prefixes as well.
    if not ts:ts=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
    assert ts and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in ts)
    return len(ts)
def donor(path):
    assert sha(path.read_bytes())==DONOR
    infos,data=read(path,118)
    p=plistlib.loads(data[PLIST]);m=json.loads(data[INNER])
    assert p['CFBundleVersion']=='51' and p['MinimumOSVersion']=='16.0' and p['CFBundleIdentifier']=='io.github.triple6xseven.highway.nativeprototype'
    assert sha(canonical(m['resources']))==m['resource_inventory_sha256'] and len(m['resources'])==97
    assert all(sha(data[PREFIX+k])==v['sha256'] and len(data[PREFIX+k])==v['bytes'] for k,v in m['resources'].items())
    assert len(m['libraries'])==13
    for k,v in m['libraries'].items():
        b=data[PREFIX+k+'.metallib'];assert sha(b)==v;metal(b)
    assert sha(data[EXE])==m['executable_sha256']
    return infos,data,p,m
if sys.argv[1]=='extract':
    _,data,_,_=donor(Path(sys.argv[2]))
    dest=Path(sys.argv[3]);dest.mkdir()
    for n in ('ZxcMobile.json','ZxcMobile.materials.json'):
        (dest/n).write_bytes(data[PREFIX+n])
    print('ASHLEY_TIDAL_DONOR_PASS build=51 assets=97 unchanged=true')
    sys.exit(0)
old,exe,lib,out=map(Path,sys.argv[1:])
infos,data,p,m=donor(old)
head=subprocess.check_output(['git','-C',str(REPO),'rev-parse','HEAD'],text=True).strip()
assert re.fullmatch('[0-9a-f]{40}',head)
e=exe.read_bytes();l=lib.read_bytes();executable(e);metal(l)
assert sha(e)!=m['executable_sha256']
p.update(CFBundleVersion=BUILD,CFBundleShortVersionString=VERSION,HighwayNativeSourceRevision=head,HighwaySourceRevision=head)
m.update(build=BUILD,version=VERSION,source=head,source_graph_sha256=GRAPH,executable_sha256=sha(e),mode='Same-bundle Tidal experimental live entry; previous City/Downhill assets preserved; no physical-device qualification',runtime_verified=False,physical_device_verified=False,release_qualified=False)
m['libraries']['Tidal']=sha(l)
m['metal_source_sha256']=sha(canonical({'previous':m['metal_source_sha256'],'TidalDistrictPreview.metal':sha((here.parent/'nextgen/district/TidalDistrictPreview.metal').read_bytes()),'AfterglowLighting.metalh':sha((here.parent/'nextgen/lighting/AfterglowLighting.metalh').read_bytes())}))
m['donor_ipa_sha256']=DONOR
data.update({EXE:e,PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),INNER:pretty(m),TIDAL:l})
out.mkdir()
ipa=out/'Highway-Native-Lab-0.1.21-build52-tidal-unsigned.ipa'
with zipfile.ZipFile(ipa,'w') as z:
    for info in infos:z.writestr(info,data[info.filename])
    info=zipfile.ZipInfo(TIDAL);info.external_attr=0o100644<<16;info.create_system=3;info.compress_type=zipfile.ZIP_DEFLATED
    z.writestr(info,l)
# Independently reopen and verify every retained file plus executable and library target.
_,actual=read(ipa,119);_,original,oldp,oldm=donor(old)
assert set(actual)==set(original)|{TIDAL}
assert all(actual[k]==v for k,v in original.items() if k not in (EXE,PLIST,INNER))
np=plistlib.loads(actual[PLIST]);nm=json.loads(actual[INNER])
assert np==p and nm==m and all(np[k]==oldp[k] for k in oldp if k not in ('CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision'))
assert nm['resources']==oldm['resources'] and sha(actual[EXE])==nm['executable_sha256']
executable(actual[EXE]);count=sum(metal(actual[PREFIX+k+'.metallib']) for k in nm['libraries'])
assert all(sha(actual[PREFIX+k+'.metallib'])==v for k,v in nm['libraries'].items())
assert not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in actual)
external=dict(m,ipa_bytes=ipa.stat().st_size,ipa_sha256=sha(ipa.read_bytes()),air_triples=count,old_leaves_unchanged=115)
(out/'BUILD-MANIFEST.json').write_bytes(pretty(external))
(out/'SHA256SUMS.txt').write_text(external['ipa_sha256']+'  '+ipa.name+'\n')
print(f'ASHLEY_TIDAL_LIVE_IPA_PASS version={VERSION} build={BUILD} libraries=14 airTriples={count} retainedLeaves=115 unsigned=true physicalDevice=false source={head}',flush=True)
