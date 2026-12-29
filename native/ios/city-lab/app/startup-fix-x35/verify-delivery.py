"""Independent same-run IPA gate for versioned X35 startup hotfix."""
import hashlib,json,os,plistlib,re,struct,sys,zipfile
from pathlib import Path,PurePosixPath
root=Path(sys.argv[1]);head=sys.argv[2];name='Highway-Native-Lab-X35-Startup-Fix-unsigned.ipa';ipa=root/name
bundle='io.github.triple6xseven.highway.nativeprototype';prefix='Payload/HighwayNative.app/'
def need(ok,why):
 if not ok:raise ValueError(why)
def sha(b):return hashlib.sha256(b).hexdigest()
need(re.fullmatch(r'[0-9a-f]{40}',head)!=None,'invalid exact build revision')
need(set(p.name for p in root.iterdir())=={name,'BUILD-MANIFEST.json','SHA256SUMS.txt'},'artifact root drift')
raw=ipa.read_bytes();m=json.loads((root/'BUILD-MANIFEST.json').read_text())
need(m['source']==head and m['version']=='0.1.5' and str(m['build'])=='36' and m['bundle_id']==bundle,'wrong identity')
need(m['ipa_sha256']==sha(raw) and m['ipa_bytes']==len(raw),'IPA outside verified build');need((root/'SHA256SUMS.txt').read_text()==sha(raw)+'  '+name+'\n','wrong checksum')
with zipfile.ZipFile(ipa) as z:
 n=z.namelist();need(len(n)==len(set(n)) and z.testzip() is None,'invalid archive')
 for leaf in n:
  p=PurePosixPath(leaf);need(leaf.startswith(prefix) and not p.is_absolute() and '..' not in p.parts and '\\' not in leaf and not leaf.endswith('/'),'unsafe or second app')
 def read(k):return z.read(prefix+k)
 info=plistlib.loads(read('Info.plist'));need(info.get('CFBundleIdentifier')==bundle and info.get('CFBundleShortVersionString')=='0.1.5' and str(info.get('CFBundleVersion'))=='36' and info.get('HighwaySourceRevision')==head and info.get('HighwayNativeSourceRevision')==head,'bundle identity')
 need(info.get('MinimumOSVersion')=='16.0' and info.get('CFBundleSupportedPlatforms')==['iPhoneOS'],'platform')
 inner=json.loads(read('X35StartupBuildManifest.json'));need(inner=={k:v for k,v in m.items() if k not in ('ipa_sha256','ipa_bytes')},'manifest drift')
 need(len(m['resources'])==82 and set(m['libraries'])=={'Terrain','Traffic','Street','Player','Sky','default','Buildings','Skyline','Palm','Parked'},'resource inventory drift')
 for file,row in m['resources'].items():
  b=read(file);need(len(b)==row['bytes'] and sha(b)==row['sha256'],'resource seal: '+file)
 for file,h in m['libraries'].items():
  b=read(file+'.metallib');need(b[:4]==b'MTLB' and sha(b)==h,'library seal: '+file)
 exe=read('HighwayNative');need(sha(exe)==m['executable_sha256'],'executable seal')
 magic,cpu,sub,kind,cmds,nbytes,fl,res=struct.unpack_from('<8I',exe);need((magic,cpu,kind)==(0xfeedfacf,0x100000c,2) and 0<cmds<=1024,'not real arm64 executable')
 pos=32;platforms=[]
 for _ in range(cmds):
  cmd,size=struct.unpack_from('<II',exe,pos);need(size>=8 and pos+size<=32+nbytes and cmd!=0x1d,'embedded signature or invalid command')
  if cmd==0x32:platforms.append(struct.unpack_from('<I',exe,pos+8)[0])
  pos+=size
 need(pos==32+nbytes and platforms==[2],'not unsigned actual iPhoneOS')
print('X35_STARTUP_DELIVERY_PASS',head,len(raw),sha(raw),'physicalDevice=false')
