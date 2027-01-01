#!/usr/bin/env python3
"""One actual Apple Metal primitive terminal callback diagnostic; no Stage/product grant."""
from pathlib import Path
import hashlib,json,os,platform,subprocess,sys
HERE=Path(__file__).resolve().parent
args=sys.argv[1:];check=args[:1]==['--check-plan'];args=args[1:]if check else args;assert len(args)==1
out=Path(args[0]).resolve();assert not out.exists() and out.parent.is_dir();out.mkdir()
sha=lambda b:hashlib.sha256(b).hexdigest();raw=(HERE/'ExactProductionReceiptTypes.swift.txt').read_bytes();assert sha(raw)=='e7af93983680e9348ef1b40d304646625c7411621c13b33b2d16a8bd6b5991c7'
types=raw.decode();assert 'final class CityStageTerminalLatch' in types
p=out/'Primitive.swift';p.write_text((HERE/'Diagnostic.swift.txt').read_text()+'\n'+types+'\n'+(HERE/'Primitive.swift.txt').read_text())
plan={'schema':'actual-metal-terminal-primitive-plan-v1','sourceStageSHA':'1fa39108423b3dbb6c4b341eec9d841058d218876b1d120d70e14f30e7afc61e','exactReceiptTypesSHA':sha(types.encode()),'probeSHA':sha(p.read_bytes()),'actualStageIdentity':False,'actualDrawable':False,'physicalIPhone':False,'noIPA':True}
assert plan['probeSHA']=='3ba6bb2aad871f553b58364c285698c9899a6b3815d53d1265c542afa0248d3d'
(out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n');print('TERMINAL_PRIMITIVE_PLAN',json.dumps(plan,sort_keys=True),flush=True)
if check:
 subprocess.run([os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-swift-version','5',str(p)],check=True);print('TERMINAL_PRIMITIVE_PARSE_PASS actualApple=false',flush=True);sys.exit(0)
assert platform.system()=='Darwin','real Apple Metal only'
exe=out/'primitive';subprocess.run(['xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',str(out/'cache'),str(p),'-framework','Metal','-framework','QuartzCore','-o',str(exe)],check=True)
subprocess.run([str(exe),str(out/'ACTUAL-PRIMITIVE-TERMINAL.json')],check=True,timeout=60)
r=json.loads((out/'ACTUAL-PRIMITIVE-TERMINAL.json').read_text());assert r['gateResult']=='matchedRealTerminal' and r['originalReceiptMatched'] and r['originalReceiptCompleted'] and r['stageIdentityIsActual'] is False
print('TERMINAL_PRIMITIVE_ACTUAL_PASS',sha((out/'ACTUAL-PRIMITIVE-TERMINAL.json').read_bytes()),'noStageGrant=true noPhysicalDevice=true')
