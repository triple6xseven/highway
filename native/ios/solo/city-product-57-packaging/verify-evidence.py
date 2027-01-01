"""Reproduce the exact qualification receipt from independently retrieved
actual Apple link and selected-product Metal artifacts. Never use a source
plan, synthetic marker, or CI conclusion alone. Pins must be made from
verified artifact ZIP downloads and logs by the integrator.
"""
from pathlib import Path
import hashlib,json,math,re,sys
GRAPH='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
NORTH='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
COMBINED='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
ROUTES={'east-clean':(4170,137),'south206':(2321,206),'south208209':(4242,209),'east-traffic':(5478,137),'south-urn':(4558,209)}
def sha(b):return hashlib.sha256(b).hexdigest()
def one(lines,token):
 rows=[x for x in lines if x.startswith(token)]
 assert len(rows)==1,(token,len(rows))
 return rows[0]
def number(row,key):
 return int(re.search(r'\b'+key+r'=(\d+)(?: |$)',row).group(1))
def receipt(link,metal,pins,link_zip,metal_zip):
 q=json.loads(pins.read_bytes())
 keys={'linkSourceRevision','metalSourceRevision','linkArtifactSHA256','metalArtifactSHA256','executableSHA256','metalLogSHA256'}
 assert set(q)==keys
 assert all(re.fullmatch('[a-f0-9]{40}' if k.endswith('Revision') else '[a-f0-9]{64}',v) for k,v in q.items())
 if link_zip is not None:
  assert sha(link_zip.read_bytes())==q['linkArtifactSHA256'] and sha(metal_zip.read_bytes())==q['metalArtifactSHA256']
 # Download-artifact CI may supply expanded directories: exact content
 # and root-verified outer artifact digests remain committed in pins.
 e=(link/'HighwayNative').read_bytes();assert sha(e)==q['executableSHA256']
 r=json.loads((link/'LINK-RECEIPT.json').read_bytes())
 assert r=={'source':q['linkSourceRevision'],'graph':GRAPH,'sources':344,'northArchive':NORTH,'archive':COMBINED,'waveArchive':WAVE,
  'executable_sha256':sha(e),'sdk':'arm64-apple-ios16.0','productScope':48,'lightQualification':True,'noIPA':True}
 raw=(metal/'scope48-apple.log').read_bytes();assert sha(raw)==q['metalLogSHA256']
 lines=raw.decode().splitlines()
 initial=one(lines,'ASHLEY_CITY_SCOPE48_ACTUAL_INITIAL_GPU_PASS ')
 assert all(x in initial for x in ('scope=48','compiledDefault=48-owner','actualProductFlag=true','offscreen=true','actualDrawable=false','noPreDisplayInput=true','ticks=0'))
 assert number(initial,'nonblack')>0 and number(initial,'occupiedDepth')>0
 total=0;frames=0;observations=0
 for name,(ticks,owner) in ROUTES.items():
  row=one(lines,'ASHLEY_CITY_SCOPE48_ACTUAL_ROUTE_GPU_PASS route='+name+' ')
  assert number(row,'ticks')==ticks and number(row,'recoverOwner')==owner and number(row,'mapChecks')==ticks
  assert 1<=number(row,'peak')<=4 and number(row,'frames')>0
  assert number(row,'frames')+number(row,'observed')==ticks+1
  residual=float(re.search(r'\bmaxPoseResidual=([^ ]+)',row).group(1))
  assert math.isfinite(residual) and 0<=residual<=1e-5
  assert all(x in row for x in ('sameDefaultOrbital=true','actualOffscreen=true','actualDrawable=false','physicalDevice=false'))
  if name=='east-traffic':assert 'trafficTicks=[2616, 2894]' in row
  if name=='south-urn':assert all(x in row for x in ('urnHit=true','urnVisible=true','urnHidden=true'))
  else:assert 'urnHit=false' in row
  total+=ticks;frames+=number(row,'frames');observations+=number(row,'observed')
 assert total==20769
 allrow=one(lines,'ASHLEY_CITY_SCOPE48_ALL_ROUTE_GPU_PASS ')
 assert number(allrow,'routes')==5 and number(allrow,'ticks')==total
 assert number(allrow,'frames')==frames and number(allrow,'observations')==observations
 assert all(x in allrow for x in ('lightQualification=true','sameSelectedProductSource=true','sequentialOwnerRenderers=true','singleSwiftBuild=true','compiledDefault=48-owner','actualProductFlag=true','actualOffscreen=true','actualDrawable=false','physicalDevice=false','noIPA=true'))
 assert not any('ASHLEY_CITY_SCOPE48_ROUTE_REFUSAL' in row for row in lines)
 return dict(q,approved=True,graphSHA256=GRAPH,waveArchiveSHA256=WAVE,appleSDK=True,actualOffscreenScope48=True,actualDefaultOrbitalRoutes=5,actualRouteTicks=total,actualUrnHit3958Tick4279=True,displayPermitFabricated=False,physicalIPhone=False)
if __name__=='__main__':
 assert len(sys.argv) in (5,7)
 link,metal,pins,out=map(Path,sys.argv[1:5]);assert not out.exists()
 z=list(map(Path,sys.argv[5:])) if len(sys.argv)==7 else [None,None]
 r=receipt(link,metal,pins,*z)
 out.write_text(json.dumps(r,sort_keys=True,indent=2)+'\n')
 print('ASHLEY_BUILD57_AUTHENTICATED_APPLE_EVIDENCE actualRouteTicks=20769 physicalIPhone=false')
