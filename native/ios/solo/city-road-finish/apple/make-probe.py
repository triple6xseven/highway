#!/usr/bin/env python3
from pathlib import Path
import hashlib,sys
p,out=map(Path,sys.argv[1:]);s=p.read_bytes();assert hashlib.sha256(s).hexdigest()=='2da9e96143d86c8e4392d0af7f030eb510ac464e65a3db3fed0fb0632340a30e';s=s.decode().split('        // One executable/compilation; each real Stage gets its own fresh')[0];assert s.count('a.count==11')==1;s=s.replace('a.count==11','a.count==10');a='''        #if HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE
        let expectedProduct=CityExpandedWorldDomain.extended41
        let domain=CityExpandedWorldDomain.product
        #else
        let expectedProduct=CityExpandedWorldDomain.extended39
        let domain=CityExpandedWorldDomain.extended41
        #endif''';b='''        let expectedProduct=CityExpandedWorldDomain.extended41
        let domain=CityExpandedWorldDomain.product''';assert s.count(a)==1;s=s.replace(a,b);assert s.count('func makeGPU()throws')==1 and s.count('terrainLibrary:library("Terrain")')==1;s=s.replace('func makeGPU()throws','func makeGPU(_ terrainName:String="Terrain")throws').replace('terrainLibrary:library("Terrain")','terrainLibrary:library(terrainName)');out.write_text(s+(Path(__file__).parent/'RoadTail.swift.txt').read_text())
