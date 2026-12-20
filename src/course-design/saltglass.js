// A low coastal run, not a mountain with a sea palette. Long holding arcs
// let the tidewall and sea stay in view. Only the raised levee asks for a
// deliberate direction change; the viaduct itself is fast and open.
export default {
  revision:2,
  headings:[
    [0,0],[130,0],[404,.17],[470,.17],
    [696,-.57],[902,-.57],[1068,-.40],[1152,-.40],
    [1310,.56],[1448,.56],[1630,.29],[1790,.29],
    [1960,-.31],[2080,-.31],[2286,0],[2400,0]
  ],
  vertical:{
    drop:31,
    harmonics:[[1,1.2],[2,-.42],[3,.19]],
    // Low crowns: a cut through the tidewall, the viaduct, a raised levee,
    // and finally the last harbour lip. These are not jump ramps.
    crests:[[434,98,.38],[839,180,.74],[1297,106,1.4],[2000,148,.53]]
  },
  sections:[
    [0,'Pump House Pier'],[130,'White Salt Flats'],[452,'Tidewall Sweep'],
    [696,'Sea Glass Viaduct'],[1068,'Breach Approach'],[1152,'Raised Levee'],
    [1450,'Mirror Sluices'],[1790,'Harbour Arc'],[2170,'Lantern Terminal']
  ],
  tunnels:[],
  bridges:[[704,1030]],
  lookouts:[[32,173],[1730,1860],[2250,2400]]
}
