#!/usr/bin/env python3
"""Synthetic structural packer tests with exact source fixture; NEVER a real IPA."""
import contextlib,hashlib,io,json,os,plistlib,struct,sys,tarfile,tempfile,zipfile,zlib
from pathlib import Path
import package_device_proof as p

def png(n):
 def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+b'\x02\x03\x05'*n)*n))+chunk(b'IEND',b'')

def macho(platform=2,signature=False):
 cmds=struct.pack('<6I',0x32,24,platform,18<<16,(26<<16)|(5<<8),0)
 if signature:cmds+=struct.pack('<4I',0x1d,16,0,0)
 return struct.pack('<8I',0xfeedfacf,0x0100000c,0,2,1+signature,len(cmds),0,0)+cmds

def main():
 assert len(sys.argv)==2
 archive=Path(sys.argv[1]);assert p.sha(archive.read_bytes())==p.FIXTURE_ARCHIVE_SHA
 with tempfile.TemporaryDirectory() as td:
  root=Path(td);generated=root/'Generated';generated.mkdir();libs=root/'GeneratedLibraries';libs.mkdir();app=root/'HighwayCityMetalProof.app';app.mkdir()
  with tarfile.open(archive) as t:
   for m in t.getmembers():
    assert m.isfile() and all(x not in ('','.','..') for x in m.name.split('/'));f=generated/m.name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(t.extractfile(m).read())
  import shutil
  shutil.copytree(generated,app/'Generated')
  for n in p.LIBS:
   b=b'MTLB'+n.encode()+b'\0'*100;(libs/n).write_bytes(b);(app/n).write_bytes(b)
  info={'CFBundleIdentifier':p.BUNDLE,'CFBundleExecutable':p.EXE,'CFBundleDisplayName':'City Metal Proof','CFBundlePackageType':'APPL','CFBundleShortVersionString':'0.1','CFBundleVersion':'1','MinimumOSVersion':'18.0','CFBundleSupportedPlatforms':['iPhoneOS'],'UIDeviceFamily':[1],'DTPlatformName':'iphoneos','DTSDKName':'iphoneos26.5','DTSDKBuild':'23F81a','DTXcodeBuild':'17F113','UISupportedInterfaceOrientations':['UIInterfaceOrientationPortrait','UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],'CFBundleIcons':{'CFBundlePrimaryIcon':{'CFBundleIconName':'AppIcon','CFBundleIconFiles':['AppIcon60x60']}},'CFBundleIcons~ipad':{'CFBundlePrimaryIcon':{'CFBundleIconFiles':['AppIcon60x60','AppIcon76x76']}}}
  write_info=lambda v:(app/'Info.plist').write_bytes(plistlib.dumps(v))
  write_info(info);(app/p.EXE).write_bytes(macho());(app/p.EXE).chmod(0o755);(app/'Assets.car').write_bytes(b'synthetic-not-real'+bytes(80));(app/'PkgInfo').write_bytes(b'APPL????');(app/'AppIcon60x60@2x.png').write_bytes(png(120));(app/'AppIcon76x76@2x~ipad.png').write_bytes(png(152));vtool=root/'vtool';vtool.write_text('platform IOS\nminos 18.0\nsdk 26.5\n')
  for key in ('GITHUB_REPOSITORY','REVIEWED_SOURCE','REVIEWED_TREE','NATIVE_TREE','GITHUB_SHA','WORKFLOW_TREE','GITHUB_RUN_ID','GITHUB_RUN_ATTEMPT'):os.environ[key]='SYNTHETIC_NOT_DEVICE'
  for i in [1,2]:
   with contextlib.redirect_stdout(io.StringIO()):p.package(app,generated,libs,root/f'out{i}',vtool,'26.5','23F81a')
  assert (root/'out1'/p.NAME).read_bytes()==(root/'out2'/p.NAME).read_bytes()
  # Mutations must reject precisely before archive creation; exact original restored between tests.
  cases=[(app/p.EXE,macho(7),'Not exact device platform'),(app/p.EXE,macho(signature=True),'Embedded Mach-O signature'),(app/'AppIcon76x76@2x~ipad.png',png(151),'pixel dimensions'),(app/'AppIcon60x60@2x.png',png(119),'pixel dimensions'),(app/'Terrain.metallib',b'MTLB'+bytes(95),'Wrong exact packaged input'),(app/'Generated/perspective.json',b'bad','Wrong exact packaged input'),(app/'Generated/fixture-manifest.json',b'bad','Wrong exact packaged input'),(generated/'fixture-manifest.json',b'bad','Wrong exact X30 fixture receipt'),(app/'Info.plist',plistlib.dumps({**info,'CFBundleIdentifier':'foreign'}),'Wrong actual product metadata CFBundleIdentifier'),(app/'Info.plist',plistlib.dumps({**info,'MinimumOSVersion':'16.0'}),'Wrong actual product metadata MinimumOSVersion'),(app/'Info.plist',plistlib.dumps({**info,'UIDeviceFamily':[1,2]}),'Wrong actual product metadata UIDeviceFamily'),(app/'Info.plist',plistlib.dumps({**info,'UISupportedInterfaceOrientations':['UIInterfaceOrientationPortrait']}),'Wrong proof orientation policy'),(app/'Generated/CityComposedVisualAssetsV1/LICENSE',b'wrong','Wrong exact packaged input')]
  n=0
  for path,wrong,want in cases:
   old=path.read_bytes();path.write_bytes(wrong)
   try:
    try:p.validate_app(app,generated,libs,'26.5','23F81a')
    except ValueError as e:assert want in str(e),(want,str(e));n+=1
    else:raise AssertionError(f'mutant accepted {path}')
   finally:path.write_bytes(old)
  for name in ['default.metallib','unknown.png','HighwayCityMetalProof.debug.dylib','embedded.mobileprovision']:
   f=app/name;f.write_bytes(b'bad')
   try:
    try:p.validate_app(app,generated,libs,'26.5','23F81a')
    except ValueError as e:assert 'Unexpected bundle leaves' in str(e);n+=1
    else:raise AssertionError(name)
   finally:f.unlink()
  sym=app/'badlink';sym.symlink_to(app/'Assets.car')
  try:
   try:p.validate_app(app,generated,libs,'26.5','23F81a')
   except ValueError as e:assert 'Unexpected symlink' in str(e);n+=1
   else:raise AssertionError('symlink')
  finally:sym.unlink()
  print('X31_SYNTHETIC_PACKAGE_STRUCTURE_PASS',n,'negative controls; exact source fixture, synthetic app binary/assets/libs; NO REAL IPA')
if __name__=='__main__':main()
