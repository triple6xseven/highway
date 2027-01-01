"""Reproduce a qualified receipt only from actual pinned Apple artifacts."""
import hashlib,json,math,re,sys
from pathlib import Path
import package58 as p
NORTH='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
COMBINED='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
def one(lines,token):
 rows=[x for x in lines if x.startswith(token)];assert len(rows)==1,(token,len(rows));return rows[0]
def number(row,key):return int(re.search(r'\b'+key+r'=(\d+)(?: |$)',row).group(1))
def receipt(link,metal,pins,linkzip,metalzip):
 q=json.loads(pins.read_bytes());assert set(q)=={'linkSourceRevision','metalSourceRevision','linkArtifactSHA256','metalArtifactSHA256','executableSHA256','metalLogSHA256'}
 assert q['linkSourceRevision']==p.LINK_SOURCE and q['metalSourceRevision']==p.METAL_SOURCE and all(re.fullmatch('[a-f0-9]{64}',v)for k,v in q.items()if not k.endswith('Revision'))
 if linkzip is not None:assert p.sha(linkzip.read_bytes())==q['linkArtifactSHA256'] and p.sha(metalzip.read_bytes())==q['metalArtifactSHA256']
 exe=(link/'HighwayNative').read_bytes();assert p.sha(exe)==q['executableSHA256'];p.base.executable(exe)
 r=json.loads((link/'LINK-RECEIPT.json').read_bytes())
 assert r=={'source':p.LINK_SOURCE,'graph':p.GRAPH,'sources':344,'northArchive':NORTH,'archive':COMBINED,'waveArchive':p.WAVE,
  'executable_sha256':p.sha(exe),'sdk':'arm64-apple-ios16.0','productScope':48,'lightQualification':True,'healthPoseOwners':7,'noIPA':True}
 raw=(metal/'health-pose-metal.log').read_bytes();assert p.sha(raw)==q['metalLogSHA256'];lines=raw.decode().splitlines()
 assert p.sha((p.HERE/'MAC-PROJECTION.json').read_bytes())==p.MAC_PROJECTION
 initial=one(lines,'ASHLEY_CITY_SCOPE48_ACTUAL_INITIAL_GPU_PASS ')
 assert all(x in initial for x in ('scope=48','compiledDefault=48-owner','actualProductFlag=true','offscreen=true','actualDrawable=false','noPreDisplayInput=true','ticks=0'))
 assert number(initial,'nonblack')>0 and number(initial,'occupiedDepth')>0
 row=one(lines,'ASHLEY_CITY_SCOPE48_ACTUAL_ROUTE_GPU_PASS route=south206 ')
 assert number(row,'ticks')==2321 and number(row,'recoverOwner')==206 and number(row,'mapChecks')==2321
 assert 1<=number(row,'peak')<=4 and number(row,'frames')>0
 assert number(row,'frames')+number(row,'observed')==2322
 residual=float(re.search(r'\bmaxPoseResidual=([^ ]+)',row).group(1))
 assert math.isfinite(residual) and 0<=residual<=1e-5
 assert all(x in row for x in ('sameDefaultOrbital=true','actualOffscreen=true','actualDrawable=false','physicalDevice=false','urnHit=false'))
 allrow=one(lines,'ASHLEY_HEALTH_POSE_NARROW_GPU_PASS ')
 assert number(allrow,'routes')==1 and number(allrow,'ticks')==2321
 assert number(allrow,'frames')==number(row,'frames') and number(allrow,'observations')==number(row,'observed')
 assert all(x in allrow for x in ('lightQualification=true','sameSelectedProductSource=true','sequentialOwnerRenderers=true','singleSwiftBuild=true','compiledDefault=48-owner','actualProductFlag=true','actualOffscreen=true','actualDrawable=false','physicalDevice=false','noIPA=true'))
 assert not any('ASHLEY_CITY_SCOPE48_ROUTE_REFUSAL'in x for x in lines)
 return dict(q,approved=True,graphSHA256=p.GRAPH,metalGraphSHA256=p.METAL_GRAPH,macProjectionSHA256=p.MAC_PROJECTION,waveArchiveSHA256=p.WAVE,appleSDK=True,actualOffscreenScope48=True,actualDefaultOrbitalRoutes=1,actualRouteTicks=2321,healthPoseOwners=7,displayPermitFabricated=False,physicalIPhone=False)
if __name__=='__main__':
 a=sys.argv[1:];assert len(a) in (4,6)
 link,metal,pins,out=map(Path,a[:4]);assert not out.exists()
 z1,z2=map(Path,a[4:])if len(a)==6 else (None,None)
 # Expanded CI artifacts only accepted with root independently verified digest pins.
 q=receipt(link,metal,pins,z1,z2)
 out.write_bytes(p.base.pretty(q))
 print("BUILD58_ACTUAL_APPLE_EVIDENCE_PASS actualSDK=true actualOffscreenRoute=true ticks=2321 noDisplay=true noIPA=true")
