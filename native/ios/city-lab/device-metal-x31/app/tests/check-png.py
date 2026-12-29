"""Independent stdlib PNG reader: RGBA bytes must roundtrip exact raw BGRA.
Tests transparent RGB, partial alpha, full image with multiple deflate blocks.
"""
from pathlib import Path
import hashlib, struct, sys, zlib
root=Path(sys.argv[1])
for base,png_name,w,h in [('source','proof',852,393),('tiny','tiny',2,2)]:
    source=(root/(base+'.bgra')).read_bytes();png=(root/(png_name+'.png')).read_bytes()
    assert png[:8]==b'\x89PNG\r\n\x1a\n';pos=8;chunks=[]
    while pos<len(png):
        n,=struct.unpack_from('>I',png,pos);tag=png[pos+4:pos+8];b=png[pos+8:pos+8+n];crc,=struct.unpack_from('>I',png,pos+8+n)
        assert len(b)==n and zlib.crc32(tag+b)&0xffffffff==crc
        chunks.append((tag,b));pos+=n+12
    assert pos==len(png) and [t for t,b in chunks]==[b'IHDR',b'sRGB',b'IDAT',b'IEND']
    assert struct.unpack('>IIBBBBB',chunks[0][1])==(w,h,8,6,0,0,0) and chunks[1][1]==b'\x00'
    rgba=zlib.decompress(chunks[2][1]);assert len(rgba)==h*(w*4+1)
    reconstructed=bytearray()
    for y in range(h):
        row=rgba[y*(w*4+1):(y+1)*(w*4+1)];assert row[0]==0
        for i in range(1,len(row),4):reconstructed.extend((row[i+2],row[i+1],row[i],row[i+3]))
    assert reconstructed==source
    assert any(source[i+3]==0 and any(source[i:i+3]) for i in range(0,len(source),4))
    assert any(0<source[i+3]<255 for i in range(0,len(source),4))
    print('Independent PNG decode:',w,h,len(source),'exact BGRA bytes incl transparent RGB & partial alpha; SHA',hashlib.sha256(source).hexdigest())
