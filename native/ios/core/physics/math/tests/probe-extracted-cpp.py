#!/usr/bin/env python3
"""Independent exact-source baseline, without adding upstream C++ to the repo.

Supply the official Node v24.24.0 deps/v8/src/base/ieee754.cc (hash below)
and the generated angles.tsv. Extract only the original atan/atan2 functions,
compile with normal IEEE semantics and contraction OFF, compare to V8 and to
host libm. This is a source diagnostic, NOT the Swift native gate.
"""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile

if len(sys.argv) != 3:
    raise SystemExit('usage: probe-extracted-cpp.py ieee754.cc angles.tsv')
source_path, vectors = map(Path, sys.argv[1:])
raw = source_path.read_bytes()
assert hashlib.sha256(raw).hexdigest() == '1bf999809d4c4c1d31ad5ff3578d32614796f159e08b9e7782560d017721a0c2'
assert 0 < vectors.stat().st_size <= 40_000_000
source = raw.decode('utf-8')
# Preserve the original license/notice in the temporary reference source.
notice = source[:source.index('#include')]
start = source.index('double atan(double x) {')
end = source.index('/* cos(x)', start)
pre = r'''
#include <bit>
#include <cstdint>
#include <cmath>
#include <fstream>
#include <iostream>
#include <map>
#include <string>
#include <type_traits>
using std::bit_cast;
#define GET_HIGH_WORD(i,d) i=bit_cast<uint64_t>(d)>>32
#define GET_LOW_WORD(i,d) i=bit_cast<uint64_t>(d)&0xffffffffu
#define EXTRACT_WORDS(h,l,d) {GET_HIGH_WORD(h,d);GET_LOW_WORD(l,d);}
namespace Reference {
template<class T> T NegateWithWraparound(T x){return bit_cast<T>(0u-bit_cast<std::make_unsigned_t<T>>(x));}
int32_t SubWithWraparound(int32_t x,int32_t y){return bit_cast<int32_t>(uint32_t(x)-uint32_t(y));}
'''
post = r'''
}
struct Stats {int rows=0,sourceMismatch=0,libmMismatch=0,ratioMismatch=0;};
bool equal(double x,const std::string &e){return e=="nan"?std::isnan(x):bit_cast<uint64_t>(x)==std::stoull(e,nullptr,16);}
int main(int argc,char**argv){
 if(argc!=2)return 2;
 std::ifstream input(argv[1]);std::string line;std::getline(input,line);
 std::string op,group,a,b,e;std::map<std::string,Stats> stats;int failures=0;
 while(input>>op>>group>>a>>b>>e){
  if(op!="A"&&op!="B")return 3;
  double x=bit_cast<double>(std::stoull(a,nullptr,16)),y=bit_cast<double>(std::stoull(b,nullptr,16));
  double got=op=="A"?Reference::atan(x):Reference::atan2(x,y);
  double baseline=op=="A"?std::atan(x):std::atan2(x,y),ratio=op=="A"?std::atan(x):std::atan(x/y);
  for(std::string key:{std::string("TOTAL"),group}){
   auto&s=stats[key];s.rows++;s.sourceMismatch+=!equal(got,e);s.libmMismatch+=!equal(baseline,e);s.ratioMismatch+=!equal(ratio,e);
  }
  if(!equal(got,e)&&failures++<5)std::cerr<<op<<" "<<group<<" "<<a<<" "<<b<<" expected "<<e<<" got "<<std::hex<<bit_cast<uint64_t>(got)<<"\n";
 }
 std::cout<<"group rows extractedSourceMismatch libmMismatch nativeAtanRatioMismatch\n";
 for(auto&[key,s]:stats)std::cout<<key<<" "<<s.rows<<" "<<s.sourceMismatch<<" "<<s.libmMismatch<<" "<<s.ratioMismatch<<"\n";
 return failures||stats["TOTAL"].rows!=338234?1:0;
}
'''
with tempfile.TemporaryDirectory(prefix='v8-exact-extract-') as name:
    cpp = Path(name) / 'probe.cpp'
    executable = Path(name) / 'probe'
    cpp.write_text(notice + pre + source[start:end] + post)
    subprocess.run(['c++', '-std=c++20', '-O2', '-ffp-contract=off', '-fno-fast-math', str(cpp), '-o', str(executable)], check=True)
    subprocess.run([str(executable), str(vectors.resolve())], check=True)
