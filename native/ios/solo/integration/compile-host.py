#!/usr/bin/env python3
"""Compile the complete host-available Solo wave with actual old Fleet dependencies.
No UIKit, Metal, AVFoundation, full product or iPhoneOS claim here.
"""
import json,os,subprocess,sys,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[4];manifest=Path(__file__).with_name('solo-sources.json')
paths=json.loads(manifest.read_text());paths += ['native/ios/appearance/pipeline/fleet/FleetStockResources.swift','native/ios/appearance/pipeline/fleet/FleetStockMetal.swift']
out=Path(sys.argv[1]).resolve();assert not out.exists() and root not in out.parents
with tempfile.TemporaryDirectory() as cache:
 subprocess.run([os.environ.get('SWIFTC','swiftc'),'-swift-version','5','-parse-as-library','-module-cache-path',cache,'-O','-whole-module-optimization','-emit-object','-module-name','HighwaySoloHost','-o',str(out),*[str(root/p) for p in paths]],check=True)
assert out.stat().st_size>0
print('ASHLEY_SOLO_HOST_OBJECT_PASS',len(paths),'bytes',out.stat().st_size,'iphoneos=false')
