// Lantern Rest: a quiet descent toward a dark tarn, not a drift gate or a
// string of switchback challenges. Let the road reveal warm windows slowly.
export default {
  revision:2,
  halfWidth:6.4,
  headings:[
    [0,0],[72,0],[182,-.22],[318,-.70],[432,-.73],[546,-.25],[660,.15],[770,.22],
    [910,.15],[1020,.38],[1120,1.02],[1228,.82],[1380,.50],[1510,-.08],[1650,-.08],
    [1770,.24],[1882,-.53],[1980,-.60],[2080,-.11],[2210,.42],[2330,0],[2400,0]
  ],
  vertical:{
    drop:111,
    harmonics:[[1,-4.8],[2,1.95],[3,.90],[6,-.18]],
    crests:[[188,52,.28],[594,70,.36],[835,43,.30],[1280,65,.60],[1610,65,.46],[2060,55,.31]]
  },
  sections:[
    [0,'Last Lamplight'],[188,'Pines at Rest'],[388,'Closed Tea House'],
    [690,'Snow Gallery'],[818,'Blue Hour Cut'],[990,'Hearth Bend'],
    [1290,'Listening Pines'],[1512,'Mirror Tarn'],[1790,'Reedwater Arc'],[2160,'Dying Embers']
  ],
  tunnels:[[818,962]],
  bridges:[[1512,1760]],
  lookouts:[[0,146],[362,444],[1280,1438],[1824,1932],[2160,2400]]
}

export const lanternRestSky=[0x30414d,0x829494,0x112036,'Pine silhouettes · Amber windows']
export const lanternRestMarks=Object.freeze([
  [43,1,'keeper'],[404,1,'kiosk'],[746,-1,'gallery'],[1035,-1,'kiln'],[1370,1,'benches'],[1872,1,'benches']
].map(Object.freeze))
export const lanternTarn=Object.freeze({from:1488,to:1840,height:-87})
