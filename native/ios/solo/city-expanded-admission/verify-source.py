"""Superset of exact playability gates; selected archive and persistent route."""
import hashlib,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-playability'
p=OLD/'verify-source.py'
s=p.read_text()
needle='python3 -B native/ios/solo/city-playability/verify-host.py "$owner" "$RUNNER_TEMP/playability-host"'
assert s.count(needle)==1
s=s.replace(needle,'python3 -B native/ios/solo/city-expanded-admission/verify-host.py "$owner" "$RUNNER_TEMP/expanded-admission"')
needle='s+=r"""\n'
assert s.count(needle)==1
s=s.replace(needle,needle+"""grep -E '^ASHLEY_CITY_EXTENDED_PRODUCT_HOST_PASS selectedScope=38 legacyScope=36 packageNegatives=4 continuity=true savedCount=[1-9][0-9]* preservedFutureBits=true restart=true noPhysicalDevice=true$' "$RUNNER_TEMP/host.log"
python3 -B native/ios/solo/city-expanded-admission/compact-route.py "$RUNNER_TEMP/continuous-oracle.json" "$RUNNER_TEMP/apple-route.json"
""")
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'expanded_candidate_source'})
