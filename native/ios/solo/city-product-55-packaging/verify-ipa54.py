"""Independent final-archive verification; never constructs an IPA."""
from pathlib import Path
import sys,json,plistlib,importlib.util,re
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('donor54',here/'package54.py')
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
if __name__=='__main__':
 assert len(sys.argv)==6
 old,new,sha,archive=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],Path(sys.argv[4])
 expected=p.utility.archive_bytes(archive)
 evidence=json.loads(Path(sys.argv[5]).read_bytes())
 _,prior,op,om,air=p.donor(old,sha)
 _,now=p.read(new,120)
 assert set(now)==set(prior)|{p.NORTH}
 assert all(now[k]==v for k,v in prior.items() if k not in (p.EXE,p.PLIST,p.INNER))
 assert now[p.NORTH]==expected
 info=plistlib.loads(now[p.PLIST]);manifest=json.loads(now[p.INNER])
 assert set(info)==set(op) and all(info[k]==v for k,v in op.items() if k not in ('CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision'))
 assert info['CFBundleVersion']=='55' and info['CFBundleShortVersionString']=='0.1.24' and info['MinimumOSVersion']=='16.0'
 assert manifest['source']==info['HighwaySourceRevision']==info['HighwayNativeSourceRevision'] and re.fullmatch('[a-f0-9]{40}',manifest['source'])
 assert manifest['source_graph_sha256']==p.utility.GRAPH and manifest['expanded_city_physical_scope']==39
 assert manifest['donor_ipa_sha256']==sha and manifest['build']=='55' and manifest['version']=='0.1.24'
 assert manifest['libraries']==om['libraries'] and manifest['metal_source_sha256']==om['metal_source_sha256']
 resources=dict(om['resources']);resources[p.utility.ARCHIVE_LEAF]={'bytes':len(expected),'sha256':p.sha(expected)}
 assert manifest['resources']==resources and len(resources)==98 and p.sha(p.canonical(resources))==manifest['resource_inventory_sha256']==p.NEW_INVENTORY
 assert p.sha(now[p.EXE])==manifest['executable_sha256'] and now[p.EXE]!=prior[p.EXE];p.executable(now[p.EXE])
 assert evidence['approved'] is True and evidence['graphSHA256']==manifest['source_graph_sha256'] and evidence['archiveSHA256']==p.utility.ARCHIVE_SHA
 assert evidence['linkSourceRevision']==manifest['source'] and evidence['executableSHA256']==manifest['executable_sha256']
 assert not manifest['runtime_verified'] and not manifest['release_qualified'] and not manifest['physical_device_verified']
 print(f'ASHLEY_CITY_PRODUCT39_INDEPENDENT_IPA_PASS leaves=120 retained=116 resources=98 metalLibraries=14 airTriples={air} sameBundleID=true archiveSHA={p.utility.ARCHIVE_SHA} graph={p.utility.GRAPH} unchangedTidal=true unsigned=true physicalDevice=false ipaSHA={p.sha(new.read_bytes())}')
