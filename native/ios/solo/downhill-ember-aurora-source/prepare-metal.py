#!/usr/bin/env python3
"""Private genuine source environment projection, no menu, Stage, product or stock vehicle activation."""
from pathlib import Path
import hashlib,json,sys
base,ember,aurora,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(files)==460 and H(C(files))=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
rows=[(6,'Ember','Ember Circuit',ember,'4c5d1d16d5a5130fad16550cc355abad0070d90010e50d5b5956da581a73c3d0','a2efde3efbe3c72e76290d3de09f03b86192736657c0f817e5ff75ab4485c780','8116b515a0568eb08406529738fa391a4a5a26aa9a7e811cdeceff407f52fec2','7a45b556968c41cfb65b3186fb39c8c5eb8cc8d363a7ebd8b38faf91662522c2','HWEMBER2',3209784),(7,'Aurora','Last Aurora',aurora,'08069032320fb0632ce13cb2269a1af2f4cb867039d4fc1606c228ddd929eff7','539ecae3037ae5669cf2890638a836055c279e930a3a99b696c25d91ddd3395c','9ba01e9fed6cd0165b92062644f916cbe2d5c7ba03ad5139762d17b3e52afe34','796711fbd5ec1a4a45f0133f0e6a5190d42dc09335889c6c7546c38a04e07f40','HWAUROR2',3633216)]
def precise(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def nominal(s,index,name,title):return s.replace('HIGHWAY_NATIVE_ORCHARD','HIGHWAY_NATIVE_'+name.upper()).replace('Cloud Orchard',title).replace('Orchard',name).replace('orchard',name.lower()).replace('ridge5','ridge'+str(index))
new={};originalPacket=(base/'OrchardRuntimePackets.swift').read_text();i=originalPacket.index('    static func make(state:');j=originalPacket.index('    static func validate',i);originalPacket=originalPacket[:i]+originalPacket[j:]
for index,name,title,folder,pin,manifest,binary,app,magic,size in rows:
 receipt=(folder/'scene-receipt.json').read_bytes();assert H(receipt)==pin;r=json.loads(receipt);assert r['route']['id']=='ridge'+str(index) and r['route']['index']==index and r['priorCanyonBytesEqual'] and not r['actualGPU']
 for n,k,h in [(name+'FullScenery.json','sceneryManifestSHA',manifest),(name+'FullScenery.bin','sceneryBinarySHA',binary),(name+'SourceAppearance.json','appearanceSHA',app)]:assert H((folder/n).read_bytes())==r[k]==h
 a=json.loads((folder/(name+'SourceAppearance.json')).read_bytes());domain=nominal((base/'OrchardRenderDomain.swift').read_text(),index,name,title);domain=precise(domain,'route.index==5',f'route.index=={index}')
 packets=nominal(originalPacket,index,name,title)
 renderer=nominal((base/'OrchardRuntimeSceneRenderer.swift').read_text(),index,name,title).replace('HWORCHD2',magic);renderer=precise(renderer,'route.index==5',f'route.index=={index}')
 for old,v in [('d6ab3c4ef5760a0e782e9b5f1aac8806b006fb1bc05e3bde1211440bb3ec48d1',manifest),('006b870d46a645011da0a9686ccf49342bf9007a06c8c1e9d9524961a7b41fde',binary),('078547f76cd3d1c4b81a9516e81f3853e95baf64cdb805cadc5b086480be50b7',app),('binary.count==9_439_376',f'binary.count=={size}')]:renderer=precise(renderer,old,v)
 values=lambda x:','.join(str(v) for v in x)
 for old,v in [('0.31854677811435356,0.10946171076915331,0.2788942634659966',values(a['fog']['linear'])),('1,0.7803952764822494,0.8117674313857164',values(a['sky']['skyLow'])),('0.3411826790956001,0.360790508140886,0.654906460650954',values(a['sky']['skyHigh'])),('0.6,0.36470588235294116,0.5647058823529412',values(a['fog']['horizonSRGB']))]:renderer=precise(renderer,old,v)
 old='0.8155311501467679,0.6629059413466676,0.7678463595799829,4.1499999999999995';assert renderer.count(old)==4;renderer=renderer.replace(old,values(a['sky']['ridgeTints'][0]+[a['sky']['routeRotationOffset']]))
 lo=renderer.index('    /// Real bundle preflight:');hi=renderer.index('    func draw(',lo);renderer=renderer[:lo]+renderer[hi:]
 new.update({name+'RenderDomain.swift':domain,name+'RuntimePackets.swift':packets,name+'RuntimeSceneRenderer.swift':renderer})
math=(base/'NativeRendererMath.swift').read_text().split('// A deterministic monotonic presentation clock;')[0];cull=(base/'CanyonSceneryData.swift').read_text().split('private struct CanyonManifest:')[0];uniforms=(base/'CanyonScenery.swift').read_text().split('/// Static authored scenery;')[0];assert 'static func chase' in math and 'struct CanyonBodyWindow' in cull and 'struct CanyonSceneryUniforms' in uniforms
new.update({'ExactNativeRendererMath.swift':math,'ExactCanyonCulling.swift':cull,'ExactCanyonSceneryUniforms.swift':uniforms});out.mkdir()
for n,s in new.items():(out/n).write_text(s)
assert {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==files
print(json.dumps({n:H(s.encode())for n,s in new.items()},sort_keys=True))
