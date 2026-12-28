#!/usr/bin/env python3
"""Reproduce observed Mac V8 angle digests from the exact licensed C++ source.

This test is independent of the Swift module. Supply the official Node tag's
local ieee754.cc and the *Linux x64* generated V8 angles.tsv. Extract the
source's two original functions; for one candidate make only the proven
within-Horner/final-expression FMA sites explicit. Compile both with
implicit FMA disabled. Verify the strict original Linux rows/digests and
actual Mac-observed synthetic digests and logged real operand witnesses.
This is source evidence, not actual Swift or complete native physics parity.
"""
import hashlib
from pathlib import Path
import re
import subprocess
import sys
import tempfile

if len(sys.argv) != 3:
    raise SystemExit('usage: probe-statement-contraction.py ieee754.cc linux-x64-angles.tsv')
source_path, vectors = map(Path, sys.argv[1:])
raw = source_path.read_bytes()
assert hashlib.sha256(raw).hexdigest() == '1bf999809d4c4c1d31ad5ff3578d32614796f159e08b9e7782560d017721a0c2'
assert 0 < vectors.stat().st_size <= 40_000_000
source = raw.decode('utf-8'); notice = source[:source.index('#include')]
start = source.index('double atan(double x) {'); end = source.index('/* cos(x)', start)
strict = source[start:end]
contracted = strict
# Exact source statement boundaries: each Horner sum's multiply-add pair
# contracts, but the terminal multiplication of s1/s2 remains separate,
# as does s1+s2. These are direct arithmetic operations, not a fitted model.
for pattern, replacement in [
    (r's1 = z \* \(aT\[0\] \+[\s\S]*?\);',
     's1 = z * std::fma(w, std::fma(w, std::fma(w, std::fma(w, std::fma(w, aT[10], aT[8]), aT[6]), aT[4]), aT[2]), aT[0]);'),
    (r's2 = w \* \(aT\[1\] \+[\s\S]*?\);',
     's2 = w * std::fma(w, std::fma(w, std::fma(w, std::fma(w, aT[9], aT[7]), aT[5]), aT[3]), aT[1]);'),
    (re.escape('return x - x * (s1 + s2);'), 'return std::fma(-x, s1 + s2, x);'),
    (re.escape('z = atanhi[id] - ((x * (s1 + s2) - atanlo[id]) - x);'),
     'z = atanhi[id] - (std::fma(x, s1 + s2, -atanlo[id]) - x);'),
]:
    contracted, count = re.subn(pattern, replacement, contracted)
    assert count == 1, 'pinned source statement shape changed'
pre = r'''
#include <bit>
#include <cstdint>
#include <cmath>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <string>
#include <type_traits>
using std::bit_cast;
#define GET_HIGH_WORD(i,d) i=bit_cast<uint64_t>(d)>>32
#define GET_LOW_WORD(i,d) i=bit_cast<uint64_t>(d)&0xffffffffu
#define EXTRACT_WORDS(h,l,d) {GET_HIGH_WORD(h,d);GET_LOW_WORD(l,d);}
template<class T> T NegateWithWraparound(T x){return bit_cast<T>(0u-bit_cast<std::make_unsigned_t<T>>(x));}
int32_t SubWithWraparound(int32_t x,int32_t y){return bit_cast<int32_t>(uint32_t(x)-uint32_t(y));}
'''
post = r'''
void emit(double x){if(std::isnan(x))std::cout<<"nan";else std::cout<<std::hex<<std::setfill('0')<<std::setw(16)<<bit_cast<uint64_t>(x);}
int main(){char op;std::string a,b;
 while(std::cin>>op>>a>>b){
  if(op!='A'&&op!='B')return 2;
  double x=bit_cast<double>(std::stoull(a,nullptr,16)), y=bit_cast<double>(std::stoull(b,nullptr,16));
  emit(op=='A'?Separate::atan(x):Separate::atan2(x,y));std::cout<<'\t';
  emit(op=='A'?Contracted::atan(x):Contracted::atan2(x,y));std::cout<<'\n';
 }
}
'''
linux_raw='14c336b5511d34bd487da9689ba41d42941d648c22021916aea57dbcad86928d'
mac_raw='5cdcff155733b7235ddb3f155a7ff55ade2f95c878c0793cadd1572bd692d926'
linux_finite='88e05d960b9ada430e8a3f5226669622ffa97f8c8dd1fa55bc17bf0376633aeb'
mac_finite='d2eda64f18869f51b7620c3aefbfa9cd36ab052ff237bf5db03fdecc3ffa3223'
input_digest='4e91d134d732dfef888b85f398ce2a3e5856aab24f25e576c459c2d7a2f9124e'
raw_hashes=[hashlib.sha256(),hashlib.sha256()]; finite_hashes=[hashlib.sha256(),hashlib.sha256()]; inputs_hash=hashlib.sha256()
witness_path=Path(__file__).with_name('mac-observed-witness.tsv')
with tempfile.TemporaryDirectory(prefix='v8-statement-contract-') as name:
    d=Path(name); cpp=d/'probe.cpp'; executable=d/'probe'; operand_file=d/'operands.tsv'; result_file=d/'results.tsv'
    cpp.write_text(notice + pre + '\nnamespace Separate {\n' + strict + '\n}\nnamespace Contracted {\n' + contracted + '\n}\n' + post)
    subprocess.run(['c++','-std=c++20','-O2','-ffp-contract=off','-fno-fast-math',str(cpp),'-o',str(executable)],check=True)
    witnesses=[]
    with witness_path.open() as f:
        for line in f:
            if line.startswith('#'): continue
            witnesses.append(line.split())
    assert len(witnesses)==24
    with operand_file.open('w') as f, vectors.open() as v:
        next(v)
        for line in v:
            op, group, a, b, e=line.split(); f.write(f'{op}\t{a}\t{b}\n')
        for n,op,g,a,b,e,previous in witnesses: f.write(f'{op}\t{a}\t{b}\n')
    with operand_file.open('rb') as i,result_file.open('wb') as o:
        subprocess.run([str(executable)],stdin=i,stdout=o,check=True)
    count=synthetic=finite=diff=0
    with vectors.open() as v,result_file.open() as r:
        next(v)
        for line in v:
            op,g,a,b,e=line.split(); separate, fused=next(r).split();count+=1
            assert separate==e, ('strict Linux source mismatch',count,op,g,a,b,separate,e)
            if g.startswith('source/'): continue
            synthetic+=1; diff+=separate!=fused
            p=f'{op}\t{g}\t{a}\t{b}'
            outputs=[(p+'\t'+z+'\n').encode() for z in [separate,fused]]
            for h,out in zip(raw_hashes,outputs):h.update(out)
            if all(int(z,16)&0x7ff0000000000000!=0x7ff0000000000000 for z in [a,b]):
                finite+=1; inputs_hash.update((p+'\n').encode())
                for h,out in zip(finite_hashes,outputs):h.update(out)
        for n,op,g,a,b,e,previous in witnesses:
            separate,fused=next(r).split()
            assert separate==previous and fused==e, ('actual Mac CI row mismatch',n,op,g,a,b,separate,fused,previous,e)
        assert not r.read(), 'unexpected output rows'
assert (count,synthetic,finite,diff)==(338234,303058,302735,153)
assert [h.hexdigest() for h in raw_hashes]==[linux_raw,mac_raw]
assert [h.hexdigest() for h in finite_hashes]==[linux_finite,mac_finite]
assert inputs_hash.hexdigest()==input_digest
print('PASS exact original source: 338234 Linux rows; 303058 synthetic rows, 153 contracted differences; 302735 finite operands; 24 actual Mac CI witnesses')
print('Linux raw/finite',linux_raw,linux_finite)
print('Mac raw/finite',mac_raw,mac_finite)
print('identical finite inputs',input_digest)
