#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,os,subprocess,sys
here=Path(__file__).resolve().parent;g,out=map(Path,sys.argv[1:]);assert not out.exists();out.mkdir()
r=json.loads((here/'ROSTER-pins.json').read_text())['host'];assert all(hashlib.sha256((g/n).read_bytes()).hexdigest()==h for n,h in r.items())
flags='HIGHWAY_NATIVE_SAFFRON_ROUTE HIGHWAY_NATIVE_SAFFRON_UPRIGHT HIGHWAY_NATIVE_SAFFRON_PURE_ROLL HIGHWAY_NATIVE_SAFFRON_PERIODIC_RENDER HIGHWAY_NATIVE_FOXFIRE_ROUTE HIGHWAY_NATIVE_FOXFIRE_UPRIGHT HIGHWAY_NATIVE_FOXFIRE_PURE_ROLL HIGHWAY_NATIVE_FOXFIRE_PERIODIC_RENDER HIGHWAY_NATIVE_ORIGINAL_MENU HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW HIGHWAY_TIDAL_LIVE_CANDIDATE HIGHWAY_NATIVE_CANYON_PERIODIC_RENDER'.split()
cmd=[os.getenv('SWIFTC','swiftc'),'-O','-whole-module-optimization','-swift-version','5','-parse-as-library']+[s for f in flags for s in ('-D',f)]+[str(g/n)for n in r]+[str(here/'CombinedRouteDrive.swift'),str(here/'HostOnly.swift'),'-o',str(out/'host-driver')]
subprocess.run(cmd,check=True)
r=subprocess.check_output([out/'host-driver'],text=True);(out/'host-drive.txt').write_text(r)
rows=r.splitlines();frames=[json.loads(s[11:]) for s in rows if s.startswith('HOST_FRAME ')];drives=[json.loads(s) for s in rows if s.startswith('{')];assert len(frames)==36 and len(drives)==4
for n,obj in [('HOST-FRAMES.json',frames),('HOST-DRIVES.json',drives)]:(out/n).write_text(json.dumps(obj,sort_keys=True,indent=2)+'\n')
print('HOST_PACKET_WITNESS',len(frames), len(drives),[f for f in frames if f['label']=='last-valid-authored-end'])
print('\n'.join(s for s in rows if not s.startswith('HOST_FRAME ')))
