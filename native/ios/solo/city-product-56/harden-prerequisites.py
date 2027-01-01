#!/usr/bin/env python3
"""Optional fail-closed prerequisite patch, independently pinned; not shipping."""
from pathlib import Path
import sys
from overlay41 import digest
old,new=map(Path,sys.argv[1:]);f={p.name:p.read_bytes() for p in old.iterdir()};assert digest(f)=='dfff3bfcdb6547570d716b0db9211340daade04d7029da236a45d681329700cd';assert not new.exists()
a,b='HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
for name,op,n in [('CityTileArchive.swift','#elseif ',1),('CityTileArchive.swift','#if ',1),('CityHeliosProductBindingX44.swift','#elseif ',1)]:
 s=f[name].decode();x=op+a+'\n';y=op+b+'\n';assert s.count(x)==n;f[name]=s.replace(x,y).encode()
new.mkdir();[(new/n).write_bytes(v) for n,v in f.items()]
print('ASHLEY_CITY_SCOPE41_PREREQUISITE_LOCK original=dfff3bfcdb6547570d716b0db9211340daade04d7029da236a45d681329700cd hardened='+digest(f))
