#!/usr/bin/env python3
"""Transfer actual original named host GLES/atlas witness; no new art.

Generate only by executing the untouched reviewed GLES source checker with
its authenticated owner-generated texture inputs. Verify the same exact
bytes on Apple; never replace the original atlas with a local raster.
"""
import argparse,collections,hashlib,json,math,shutil,stat,struct,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent.parent
PACK=FRAME/'tower-pack'
MATERIAL=FRAME/'tower-material'
SOURCE_FILES={
 'material-receipt.json':(3509,'5ff08e776d79f3b65021bf301b0da20a086e2d1368a8db35dc86fe9a1882cbea'),
 'rough.rgba':(1048576,'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3'),
 'adverts.rgba':(2097152,'9f0358ef7580db38460db5ae6cf2203e6f4b6bb6d43b758cdde847a7d7feccc2'),
 'stores.rgba':(4194304,'14e5057b96b6c7b0af4e8c39d3423ea18cc289ea939786fe42c41ce7c1cdba37'),
 'colorspace.glsl':(490,'d04a499add70b59ba722840e0d826dfa0c294a166ef57e8036c76049b7f0aab5'),
 'three-fragment-prefix.glsl':(1037,'17bf0510e241ac9a9be6967ea2f200ff13a7b1529042f3e30ef60bd5bfd5798e'),
}
PROBE_FILE=(2009408,'d1076c3fe032adbd32a11cbf0db1bb94ae57a8c45a61f5eea0c67f3cd28054f3')
PINNED={
 PACK/'TowerManifest.json':'9e3b1293338d74196cb073b233b5991b65f2373a8268f1c9ccb62b96832b442c',
 PACK/'TowerVertices.bin':'f484d61cb2c6d262197d72a3c96739729c5951543a7ff05a2ec308c29860b00b',
 PACK/'TowerIndices.bin':'3a8cda237c5640d7bad82145fa0b4ae2024ab42b29ab7ed8f95ef65f50aecd54',
 PACK/'TowerFacadeVertex.glsl':'94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db',
 PACK/'TowerFacadeFragment.glsl':'a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7',
 MATERIAL/'TowerMaterialReceipt.json':SOURCE_FILES['material-receipt.json'][1],
 MATERIAL/'tests/gles-stock-source.py':'36ba49c0119b866beb1fed1ccc6fd426e9cb88e9ba00f2e1c1061bf032250336',
}
COUNTS={0:1512,1:180,2:1080,4:432,15:12,19:6,22:12}
PIXELS={(20,20),(12,30),(30,12)}


def require(ok,why):
    if not ok:raise ValueError(why)


def read(path,size=None,digest=None):
    info=path.lstat();require(stat.S_ISREG(info.st_mode) and info.st_size>0 and (size is None or info.st_size==size),'invalid bounded file '+path.name)
    data=path.read_bytes();require(len(data)==info.st_size,'changed file '+path.name)
    if digest is not None:require(hashlib.sha256(data).hexdigest()==digest,'unqualified actual bytes '+path.name)
    return data


def source():
    for path,sha in PINNED.items():read(path,digest=sha)


def packed_probe(data):
    obj=json.loads(data);u=obj['uniforms'];rows=obj['rows']
    require(obj['sourceShader']==PINNED[PACK/'TowerFacadeFragment.glsl'] and obj['profile']=={'vendor':'Mesa','renderer':'llvmpipe (LLVM 19.1.7, 256 bits)','version':'OpenGL ES 3.2 Mesa 25.0.7-2+deb13u1','shading':'OpenGL ES GLSL ES 3.20'},'wrong actual named GLES reference profile')
    require(u=={'clock':17.0,'reach':500.0,'horizonRange':500.0,'abyss':0.0,'storm':[0.0]*4,'squall':[0.0]*4,'zenith':[0.11,0.16,0.35],'haze':[0.35,0.2,0.43],'accent':[0.95,0.3,0.78]},'changed original dry near source uniforms')
    manifest=json.loads((PACK/'TowerManifest.json').read_bytes());expected={(t['serial'],i,x,y) for t in manifest['towers'] for i in range(0,t['indexCount'],3) for x,y in PIXELS}
    seen=set();counts=collections.Counter();out=bytearray(struct.pack('<4sIII',b'TFQ1',1,3234,192))
    for r in rows:
        identity=(r['serial'],r['ordinal'],*r['pixel']);require(identity in expected and identity not in seen,'wrong actual triangle/pixel identity');seen.add(identity)
        counts[r['kind']]+=1;require(r['expected'][3]==1.0 and 0<r['distance']<=u['reach']*.22,'actual source alpha/distance')
        lanes=[*r['position'],r['kind'],*r['normal'],r['distance'],*r['paint'],r['rim'],*r['camera'],0,
               *r['tile'],*r['wall'],*r['wallAA'],*r['inkAA'],*u['zenith'],u['clock'],*u['haze'],u['reach'],*u['accent'],0,
               *r['textureRGBA'],*r['textureUV'],0,0,*r['expected']]
        require(len(lanes)==48 and all(math.isfinite(x) for x in lanes),'invalid actual finite probe lanes')
        out.extend(struct.pack('<48f',*lanes))
    require(seen==expected and counts==COUNTS and len(out)==16+3234*192,'changed actual source coverage')
    return bytes(out)


def verify(folder):
    source();require(stat.S_ISDIR(folder.lstat().st_mode),'invalid witness folder')
    require({p.name for p in folder.iterdir()}==set(SOURCE_FILES)|{'gles-probes.json','probes.bin'},'unexpected witness members')
    for name,(size,digest) in SOURCE_FILES.items():read(folder/name,size,digest)
    data=read(folder/'gles-probes.json',*PROBE_FILE);packed=packed_probe(data)
    require(read(folder/'probes.bin',len(packed))==packed,'packed lanes not exact original GLES witness')
    print('TOWER_FACADE_REFERENCE_VERIFIED rows=3234 triangles=1078 kinds=7 sourceTextureBytes=7340032 binarySHA256='+hashlib.sha256(packed).hexdigest())


def generate(owner,folder):
    source();folder.mkdir(parents=False,exist_ok=False)
    try:
        for name,(size,digest) in SOURCE_FILES.items():
            (folder/name).write_bytes(read(owner/name,size,digest))
        subprocess.run(['python3',str(MATERIAL/'tests/gles-stock-source.py'),str(folder)],check=True)
        data=read(folder/'gles-probes.json',*PROBE_FILE);(folder/'probes.bin').write_bytes(packed_probe(data));verify(folder)
    except BaseException:
        shutil.rmtree(folder);raise


if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('mode',choices=('generate','verify'));a.add_argument('paths',nargs='+',type=Path);args=a.parse_args()
    if args.mode=='generate' and len(args.paths)==2:generate(*[x.absolute() for x in args.paths])
    elif args.mode=='verify' and len(args.paths)==1:verify(args.paths[0].absolute())
    else:a.error('generate AUTHENTIC_OWNER_PACKAGE NEW_BUNDLE or verify BUNDLE')
