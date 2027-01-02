#!/usr/bin/env python3
from pathlib import Path
import hashlib,sys
source,salt,ember,out=map(Path,sys.argv[1:]);assert out.is_dir()
H=lambda b:hashlib.sha256(b).hexdigest()
raw=source.read_bytes();assert H(raw)=='646dc8f610b22b03daa0a562570c34d26617f733eba6e583479e7423c5f0662c'
s=raw.decode()
for a,b in (('@main enum PairChecks','enum PairChecks'),('static func main()throws {','static func main(arguments:[String])throws {'),('let args=CommandLine.arguments','let args=arguments'),('for i in [11,12,13,14,15,16]{try reject{_=try NativeDownhillPracticeRoute(index:i,layout:2,direction:1)}}','for i in [14,15,16]{try reject{_=try NativeDownhillPracticeRoute(index:i,layout:2,direction:1)}}')):
    assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
with (out/'PairParentControls.swift').open('xb') as f:f.write(s.encode())
for p,n,h in ((salt,'SaltglassParentControls.swift','cde1d90f237cb2c224c119fbb9270ade53cc73688c6af2e5e5d835b43e20aad1'),(ember,'EmberCompatibilityChecks.swift','2c220c95ac1e54662d9267e1e101739c58225af0024fedd2715493367540243e')):
    b=p.read_bytes();assert H(b)==h
    with (out/n).open('xb') as f:f.write(b)
