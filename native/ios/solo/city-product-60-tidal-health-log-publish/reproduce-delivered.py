"""Reproduce the exact independently qualified, already-delivered IPA, not approve a new one."""
from pathlib import Path
import base64,hashlib,json,plistlib,sys,zipfile
p,out=map(Path,sys.argv[1:]);m=json.loads(Path(__file__).with_name('DELIVERED-METADATA.json').read_bytes());h=lambda b:hashlib.sha256(b).hexdigest()
assert m['disabledIPA_SHA256']=='58f4ceaeec02375a2a8a33256649d1d0b36d584e7869d658afec3934afd32c07'
assert m['deliveredIPA_SHA256']=='fee2fc7f5d762d41e5dfa25b6d2c99ad09dd6a9e4dfbcb783e096c584accee57' and m['deliveredIPABytes']==19814436
assert h(p.read_bytes())==m['disabledIPA_SHA256'] and not out.exists()
changes=m['twoMetadataLeaves'];plist='Payload/HighwayNative.app/Info.plist';inner='Payload/HighwayNative.app/X44EngineeringBuildManifest.json'
assert set(changes)=={plist,inner}
with zipfile.ZipFile(p) as z:
 infos=z.infolist();old={i.filename:z.read(i) for i in infos};assert len(infos)==len(old)==122
 new=dict(old)
 for name,c in changes.items():
  b=base64.b64decode(c['newBase64'],validate=True);assert h(old[name])==c['oldSHA256'] and h(b)==c['newSHA256'];new[name]=b
 a,b=plistlib.loads(old[plist]),plistlib.loads(new[plist]);assert a.pop('HighwayNativeLogReceiverEnabled') is False and b.pop('HighwayNativeLogReceiverEnabled') is True and a==b
 a,b=json.loads(old[inner]),json.loads(new[inner]);edits={'native_ride_log_receiver_enabled':(False,True),'native_ride_log_server_readiness_sha256':(None,'79c77fba55947936e78f847f0ab438f75bdb3f3e491afd3a0841ef7347ae625f'),'native_ride_log_server_qualification':(None,'live-linux-foundation-synthetic-test-only')}
 assert all((a.pop(k),b.pop(k))==v for k,v in edits.items()) and a==b
with zipfile.ZipFile(out,'w')as z:
 for i in infos:z.writestr(i,new[i.filename])
with zipfile.ZipFile(out)as z:
 assert z.namelist()==list(old) and z.testzip() is None and all(z.read(n)==new[n]for n in old)
assert out.stat().st_size==m['deliveredIPABytes'] and h(out.read_bytes())==m['deliveredIPA_SHA256']
print('BUILD60_DELIVERED_EXACT_REPRODUCTION_PASS bytes='+str(out.stat().st_size)+' sha='+h(out.read_bytes())+' unchangedDisabledLeaves=120 physicalDevice=false networkEnabled=true')
