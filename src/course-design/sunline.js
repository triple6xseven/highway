// Sunline FM. An open 2.4 km solo descent from the prism gates into
// a sun-facing salt sea. Long curves carry speed; the later compound bend
// changes radius without the quick left-right rhythm of the older passes.
export default {
  revision:2,
  halfWidth:8.9,
  headings:[
    [0,0],[182,0],[426,-.60],[528,-.64],[650,-.41],[809,.18],
    [1013,.58],[1110,.58],[1323,-.24],[1468,-.31],[1662,.10],
    [1846,.04],[2064,.48],[2153,.42],[2312,0],[2400,0]
  ],
  vertical:{
    drop:43.2,
    harmonics:[[1,3.8],[2,-1.13],[3,.46]],
    crests:[[418,108,.62],[887,172,1.08],[1455,113,.42],[1786,156,.72],[2218,86,.32]]
  },
  sections:[
    [0,'Prism Gate'],[182,'Cassette Bluffs'],[510,'Mirage Locks'],[809,'Glasswater Viaduct'],
    [1110,'Afterimage Sweep'],[1524,'Pink Meridian'],[1850,'Chromatic Narrows'],[2154,'Sunlock Terminal']
  ],
  tunnels:[],
  bridges:[[816,1064],[1680,1896]],
  lookouts:[[0,182],[556,682],[1120,1218],[1604,1850],[2228,2400]]
}
