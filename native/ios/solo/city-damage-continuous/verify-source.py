"""Retain every existing source gate; add the continuous-only witness."""
import hashlib, subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
old=(HERE.parent/'product-city-map'/'verify-source.sh').read_bytes()
assert hashlib.sha256(old).hexdigest()=='f5c72b0a0cc2071daa4c080128fcc629a0b8cc1bcfc22d003d425a896863a65a'
s=old.decode()
a='python3 -B native/ios/solo/product-city-map/verify-host.py "$owner" "$RUNNER_TEMP/map-candidate"'
b='python3 -B native/ios/solo/city-damage-continuous/capture.py "$owner" "$RUNNER_TEMP/continuous-oracle.json"\npython3 -B native/ios/solo/city-damage-continuous/probe-numeric.py "$owner" "$RUNNER_TEMP/continuous-oracle.json" "$RUNNER_TEMP/continuous-candidate" | tee "$RUNNER_TEMP/numeric.log"\ngrep -Fx \'ASHLEY_CITY_NUMERIC_CONTROL_PASS powSamples=11184 powDifferences=0 gainSamples=3 gainDifferences=1 pinnedGainExact=3 causeProven=false\' "$RUNNER_TEMP/numeric.log"\npython3 -B native/ios/solo/city-damage-continuous/verify-host.py "$owner" "$RUNNER_TEMP/continuous-candidate"'
assert s.count(a)==1
s=s.replace(a,b)
a='"$RUNNER_TEMP/drive-witness.json" | tee "$RUNNER_TEMP/host.log"'
assert s.count(a)==1
s=s.replace(a,'"$RUNNER_TEMP/drive-witness.json" "$RUNNER_TEMP/continuous-oracle.json" | tee "$RUNNER_TEMP/host.log"')
s+=r"""
grep -E '^ASHLEY_CITY_CONTINUOUS_DIAGNOSTIC strict=false originalTicks=11262 nativeComparedPrefix=7452 failedTick=7453 oldBoundary=5993 newOwnersReached=1 windowSwaps=[1-9][0-9]* peakResidents=[1-4] fullSourceScenes=[1-9][0-9]* observeOnly=[1-9][0-9]* comparisons=[1-9][0-9]* exact=[1-9][0-9]* activation=false actualDrawable=false physicalDevice=false$' "$RUNNER_TEMP/host.log"
grep -F 'ASHLEY_CITY_CONTINUOUS_STRICT_REFUSAL tick=7453 reason=new/7453 actual tyre/moment[0]' "$RUNNER_TEMP/host.log"
"""
subprocess.run(['bash','-n'],input=s,text=True,check=True)
subprocess.run(['bash','-s'],input=s,text=True,check=True)
