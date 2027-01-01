#!/usr/bin/env python3
"""Physical-only exact91 cannot enter the actual selected drawable factory."""
from pathlib import Path
import hashlib,json,sys
old,new=map(Path,sys.argv[1:]);assert not new.exists();sha=lambda b:hashlib.sha256(b).hexdigest();f={p.name:p.read_bytes()for p in old.iterdir()};digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());assert len(f)==347 and digest(f)=='66b22f820faf1d1a1bb746cd06dd85ed2e4216c69365f177b5e0a20b63dc8b13';n='CityPracticeStage.swift';s=f[n].decode();a='guard domain.available,physical.scope==domain.scope else{throw Failure.invalidStage}';assert s.count(a)==2;s=s.replace(a,'guard domain != .observed91,domain.available,physical.scope==domain.scope else{throw Failure.invalidStage}');f[n]=s.encode();new.mkdir();[(new/n).write_bytes(b)for n,b in f.items()];print('OBSERVED91_HARDENED_PHYSICAL_ONLY',digest(f),'bothDrawableFactoriesRefuse91=true')
