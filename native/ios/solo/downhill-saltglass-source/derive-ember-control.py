#!/usr/bin/env python3
"""Derive the exact #83 Ember compatibility entry point without changing its assertions."""
from pathlib import Path
import hashlib,sys
source,out=map(Path,sys.argv[1:])
def digest(b):return hashlib.sha256(b).hexdigest()
raw=source.read_bytes()
assert digest(raw)=="b5cf0798b8b2e1780257ba54644031b4313df9b4b535d79dd93a4edaffa88c79"
s=raw.decode()
for old,new in (("@main enum EmberChecks","enum EmberChecks"),
                ("static func main()throws {","static func main(arguments:[String])throws {"),
                ("CommandLine.arguments","arguments")):
    assert s.count(old)==(5 if old=="CommandLine.arguments" else 1),(old,s.count(old))
    s=s.replace(old,new)
b=s.encode()
assert digest(b)=="2c220c95ac1e54662d9267e1e101739c58225af0024fedd2715493367540243e"
with out.open("xb") as f:f.write(b)
