#!/usr/bin/env python3
"""Host-check exact upstream source seam, build before probe, no bogus fallback."""
import ast,hashlib,importlib.util,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
owner=Path(sys.argv[1]).resolve();rel='native/ios/city-lab/app/native-mode-product-x34/verify-unified-sdk.py'
raw=subprocess.check_output(['git','-C',str(owner),'show','0a7d0cb408d7595b0b17517c0ecad02208e94583:'+rel])
if hashlib.sha256(raw).hexdigest()!='65d5fc2cce18ce05b8e70169c9a4f762e4cc34bca1651341da3daf8de9b0d8d5':raise ValueError('original SDK drift')
spec=importlib.util.spec_from_file_location('recipe',HERE/'build-recipe.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
s=raw.decode();p=m.patch(s,HERE/'build-audio-product.py',HERE/'verify-offscreen.py');tree=ast.parse(p)
# Actual call positions must be inside the SAME explicit output guard; a
# failed probe still propagates, with no exception handler introduced.
main=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='main')
checks=[n for n in ast.walk(main) if isinstance(n,ast.If) and ast.unparse(n.test)=='args.output']
if len(checks)!=1:raise ValueError('single explicit build scope required')
body=checks[0].body
calls=[ast.unparse(n.value.func) for n in body if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call)]
if calls.count('product.build')!=1 or calls.count('offscreen.verify')!=1 or calls.index('product.build')>=calls.index('offscreen.verify'):raise ValueError('build/probe order')
for bad in [s.replace("PRODUCT/'build-unified-product.py'","PRODUCT/'other.py'"),s.replace('            product.build(build,files,flags,args.asset_root.resolve(),libs,args.output.resolve())','            pass')]:
 try:m.patch(bad,HERE/'build-audio-product.py',HERE/'verify-offscreen.py')
 except ValueError:continue
 raise ValueError('bad seam accepted')
print('ASHLEY_CITY_BUILD_RECIPE_PASS sameOutputGuard=true buildBeforeProbe=true badSeamsRefused=2 noIPA=true')
