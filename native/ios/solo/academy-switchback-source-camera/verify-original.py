#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
here=Path(__file__).resolve().parent;source,fixtures,oracle=map(lambda x:Path(x).resolve(),sys.argv[1:]);p=json.loads((here/'SOURCE-PINS.json').read_bytes());H=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
assert H(source/'package.json')==p['packageSHA256'] and H(source/'package-lock.json')==p['packageLockSHA256'] and H(fixtures/'MANIFEST.json')==p['originalPhysicsManifestSHA256']
for n,h in p['sourcePins'].items():assert H(source/'src'/n)==h,n
if oracle.exists():
 assert H(oracle)==p['originalOracleSHA256'] and oracle.stat().st_size==p['originalOracleBytes'];d=json.loads(oracle.read_bytes());assert len(d['rows'])==p['frames'] and d['extractedPins']==p['extractedPins'] and d['sourcePins']==p['sourcePins'] and d['actualSourceTwins'] and not d['productActivation'];print('EXACT_ACTUAL_ORIGINAL_ACADEMY_CAMERA_ORACLE_PASS',p['frames'],p['originalOracleSHA256'])
else:print('EXACT_ORIGINAL_SOURCE_CAMERA_INPUT_PINS_PASS')
