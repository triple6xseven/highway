#!/usr/bin/env python3
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).parent
def source(repo):
 p=repo/'native/ios/solo/city-product-57/apple/AppleScope48.swift'
 raw=p.read_bytes();assert hashlib.sha256(raw).hexdigest()=='a857b1554e4d466ec078456dfa628999ab16797b7e3809c923b3ffb8e5c8322f'
 s=raw.decode();prefix=s[:s.index('        try autoreleasepool {\n        // Actual product')]
 prefix=prefix.replace('a.count==12','a.count==9').replace('func makeGPU()throws','func makeGPU(_ terrain:String)throws').replace('terrainLibrary:library("Terrain")','terrainLibrary:library(terrain)')
 route=s[s.index('        struct Hit:Decodable'):s.index('        struct Spec {')]
 return prefix+route+(HERE/'PairCapture.swift.txt').read_text()+'    }\n}\n'
if __name__=='__main__':
 repo,dst=map(Path,sys.argv[1:]);dst.write_text(source(repo))
