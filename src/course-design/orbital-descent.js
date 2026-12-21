// A conventional 2.4 km descent built along the outside of an orbital station.
// Long-radius station bends expose Earth beyond the rail; flatter transfer
// runs join the steeper approaches to make each viewpoint playable in reverse.
// This is an ordinary solid road: no jumps, zero-g or platforming mechanics.
export default {
  revision:1,
  halfWidth:8.6,
  headings:[
    [0,0],[150,-.05],[365,.46],[530,.48],[700,-.11],
    [860,-.48],[1070,-.52],[1240,.08],[1410,.45],
    [1585,.41],[1770,-.21],[1930,-.43],[2100,-.24],
    [2250,.15],[2350,.06],[2400,0]
  ],
  vertical:{
    drop:91.2,
    harmonics:[[1,2.1],[2,-2.65],[3,.7],[5,.32]],
    crests:[[209,90,.32],[510,132,.72],[1020,190,1.6],[1366,90,.55],[1734,131,.73],[2209,140,.9]]
  },
  sections:[
    [0,'Departure Lock'],[175,'Service Monorail'],[365,'Habitation Arc'],[625,'Eclipse Transfer'],
    [860,'Earthrise Rail'],[1190,'Terminator Gantries'],[1505,'Far-side Relay'],
    [1810,'Reentry Sweep'],[2050,'Return Port']
  ],
  // The station and its transfer trusses are authored as scenery, not open
  // gaps or legacy mountain tunnels. The tyre ribbon never changes grip here.
  tunnels:[],
  bridges:[],
  lookouts:[[0,150],[840,1110],[2030,2370]]
}
