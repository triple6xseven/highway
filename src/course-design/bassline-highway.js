// Bassline Highway: a six-lane expressway, not a reskinned mountain hairpin.
// Rolling descent, broad-radius flyovers and two rounded pulse ramps share
// one continuous centreline and one 2.4 km timed course.
export const basslineIndex=16
export const basslineHalfWidth=12.4
export const basslineRamps=Object.freeze([
  Object.freeze([770,24,1.20]),Object.freeze([1460,22,1])
])

export default {
  revision:2,
  halfWidth:basslineHalfWidth,
  headings:[
    [0,0],[160,0],[360,.62],[520,.62],[700,-.05],[840,-.05],
    [1000,-.66],[1160,-.44],[1350,0],[1530,0],[1710,.58],
    [1910,.58],[2120,-.28],[2320,0],[2400,0]
  ],
  vertical:{
    drop:104.8,
    harmonics:[[1,-5.7],[2,2.1],[3,-.74],[4,.45]],
    // (station, support radius, height). The existing polynomial supports
    // are C2 at both ends: no step, lip collision or unmodelled impulse.
    crests:[[418,108,.42],basslineRamps[0],basslineRamps[1],[1786,115,.48],[2205,84,.34]]
  },
  sections:[
    [0,'Signal Grid'],[160,'Skyline Flyover'],[520,'Crossfade Descent'],
    [840,'Chrome Sweep'],[1160,'Frequency Boulevard'],[1530,'Pulse Ramp'],
    [1910,'Sunset Peel'],[2200,'Final Drive']
  ],
  tunnels:[],bridges:[],lookouts:[[0,160],[360,520],[840,1160],[1350,1530],[2200,2400]]
}
