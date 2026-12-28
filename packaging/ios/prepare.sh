#!/usr/bin/env bash
# Package the already-built, unmodified game. Never modify the source checkout.
set -euo pipefail
source_dir="$(cd "$1" && pwd -P)"
wrapper="$(cd "$(dirname "$0")" && pwd -P)"
test -f "$source_dir/dist/index.html"
test -f "$source_dir/dist/sw.js"
test ! -e "$wrapper/www"
test ! -e "$wrapper/ios"
cd "$wrapper"
cp -R "$source_dir/dist" www
./node_modules/.bin/cap add ios --packagemanager SPM
app="$wrapper/ios/App/App"

python3 - "$app/Info.plist" <<'PY'
import plistlib, sys
from pathlib import Path
p = Path(sys.argv[1])
d = plistlib.loads(p.read_bytes())
assert d["CFBundleDisplayName"] == "Highway Afterglow"
d["UIStatusBarHidden"] = True
d["UIRequiredDeviceCapabilities"] = ["arm64"]
d["NSLocalNetworkUsageDescription"] = "Join nearby Highway multiplayer rides when you choose LAN."
d["NSMotionUsageDescription"] = "Use device motion when you choose tilt steering."
p.write_bytes(plistlib.dumps(d, sort_keys=False))
PY
# Append the production diagnostic controller and the existing DEBUG-only
# simulator witness to the generated source. Preserve the pinned web assets.
python3 "$wrapper/prepare_diagnostics.py" "$app/SceneDelegate.swift" "$app/Info.plist" "$wrapper" \
  "$(git -C "$source_dir" rev-parse HEAD)" "$(git -C "$wrapper" rev-parse HEAD)"
# Preserve the original icon art; remove the default Capacitor-branded splash.
node --input-type=module - "$source_dir" "$app" <<'JS'
import {createRequire} from 'node:module'
import path from 'node:path'
import fs from 'node:fs/promises'
const [source,app]=process.argv.slice(2)
const require=createRequire(path.join(source,'package.json'))
const sharp=require('sharp')
const assetRoot=path.join(app,'Assets.xcassets')
await sharp(path.join(source,'public/icon.svg'),{density:144})
  .resize(1024,1024).flatten({background:'#110c2d'}).removeAlpha().png()
  .toFile(path.join(assetRoot,'AppIcon.appiconset','AppIcon-512@2x.png'))
const splash=path.join(assetRoot,'Splash.imageset')
const manifest=JSON.parse(await fs.readFile(path.join(splash,'Contents.json'),'utf8'))
for(const item of manifest.images){
  if(!item.filename)continue
  const p=path.join(splash,item.filename),m=await sharp(p).metadata()
  await sharp({create:{width:m.width,height:m.height,channels:3,background:'#110c2d'}})
    .png().toFile(p+'.new.png')
  await fs.rename(p+'.new.png',p)
}
JS
python3 "$wrapper/verify_bundle.py" "$source_dir/dist" "$app/public"
