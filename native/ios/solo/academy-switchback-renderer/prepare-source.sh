#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");physical=$(realpath "$2");priorVisual=$(realpath "$3");fresh=$(realpath -m "$4");out=$(realpath -m "$5")
[[ ! -e "$fresh" && ! -e "$out" && "$fresh/" != "$repo/"* && "$out/" != "$repo/"* ]]
prior="$repo/native/ios/solo/academy-switchback-source"
python3 -B "$here/verify-physical-fixtures.py" "$physical"
printf '%s  %s\n' 5c13a2cdff78fa3872315b73e0faaca942d9811aa0010d81df82964ef43dc4e3 "$prior/VISUAL-SOURCE-MANIFEST.json" 40b4884da3fedef1ffbbc272914bd2ad95bb5a39533f64a961aca119dc91a303 "$prior/VISUAL-RESOURCE-MANIFEST.json" | sha256sum -c -
# Prior CI's exact original visual output is checked byte-for-byte, and the
# same locked original source functions are re-executed from the source pin.
python3 -B "$prior/verify-visual-resources.py" "$repo" "$priorVisual" --check-only
bash "$prior/prepare-visual-source.sh" "$repo" "$fresh"
cmp "$priorVisual/generated/MANIFEST.json" "$fresh/generated/MANIFEST.json"
cmp "$priorVisual/visual-resource-receipt.json" "$fresh/visual-resource-receipt.json"
mkdir -p "$out"
node --max-old-space-size=4096 "$here/generate-ride-visual-oracle.mjs" "$fresh" "$physical" "$out/ride-visual-oracle.json"
printf '%s  %s\n' e40b984f0ab7acf2308ad968b9b692310cc73da285c468911901c2658d86919f "$out/ride-visual-oracle.json" | sha256sum -c -
python3 -B "$here/make-switchback-metal.py" "$fresh/generated/shaders" "$out/SwitchbackScene.generated.metal"
cmp "$here/SwitchbackScene.metal" "$out/SwitchbackScene.generated.metal"
python3 -B "$here/prepare-assets.py" "$fresh/generated" "$repo" "$out/assets"
# This only publishes artifacts in the owner's GitHub CI, not an app/release.
cp "$fresh/generated/MANIFEST.json" "$out/ORIGINAL-VISUAL-MANIFEST.json"
cp "$fresh/visual-resource-receipt.json" "$out/ORIGINAL-VISUAL-RESOURCE-PROOF.json"
cp "$physical/MANIFEST.json" "$out/ORIGINAL-PHYSICS-MANIFEST.json"
python3 -B - "$here" "$out" <<'PY'
import json,hashlib,sys
from pathlib import Path
here,out=map(Path,sys.argv[1:]);m=json.loads((here/'PRIVATE-GRAPH.json').read_text());p=json.loads((here/'PROOF-PINS.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();r={'schema':'private-switchback-renderer-source-receipt-v1','sourceRevision':p['originalRevision'],'sourceTree':p['originalTree'],'rideVisualOracleSHA256':H((out/'ride-visual-oracle.json').read_bytes()),'MetalCandidateSHA256':H((out/'SwitchbackScene.generated.metal').read_bytes()),'physicsManifestSHA256':H((out/'ORIGINAL-PHYSICS-MANIFEST.json').read_bytes()),'visualManifestSHA256':H((out/'ORIGINAL-VISUAL-MANIFEST.json').read_bytes()),'assets':{str(x.relative_to(out/'assets')):H(x.read_bytes())for x in sorted((out/'assets').rglob('*'))if x.is_file()},'productActivation':False,'actualAppleExecution':False}
assert r['rideVisualOracleSHA256']==p['rideVisualOracle'] and r['MetalCandidateSHA256']==m['MetalCandidateSHA256'] and r['physicsManifestSHA256']==p['physicsManifest'] and r['visualManifestSHA256']==p['visualManifest'];(out/'SOURCE-RECEIPT.json').write_text(json.dumps(r,sort_keys=True,indent=2)+'\n');print('ACADEMY_RENDERER_EXACT_SOURCE_REGENERATED',r['rideVisualOracleSHA256'],r['MetalCandidateSHA256'],len(r['assets']),'asset files, no activation')
PY
