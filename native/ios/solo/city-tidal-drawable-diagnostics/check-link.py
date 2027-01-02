from pathlib import Path
import hashlib,json,struct,subprocess,sys
stage,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
here=Path(__file__).resolve().parent
graph=json.loads((here/'GRAPH.json').read_bytes());leaves=sorted(stage.glob('*.swift'));roster={p.name:H(p.read_bytes())for p in leaves}
assert len(leaves)==444 and H(C(roster))==graph['candidate']
flags=json.loads((here.parent/'city-west-orchid147-product/PRODUCT-FLAGS.json').read_bytes());assert len(flags)==len(set(flags))==72
out.mkdir();sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();exe=out/'HighwayNative'
subprocess.run(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,leaves),'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)],check=True)
raw=exe.read_bytes();magic,cpu,sub,kind,count,size,flagsword,res=struct.unpack_from('<8I',raw);assert magic==0xfeedfacf and cpu==0x0100000c and kind==2
i=32;build=[]
for _ in range(count):
 c,n=struct.unpack_from('<II',raw,i);assert n>=8 and i+n<=32+size and c!=0x1d
 if c==0x32:build.append(struct.unpack_from('<III',raw,i+8))
 i+=n
assert i==32+size and len(build)==1 and build[0][0]==2 and build[0][1]==0x00100000
revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert len(revision)==40
receipt={'sourceRevision':revision,'graph':graph['candidate'],'flags':flags,'sourceCount':444,'actualAppleSDK':True,'actualUnsignedARM64':True,'physicalIPhone':False,'exeSHA256':H(raw),'exeBytes':len(raw)}
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('DIAGNOSTICS_IPHONEOS_LINK_PASS',graph['candidate'],flush=True)
