// Pixel-sized engraving rather than DOM/image loading: no fetch/decode in the recovery frame.
// The outside 37 columns mirror; the hood, face, halo and robe retain their own asymmetric light.
const engraving=`.........................................1
........................................191
........................................1991
..1....................................19891
.1611..................................199991
..16611.................................1991
..12566111...........................111191111
...125666611........................17888887771
...122566666111....................171111111117
....123556666661111111111111111....177111111111
....12235555866666666666663333311...11778888877
.....12233555566666666666666333331....111111111
.....1222335555555655555555555633311.....1
......1122235555555555553444666663331...131
........122233333353333446666444446431.137311.1
.......1111222333333344444464444444431137773311
......12222222233334444443333333344443177777313
.......1225522222222232222544443334443377777313
........122255555555555555444444333344377323734
.........11222455555554444444444433334372622334
...........112244544444444444444433333372223313
.............1124444444444444444443533332223313
............11222222224444443355335532333733112
...........122222244444444435533355322277777712
............11144444444433553333555322377777712
...............11113433355333335533322357734732
.................123333333333353333223355444333
................1233333332233333322213555464433
...............12222222111133333222113553464433
................1111111..1333222221.15553644445
.........................132221111..13353644433
.........................12111.......1133644311
..........................1............133431
........................................1131
..........................................1`.split('\n')
const palette=[0,0x2b1d49,0x493866,0x61528b,0x908bd1,0x8de7df,0xf6f7e4,0xffbd7e,0xfff0b0,0xff5992]
export const crestWidth=84,crestHeight=40,crestPoses=3

// Pack tucked / outstretched / settling into one texture. Inverse mapping keeps the individual
// stepped feathers closed even in the folded poses, rather than tearing holes in the artwork.
export function paintRecoveryCrest(){
  const data=new Uint8Array(crestWidth*crestHeight*crestPoses*4)
  for(let pose=0;pose<crestPoses;pose++)for(let y=0;y<crestHeight;y++)for(let x=0;x<crestWidth;x++){
    let sx=x,sy=y-2
    if(x<37||x>46){
      const right=x>46,local=right?83-x:x,reach=37-local
      const spread=pose===0?.73:pose===2?.94:1
      const from=37-Math.round(reach/spread)
      if(from<0)continue
      sx=right?83-from:from
      sy+=Math.round((pose===0?2:pose===2?-3:0)*reach/37)
    }
    const row=engraving[sy], index=row?.charCodeAt(sx<47?sx:83-sx)-48
    if(!(index>0))continue
    const rgb=palette[index],at=((crestHeight-1-y)*crestWidth*crestPoses+pose*crestWidth+x)*4
    data[at]=rgb>>>16;data[at+1]=(rgb>>>8)&255;data[at+2]=rgb&255;data[at+3]=255
  }
  return data
}
