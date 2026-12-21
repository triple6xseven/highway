// The Helios transfer line is a conventional 2.4-km descent suspended
// outside an orbital station. Its crossfall reversals connect supported
// banks; they never invert the pavement or leave a gap between platforms.
export default {
  revision:2,
  halfWidth:8.6,
  headings:[
    [0,0],[86,-.03],[220,0],[304,.43],[414,.76],[520,.68],
    [624,.11],[729,-.55],[860,-.87],[956,-.84],[1094,-.54],
    [1216,-.52],[1324,-.08],[1420,.53],[1540,.85],[1648,.56],
    [1760,-.17],[1870,-.69],[1985,-.83],[2095,-.55],[2205,-.08],
    [2315,.11],[2360,.06],[2400,0]
  ],
  // Radians, positive when the right-hand edge is higher. The road falls
  // inward at each big apex and rolls through neutral between opposing banks.
  bank:[
    [0,0],[153,0],[220,-.10],[309,-.37],[401,-.39],[497,-.08],
    [548,.14],[650,.40],[749,.42],[855,.18],[947,.01],[1034,-.12],
    [1135,-.08],[1205,-.025],[1317,-.31],[1415,-.42],[1485,-.28],
    [1537,0],[1629,.33],[1740,.42],[1848,.39],[1955,.14],[2010,-.08],
    [2100,-.35],[2205,-.31],[2278,-.13],[2370,0],[2400,0]
  ],
  vertical:{
    drop:108,
    harmonics:[[1,2.4],[2,-1.62],[3,.68],[5,.32]],
    crests:[[205,94,.32],[510,132,.72],[1020,190,1.46],[1366,90,.5],[1734,131,.73],[2209,140,.9]]
  },
  sections:[
    [0,'Helios Launch'],[205,'Solar Bank'],[493,'Switchback Truss'],[860,'Earthfall'],
    [1120,'Observation Arc'],[1280,'Habitat Spiral'],[1560,'Crossover Rail'],
    [1900,'Terminator Sweep'],[2220,'Return Spine']
  ],
  tunnels:[],
  bridges:[],
  lookouts:[[0,150],[840,1110],[2030,2370]]
}
