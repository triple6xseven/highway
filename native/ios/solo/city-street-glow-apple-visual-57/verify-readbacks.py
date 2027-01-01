#!/usr/bin/env python3
"""Independent actual raw BGRA/depth/alpha verification; no tolerant gate."""
from pathlib import Path
import hashlib,itertools,json,struct,sys
assert len(sys.argv)==2
root=Path(sys.argv[1]);report=json.loads((root/'ACTUAL-GLOW-PIXEL-RESULT.json').read_bytes());w,h=report['width'],report['height'];assert (w,h)==(986,455) and report['actualAppleMetal'] and report['actualSceneCommands']==4 and report['semanticPackets']==1 and report['actualOriginalSource'] and report['bothDepthStoredForReadback'] and not report['actualDisplayed'] and not report['actualDrawable'] and not report['physicalIPhone'] and not report['productActivation']
assert report['hiddenControlChecks']==16 and report['hiddenControlWords']>0
sha=lambda x:hashlib.sha256(x).hexdigest();data={};refs={}
assert [a['label'] for a in report['arms']]==['A1','B1','B2','A2']
for a in report['arms']:
 n=a['label'];c=(root/f'{n}.bgra').read_bytes();d=(root/f'{n}.depth32f').read_bytes();assert len(c)==len(d)==w*h*4 and a['glows']==111 and a['nonblack']>0 and a['occupiedDepth']>0
 assert sha(c)==a['colorSHA'] and sha(d)==a['depthSHA'] and sha(c[3::4])==a['alphaSHA'];data[n]=(c,d);refs[n]=a['reference']
 t=json.loads((root/f'TERMINAL-{n}.json').read_bytes());assert t['stageIdentityIsActual'] and t['originalReceiptMatched'] and t['originalReceiptCompleted'] and t['diagnosticObserverReached'] and t['gateResult']=='matchedRealTerminal' and not t['actualDrawable'] and not t['physicalIPhone']
assert refs=={'A1':True,'B1':False,'B2':False,'A2':True}
by={(p['first'],p['second']):p for p in report['pairs']};assert len(by)==6
ok=True
for a,b in itertools.combinations(data,2):
 c,d=data[a];x,z=data[b];p=by[(a,b)];kind=('A/A' if refs[a] else 'B/B') if refs[a]==refs[b] else 'A/B';assert p['kind']==kind
 cwords=zip(struct.iter_unpack('<I',c),struct.iter_unpack('<I',x));raw=rgb=alpha=maxlsb=0
 for (u,),(v,) in cwords:
  raw+=u!=v;rgb+=(u&0xffffff)!=(v&0xffffff);alpha+=(u>>24)!=(v>>24);maxlsb=max(maxlsb,*(abs((u>>s&255)-(v>>s&255)) for s in (0,8,16)))
 depth=sum(u!=v for u,v in zip(struct.iter_unpack('<I',d),struct.iter_unpack('<I',z)))
 assert (raw,rgb,alpha,depth,maxlsb)==(p['rawBGRADiff'],p['rgbPixelDiff'],p['alphaPixelDiff'],p['depthWordDiff'],p['maxRGBLSB'])
 good=raw==alpha==depth==0 and p['sourceEqual'] and p['planEqual'] and p['drawsEqual'];ok&=good
 print('INDEPENDENT_ACTUAL_GLOW_PAIR',a,b,kind,'BGRA',raw,'RGB',rgb,'ALPHA',alpha,'DEPTH',depth,'MAX_RGB_LSB',maxlsb,'sameSource',p['sourceEqual'],'samePlan',p['planEqual'],flush=True)
assert ok==report['passed'];assert ok,'Strict actual raw A/A B/B A/B parity failed, no tolerance/qualification'
print('INDEPENDENT_STREET_GLOW_READBACK_PASS',sha((root/'ACTUAL-GLOW-PIXEL-RESULT.json').read_bytes()),'actualAppleOffscreen=True actualDevice=False noFPS=True',flush=True)
