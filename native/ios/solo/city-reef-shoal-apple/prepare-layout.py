#!/usr/bin/env python3
"""Only allow frozen source layout guard in isolated SDK probe; body exact."""
from pathlib import Path
import hashlib,sys
src,out=map(Path,sys.argv[1:])
b=src.read_bytes()
assert hashlib.sha256(b).hexdigest()=='3e0d975aad5a715a1a033cf0ce060eb42d80bf6ed84b45ec14a062a0906eef9e'
old=b'#if canImport(Metal) && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_SHOAL_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE'
new=b'#if canImport(Metal) && HIGHWAY_CITY_REEF_SHOAL_SOURCE_QUALIFICATION'
assert b.count(old)==1
p=b.replace(old,new,1);assert p.replace(new,old,1)==b
out.write_bytes(p)
print('SHOAL_SDK_PRIVATE_GUARD_ONLY_PASS',hashlib.sha256(p).hexdigest(),'inverse_exact=true')
