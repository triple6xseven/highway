// ORBIT PASS: Delivery Deck → Transfer Array → Earthward Gate.
// Dimensions are in metres, headings/phase in radians, periods in seconds.
// Long landings come before threats. Checkpoints always reset on a broad,
// unobstructed deck and do not demand a particular moving-obstacle phase.
const orbitTrack=Object.freeze({
  name:'Orbit Pass',width:14,finish:688,
  platforms:Object.freeze([
    Object.freeze({from:0,to:114,y:0,name:'Delivery Deck'}),
    Object.freeze({from:126,to:226,y:1.4,name:'Transfer Array'}),
    Object.freeze({from:244,to:352,y:2,name:'Recovery Beam'}),
    Object.freeze({from:374,to:472,y:4.2,name:'Wipeout Gantry'}),
    Object.freeze({from:495,to:588,y:.8,name:'Service Shelf'}),
    Object.freeze({from:614,to:696,y:3.4,name:'Earthward Gate'})
  ]),
  ramps:Object.freeze([
    Object.freeze({from:94,to:114,rise:3.7}),
    Object.freeze({from:206,to:226,rise:4.45}),
    Object.freeze({from:328,to:352,rise:5.8}),
    Object.freeze({from:454,to:472,rise:4.7}),
    Object.freeze({from:568,to:588,rise:5.2})
  ]),
  obstacles:Object.freeze([
    Object.freeze({s:35,x:-3.35,width:2.9,depth:3.1,height:1.3,style:'pod'}),
    Object.freeze({s:67,x:3.5,width:2.8,depth:3.3,height:1.35,style:'pod'}),
    Object.freeze({s:165,x:-1.55,width:3.3,depth:1.5,height:1.35,axis:'x',amplitude:1.8,period:3.7,phase:.7,style:'sweep'}),
    Object.freeze({s:189,x:3.35,width:2.9,depth:3.4,height:1.35,style:'pod'}),
    Object.freeze({s:302,x:0,width:2.85,depth:1.8,height:1.5,axis:'x',amplitude:4.15,period:4.1,phase:2.1,style:'sweep'}),
    Object.freeze({s:316,x:-3.8,width:2.35,depth:1.8,height:1.75,style:'scanner'}),
    Object.freeze({s:409,x:1,width:3.6,depth:2.5,height:1.7,axis:'x',amplitude:3.6,period:3.4,phase:1.2,style:'sweep'}),
    Object.freeze({s:437,x:-1,width:3.15,depth:2.05,height:1.55,axis:'x',amplitude:3.55,period:4.3,phase:3.05,style:'sweep'}),
    Object.freeze({s:553,x:-3.34,width:3.05,depth:3.25,height:1.75,style:'scanner'}),
    Object.freeze({s:640,x:1.4,width:3.25,depth:2.2,height:1.5,axis:'x',amplitude:3.35,period:3.3,phase:1.65,style:'sweep'}),
    Object.freeze({s:666,x:-2.95,width:2.95,depth:2.5,height:1.7,style:'pod'})
  ]),
  checkpoints:Object.freeze([
    Object.freeze({s:273,x:0,name:'Recovery Beam'}),
    Object.freeze({s:529,x:0,name:'Service Shelf'})
  ])
})
export {orbitTrack}
export default orbitTrack
