#!/usr/bin/env python3
"""Verify the authentic donor and the exact new product resource inventory.

A successful preflight is not a GPU, iPhone, signing, or IPA result.
No output app is created here.
"""
from pathlib import Path,PurePosixPath
import hashlib,json,plistlib,stat,sys,zipfile
here=Path(__file__).resolve().parent
sha=lambda b:hashlib.sha256(b).hexdigest()
canon=lambda d:(json.dumps(d,sort_keys=True,separators=(',',':'))+'\n').encode()
PREFIX='Payload/HighwayNative.app/'
DONOR_SHA='fee2fc7f5d762d41e5dfa25b6d2c99ad09dd6a9e4dfbcb783e096c584accee57'
DONOR_SOURCE='dc9a18871a5c1e309b51377f7bb41771dbfd0f8b'
DONOR_GRAPH='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
BUNDLE='io.github.triple6xseven.highway.nativeprototype'
def leaf(name):
    p=PurePosixPath(name)
    return bool(name) and not p.is_absolute() and '\\' not in name and name==p.as_posix() and all(x not in ('','.','..') for x in p.parts)
def verify(donor,resources,*,manifest=here/'GRAPH.json',pinfile=here/'RESOURCE-PINS.json'):
    graph=json.loads(manifest.read_text())
    pins=json.loads(pinfile.read_text())
    assert pins['sourceGraph']==graph['productGraph']
    assert donor.is_file() and not donor.is_symlink() and donor.stat().st_size==19_814_436
    assert sha(donor.read_bytes())==DONOR_SHA
    files={}
    with zipfile.ZipFile(donor) as z:
        infos=z.infolist()
        assert len(infos)==122 and len({i.filename for i in infos})==122
        assert all(i.filename.startswith(PREFIX) and leaf(i.filename) and not i.is_dir() and not stat.S_ISLNK(i.external_attr>>16) and not i.flag_bits&1 for i in infos)
        assert sum(i.file_size for i in infos)<100_000_000 and z.testzip() is None
        files={i.filename[len(PREFIX):]:z.read(i) for i in infos}
    info=plistlib.loads(files['Info.plist'])
    old=json.loads(files['X44EngineeringBuildManifest.json'])
    assert info['CFBundleIdentifier']==old['bundle_id']==BUNDLE
    assert info['CFBundleVersion']==old['build']=='60'
    assert info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==old['source']==DONOR_SOURCE
    assert old['source_graph_sha256']==DONOR_GRAPH and info['MinimumOSVersion']=='16.0'
    assert info['HighwayNativeLogReceiverEnabled'] is True
    assert not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision') for n in files)
    assert old['resource_inventory_sha256']==sha(canon(old['resources']))
    assert all(len(files[n])==v['bytes'] and sha(files[n])==v['sha256'] for n,v in old['resources'].items())
    assert all(sha(files[n+'.metallib'])==v for n,v in old['libraries'].items())
    assert sha(files['HighwayNative'])==old['executable_sha256']
    assert resources.is_dir() and not resources.is_symlink()
    actual={}
    for p in resources.rglob('*'):
        assert not p.is_symlink(),p
        if p.is_file():
            n=p.relative_to(resources).as_posix()
            assert leaf(n) and not n.endswith(('.metallib','.ipa')) and n not in files and n not in actual,n
            b=p.read_bytes()
            actual[n]={'bytes':len(b),'sha256':sha(b)}
        else:assert p.is_dir(),p
    assert actual==pins['files']
    assert len(actual)==pins['newAssetLeaves']
    assert sum(v['bytes'] for v in actual.values())==pins['newAssetBytes']
    return {'schema':'highway-original-gameplay-resource-preflight-v1','graph':graph['productGraph'],'donorSHA256':DONOR_SHA,
            'donorFiles':len(files),'newResources':len(actual),'newBytes':sum(v['bytes'] for v in actual.values()),
            'newAssetInventorySHA256':sha(canon(actual)),'oldResourceInventorySHA256':old['resource_inventory_sha256'],
            'sameBundle':True,'logReceiverRetained':True,'noPathCollision':True,'noIPA':True,'physicalIPhone':False}
if __name__=='__main__':
    donor,staging=map(Path,sys.argv[1:]);print(json.dumps(verify(donor,staging),sort_keys=True))
