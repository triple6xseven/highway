"""Authenticated actual link and actual selected41 GPU results. Never fabricate receipt."""
from pathlib import Path
import hashlib,json,sys
def sha(b):return hashlib.sha256(b).hexdigest()
link,metal,out=map(Path,sys.argv[1:])
r=(link/'LINK-RECEIPT.json').read_bytes();assert sha(r)=='cfbc94652e29f0eb1229021da4ba0e361c07ae30e310f5b6b9ecebe6e89eb202'
e=(link/'HighwayNative').read_bytes();assert sha(e)=='53a861eddd9a27b0aeedffd85fb847be4f58607bc066e724da236008dde7fac9'
r=json.loads(r)
assert r=={'source':'aad564dd14c359177c3554354b01b28f023a504d','graph':'cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22','sources':344,'northArchive':'df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22','archive':'3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69','executable_sha256':sha(e),'sdk':'arm64-apple-ios16.0','productScope':41,'noIPA':True}
b=(metal/'scope41-apple.log').read_bytes();assert sha(b)=='1dc4cee112cda8a3cfca1acdc751bb603ac3439fc23b36a5dcaea19735374ccf'
s=b.decode();assert 'ASHLEY_CITY_SCOPE41_ACTUAL_INITIAL_GPU_PASS' in s and 'ASHLEY_CITY_SCOPE41_ALL_ROUTE_GPU_PASS routes=3 ticks=14140' in s and 'compiledDefault=41-owner futureActivationFlag=true' in s
for route,n in [('north115',10134),('east172',1939),('sw205',2067)]:
 row=next(x for x in s.splitlines() if f'ACTUAL_ROUTE_GPU_PASS route={route} ' in x)
 assert f'ticks={n} ' in row and 'maxPoseResidual=0.0' in row and 'targetGround=true targetFacade=true' in row
receipt={'approved':True,'graphSHA256':r['graph'],'northArchiveSHA256':r['northArchive'],'archiveSHA256':r['archive'],'appleSDK':True,'actualOffscreenScope41':True,'actualDefaultOrbitalRoutes':3,'actualRouteTicks':14140,'displayPermitFabricated':False,'physicalIPhone':False,'linkSourceRevision':r['source'],'metalSourceRevision':'45952bf585d99a5b60d69732a9eaf7dae35eb735','executableSHA256':r['executable_sha256']}
out.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print('ASHLEY_BUILD56_AUTHENTICATED_APPLE_EVIDENCE linkRun=53068364716 metalRun=53068186298 actualRouteTicks=14140')
