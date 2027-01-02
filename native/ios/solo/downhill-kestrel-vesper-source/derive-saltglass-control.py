#!/usr/bin/env python3
from pathlib import Path
import hashlib,sys
source,out=map(Path,sys.argv[1:]);raw=source.read_bytes();H=lambda b:hashlib.sha256(b).hexdigest()
assert H(raw)=='a487519b94791ffa196ac7fb705e572790c4a4c23f9e63ab46a2188920ef7a2a'
s=raw.decode()
for a,b in [('@main enum SaltglassChecks','enum SaltglassChecks'),('static func main()throws {\n        let args=CommandLine.arguments','static func main(arguments args:[String])throws {')]:
 assert s.count(a)==1;s=s.replace(a,b)
b=s.encode();assert H(b)=='cde1d90f237cb2c224c119fbb9270ade53cc73688c6af2e5e5d835b43e20aad1'
with out.open('xb') as f:f.write(b)
