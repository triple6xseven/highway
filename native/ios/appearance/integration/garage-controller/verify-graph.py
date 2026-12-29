#!/usr/bin/env python3
"""Check exact complete 225-source graph lexically; Apple SDK opt-in."""
import hashlib,importlib.util,json,os,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[4]
def load(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def sha(data):return hashlib.sha256(data).hexdigest()
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 owner,combined,adapter=map(lambda x:Path(x).resolve(),sys.argv[1:4])
 sdk='--apple' in sys.argv[4:]
 wave=load('wave',HERE.parent/'x39/verify-wave.py')
 prior=load('prior',HERE.parent/'garage-frame-pump/overlay.py')
 manifest=json.loads((combined/'CombinedGraph.v1.json').read_text())
 if sha(wave.canonical(manifest))!=wave.COMBINED:raise ValueError("combined graph drift")
 if subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()!=wave.X44:raise ValueError("owner pin")
 with tempfile.TemporaryDirectory(prefix='hwy-garage-controller-sdk-') as name:
  work=Path(name);graph=work/'graph'
  run(sys.executable,HERE/'overlay.py',adapter,graph)
  files={p.name:p for p in graph.iterdir()}
  paths=wave.source_plan(REPO,json.loads((HERE.parent/'x39/owner-guard-sources.json').read_text()),files)
  changes={}
  for rel in [*paths,wave.BRIDGE]:
   p=REPO/rel;changes[p.name]=sha(p.read_bytes())
   if rel==wave.HOST:
    if changes[p.name]!='e5494c3987a03e5d4d65820dbb2b43035b7b0311f246377178bb5169b2609a9a':raise ValueError("wave host drift")
    q=work/p.name;q.write_text(prior.host(p.read_text()));files[p.name]=q
   else:files[p.name]=p
  p=owner/wave.CFG;changes[p.name]=sha(p.read_bytes());files[p.name]=p
  if sha(wave.canonical(changes))!='bbb577f65c746b813c249fc03ff4005d3b6ea41ed43f271d4261352b787db6b6' or len(files)!=225:
   raise ValueError("previous Apple wave drift")
  inputs={n:sha(p.read_bytes()) for n,p in files.items()}
  if sdk:
   sdkpath=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
   cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdkpath,
        '-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',work/'modules']
  else:cmd=[os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-swift-version','5']
  for f in [manifest['default_flags'],manifest['diagnostic_flags']]:
   run(*cmd,*[x for flag in f for x in ('-D',flag)],*files.values())
  print(('ASHLEY_GARAGE_CONTROLLER_IPHONEOS_PASS' if sdk else 'ASHLEY_GARAGE_CONTROLLER_LEXICAL_PASS'),
        'inputs=225 sha='+sha(wave.canonical(inputs))+' actualControllerSource=true runtime=false physicalDevice=false')
if __name__=='__main__':main()
