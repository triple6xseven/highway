"""Existing strict regressions plus explicit game-behavior qualification."""
import hashlib,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
old=(HERE.parent/'product-city-map'/'verify-source.sh').read_bytes()
assert hashlib.sha256(old).hexdigest()=='f5c72b0a0cc2071daa4c080128fcc629a0b8cc1bcfc22d003d425a896863a65a'
s=old.decode()
a='python3 -B native/ios/solo/product-city-map/verify-host.py "$owner" "$RUNNER_TEMP/map-candidate"'
b='python3 -B native/ios/solo/city-damage-continuous/capture.py "$owner" "$RUNNER_TEMP/continuous-oracle.json"\npython3 -B native/ios/solo/city-playability/verify-host.py "$owner" "$RUNNER_TEMP/playability-host"'
assert s.count(a)==1
s=s.replace(a,b)
a='"$RUNNER_TEMP/drive-witness.json" | tee "$RUNNER_TEMP/host.log"'
assert s.count(a)==1
s=s.replace(a,'"$RUNNER_TEMP/drive-witness.json" "$RUNNER_TEMP/continuous-oracle.json" | tee "$RUNNER_TEMP/host.log"')
s+=r"""
grep -Fx 'ASHLEY_CITY_GAMEPLAY_BOUNDS_NEGATIVES_PASS strictPreserved=true acceptedMicroscopic=2 refused=6' "$RUNNER_TEMP/host.log"
grep -E '^ASHLEY_CITY_PLAYABILITY_PASS ticks=11262 owners=8 newOwners=2 windowSwaps=[1-9][0-9]* peakResidents=[1-4] fullSourceScenes=[1-9][0-9]* observeOnly=[1-9][0-9]* comparisons=[1-9][0-9]* exact=[1-9][0-9]* maxPose=.+ maxGround=.+ maxControls=.+ maxTyres=.+ maxForces=.+ oldBoundary=5993 strictGateRetained=true activation=false actualDrawable=false physicalDevice=false$' "$RUNNER_TEMP/host.log"
grep -E '^ASHLEY_CITY_FAST_OBSERVE_PASS materialFrames=[1-9][0-9]* skippedMaterialFrames=[1-9][0-9]* avoidedUniformBytes=[1-9][0-9]* samePhysicsOwner=true qualityUnchanged=true$' "$RUNNER_TEMP/host.log"
"""
subprocess.run(['bash','-n'],input=s,text=True,check=True)
subprocess.run(['bash','-s'],input=s,text=True,check=True)
