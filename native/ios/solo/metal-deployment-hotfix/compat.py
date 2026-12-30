"""Audit the exact unsigned Build40 and replace only its incompatible Metal libraries.

The actual application binary, original assets, bundle identity and source
revision remain byte-for-byte unchanged. No signing and no device claim.
"""
import hashlib, json, plistlib, re, stat, struct, sys, zipfile
from pathlib import Path, PurePosixPath

BASE_SHA = '8396b537fe6f18501bc1730cb07b21f0052a10f8eef4ece655217c074b2aa3ea'
BASE_SIZE = 15834758
APP_SOURCE = 'f70e3fef5b2ed7af5ffe9e05bcdd1d6485b13782'
EXE_SHA = '209a9ff1e6198be7171badd6336c7fd01d6b4482f47a023462bf502af5e91187'
GRAPH = '74e4ccb7596e5e70b4097599d9fd1a96d96a5f51c979b82bf9593e1f0a2cad4e'
RESOURCE = 'cbe61ae61e47f1031b78bcf654eb221daadf55cf72a39d35aee7ef9c259e0ae7'
SHADER = '1b1f1ceaa308d56a06447e122ea0f7079c016ca01d1090c6330f737642d95c54'
BUNDLE = 'io.github.triple6xseven.highway.nativeprototype'
PREFIX = 'Payload/HighwayNative.app/'
INNER = PREFIX+'X44EngineeringBuildManifest.json'
PLIST = PREFIX+'Info.plist'
EXE = PREFIX+'HighwayNative'
LIBS = frozenset('Buildings Palm Parked Player Sky Skyline Street Terrain Traffic default'.split())
IPA = 'Highway-Native-Lab-0.1.10-build41-ios16-metal-unsigned.ipa'
VERSION, BUILD = '0.1.10', '41'
# Metal IR embeds one target triple per function. Apple's current AIR version
# prefix may vary with toolchain; require each observed triple to be iOS and
# exact minimum, not a string search for a single favourable occurrence.
TRIPLE = re.compile(rb'air64(?:_v[0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?')
TARGET = (16,0,0)

def need(ok, msg):
    if not ok: raise ValueError(msg)

def sha(b): return hashlib.sha256(b).hexdigest()
def canonical(x): return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pretty(x): return (json.dumps(x,sort_keys=True,indent=2)+'\n').encode()

def versions(b):
    need(len(b)>=88 and b[:4]==b'MTLB','not a Metal library')
    need(struct.unpack_from('<Q',b,16)[0]==len(b),'invalid library length')
    # MTLB version words were independently observed as 26,5 in all ten
    # actual rejected shipped libraries; not a substitute for checking AIR.
    header=struct.unpack_from('<HH',b,12)
    triples=[tuple(int(v or b'0') for v in m.groups()) for m in TRIPLE.finditer(b)]
    need(triples,'AIR target triple missing')
    return header,triples

def verify_metal(b, expected=TARGET):
    h,t=versions(b)
    need(h==expected[:2],f'MTLB OS {h!r} != {expected[:2]!r}')
    need(all(x==expected for x in t),f'AIR OS targets {sorted(set(t))!r} != {expected!r}')
    return len(t)

def read_archive(path):
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        need(len(infos)==100 and len({i.filename for i in infos})==100,'exact app leaf inventory')
        for i in infos:
            p=PurePosixPath(i.filename)
            need(i.filename.startswith(PREFIX) and not p.is_absolute() and '..' not in p.parts
                 and not i.is_dir() and not stat.S_ISLNK(i.external_attr>>16),'unsafe app archive leaf')
        need(z.testzip() is None,'archive CRC')
        return infos,{i.filename:z.read(i) for i in infos}

def base(path):
    b=path.read_bytes()
    need(len(b)==BASE_SIZE and sha(b)==BASE_SHA,'not the independently received Build40 IPA')
    infos, data=read_archive(path)
    p=plistlib.loads(data[PLIST]); m=json.loads(data[INNER])
    need(p['CFBundleIdentifier']==BUNDLE and p['MinimumOSVersion']=='16.0'
         and p['CFBundleShortVersionString']=='0.1.9' and p['CFBundleVersion']=='40'
         and p['HighwaySourceRevision']==p['HighwayNativeSourceRevision']==APP_SOURCE,'Build40 plist')
    need(m['source']==APP_SOURCE and m['source_graph_sha256']==GRAPH and m['resource_inventory_sha256']==RESOURCE
         and m['metal_source_sha256']==SHADER and m['executable_sha256']==EXE_SHA,'Build40 provenance')
    need(sha(data[EXE])==EXE_SHA and data[EXE][:4]==b'\xcf\xfa\xed\xfe'
         and struct.unpack_from('<I',data[EXE],4)[0]==0x100000c,'original ARM64 executable')
    need(len(m['resources'])==82 and sha(canonical(m['resources']))==RESOURCE,'resource receipt')
    for n,r in m['resources'].items():
        v=data[PREFIX+n]; need(len(v)==r['bytes'] and sha(v)==r['sha256'],'resource '+n)
    need(set(m['libraries'])==LIBS,'library set')
    need({n[len(PREFIX):-len('.metallib')] for n in data if n.endswith('.metallib')}==LIBS,'archive library set')
    count=0
    for name,digest in m['libraries'].items():
        lib=data[PREFIX+name+'.metallib'];need(sha(lib)==digest,'original Metal SHA '+name)
        count+=verify_metal(lib,(26,5,0))
        # In-memory negative controls only, never emitted as a library:
        # a forged header or a forged AIR string cannot satisfy both gates.
        header_only=lib[:12]+struct.pack('<HH',16,0)+lib[16:]
        triple_only=lib.replace(b'-apple-ios26.5.0',b'-apple-ios16.0.0')
        for refused in (lib,header_only,triple_only):
            try: verify_metal(refused)
            except ValueError: pass
            else: raise ValueError('incompatible Metal passed target check')
    print(f'ASHLEY_METAL_BUILD40_REJECTED libraries=10 airTriples={count} negativeChecks=30 minAppOS=16.0 actualMetalOS=26.5',flush=True)
    return infos,data,p,m

def repack(source, libs, out, packaging_source):
    infos,data,p,m=base(source)
    need(re.fullmatch('[0-9a-f]{40}',packaging_source),'exact new packaging commit')
    need(set(libs)==LIBS,'complete compiled library set')
    previous=dict(data)
    for name,b in libs.items():
        count=verify_metal(b)
        need(sha(b)!=m['libraries'][name], 'unchanged incompatible library')
        data[PREFIX+name+'.metallib']=b
        print(f'ASHLEY_METAL_COMPAT_LIBRARY_PASS library={name} airTriples={count} target=16.0 sha={sha(b)}',flush=True)
    p['CFBundleShortVersionString']=VERSION;p['CFBundleVersion']=BUILD
    data[PLIST]=plistlib.dumps(p,fmt=plistlib.FMT_BINARY,sort_keys=True)
    m.update(version=VERSION,build=BUILD,libraries={n:sha(b) for n,b in sorted(libs.items())},
             packaging_source=packaging_source,metal_deployment_target='16.0',metal_language='metal3.0',
             mode='Build40 unchanged arm64 executable and assets; Apple Metal recompiled for iOS 16.0; device not qualified')
    data[INNER]=pretty(m)
    out.mkdir()
    with zipfile.ZipFile(out/IPA,'x') as z:
        for i in infos: z.writestr(i,data[i.filename])
    check(source,out/IPA,packaging_source)
    final=(out/IPA).read_bytes()
    report=dict(m,ipa_sha256=sha(final),ipa_bytes=len(final),original_ipa_sha256=BASE_SHA,
                original_executable_reused=True,original_resources_reused=True)
    (out/'BUILD-MANIFEST.json').write_bytes(pretty(report))
    (out/'SHA256SUMS.txt').write_text(sha(final)+'  '+IPA+'\n')
    print(f'ASHLEY_METAL_COMPAT_IPA_PASS build=41 libraries=10 target=16.0 unchangedExecutable=true unchangedResources=82 physicalDevice=false sha={sha(final)}',flush=True)

def check(source, candidate, packaging_source):
    original_infos,old,oldp,oldm=base(source)
    infos,new=read_archive(candidate)
    need(set(old)==set(new),'changed package inventory')
    need([(i.filename,i.external_attr) for i in infos]==[(i.filename,i.external_attr) for i in original_infos],'changed file modes')
    allowed={PLIST,INNER}|{PREFIX+n+'.metallib' for n in LIBS}
    need({n for n in old if old[n]!=new[n]}==allowed,'unexpected or missing changed leaves')
    p=plistlib.loads(new[PLIST]);m=json.loads(new[INNER])
    expected=dict(oldp,CFBundleShortVersionString=VERSION,CFBundleVersion=BUILD)
    need(p==expected,'unexpected changed app contract')
    need(m['source']==APP_SOURCE and m['packaging_source']==packaging_source and m['version']==VERSION and m['build']==BUILD
         and m['metal_deployment_target']=='16.0' and m['metal_language']=='metal3.0','new provenance')
    for k in ('resources','source_graph_sha256','resource_inventory_sha256','metal_source_sha256','executable_sha256',
              'bundle_id','runtime_verified','physical_device_verified','release_qualified'):
        need(m[k]==oldm[k],'changed prior receipt '+k)
    need(set(m['libraries'])==LIBS,'new Metal inventory')
    for n,d in m['libraries'].items():
        b=new[PREFIX+n+'.metallib'];verify_metal(b);need(sha(b)==d,'new library SHA')
    need(sha(new[EXE])==EXE_SHA,'executable altered')
    return True

if __name__=='__main__':
    mode=sys.argv[1]
    if mode=='audit': base(Path(sys.argv[2]))
    elif mode=='check': check(Path(sys.argv[2]),Path(sys.argv[3]),sys.argv[4])
    else: raise ValueError('unknown command')
