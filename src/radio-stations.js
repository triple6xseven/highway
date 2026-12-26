// Order is also the controller/keyboard tuning order. Keep the original presets
// and IDs intact so the new channels don't change the default or existing cards.
const flux=(label,genre,tone,slug)=>({label,genre,tone,provider:'FluxFM',
  url:'https://channels.fluxfm.de/'+slug+'/externalembedflxhp/stream.mp3'})
// Original channels are rendered by the native synthesizer, not a radio
// provider/decoder. The optional collection groups the title-screen picker.
const original=(id,label,genre,tone,collection)=>({label,genre,tone,provider:'Afterglow Originals',localTrack:id,collection})
export const radioStations={
  chillsynth:{label:'Chillsynth',genre:'Chillwave',tone:'#63ffeb'},
  plaza:{label:'Nightwave Plaza',genre:'Vaporwave',tone:'#f593dd',provider:'Nightwave Plaza',
    url:'https://radio.plaza.one/mp3'},
  chillhop:{label:'Chillhop',genre:'Lo-fi beats',tone:'#ffa28c',provider:'FluxFM',
    url:'https://streams.fluxfm.de/Chillhop/mp3-128/streams.fluxfm.de/'},
  nightride:{label:'Synthwave',genre:'Outrun',tone:'#ff69a7'},
  datawave:{label:'Datawave',genre:'Electronica',tone:'#9ba5ff'},
  spacesynth:{label:'Spacesynth',genre:'Cosmic disco',tone:'#74ceff'},
  'd-notive':{label:'d.notive',genre:'Synth pop',tone:'#fb9afa'},
  darksynth:{label:'Darksynth',genre:'Dark electro',tone:'#db82ff'},
  horrorsynth:{label:'Horrorsynth',genre:'Horror wave',tone:'#ff737a'},
  ebsm:{label:'EBSM',genre:'Industrial',tone:'#ffa875'},
  rekt:{label:'REKT',genre:'Underground',tone:'#91c8ff'},
  rektify:{label:'Rektify',genre:'Bass',tone:'#b1ee84'},
  rektory:{label:'Rektory',genre:'Electronic',tone:'#d0b1ff'},
  // FluxFM publishes these channels for embedding/external players:
  // https://www.fluxfm.de/flux-musik-streams
  // Use its stable HTTPS MP3 entry points, not the expiring CDN redirects.
  'flux-80s':flux('80s','Retro pop','#ff9fcd','80s'),
  'flux-b-funk':flux('B Funk','Funk / soul','#ffc07e','b-funk'),
  'flux-indie-disco':flux('Indie Disco','Indie dance','#e9a1f4','indiedisco'),
  'flux-elektro':flux('ElektroFlux','Dance electronica','#c4a4ff','elektro-flux'),
  'flux-clubsandwich':flux('Clubsandwich','House / techno','#a7b5ff','clubsandwich'),
  'flux-berlin':flux('Sound of Berlin','Berlin club','#f5a1a1','sound-of-berlin'),
  'flux-techno':flux('Techno Underground','Underground techno','#f3ab7e','techno-underground'),
  'flux-beach-house':flux('Berlin Beach House','Deep house','#76f0d7','berlin-beach-house'),
  'flux-electronic-chillout':flux('Electronic Chillout','Ambient electronica','#93d4ff','electronic-chillout'),
  'flux-chillout':flux('Chillout Radio','Downtempo','#b7ed9f','chillout-radio'),
  // Original in-game channels: the existing audio clock and graph, no network.
  'iron-circuit':{label:'Iron Circuit',genre:'Industrial · EBM',tone:'#ff9d67',provider:'Afterglow Originals',localTrack:'iron-circuit'},
  'black-signal':{label:'Black Signal',genre:'Horror synth',tone:'#e96a9b',provider:'Afterglow Originals',localTrack:'black-signal'},
  'ghost-port':{label:'Ghost Port',genre:'Hacker techno',tone:'#68f4c9',provider:'Afterglow Originals',localTrack:'ghost-port'},
  // Append-only presets: earlier IDs, tuning order and remembered stations
  // are stable. Five sunset channels and five more energetic drift channels.
  'sunset-relay':original('sunset-relay','Sunset Relay','Sunset synthwave','#ffb18e','Sunset Drive'),
  'violet-coast':original('violet-coast','Violet Coast','Dreamwave','#b9a2ff','Sunset Drive'),
  'neon-horizon':original('neon-horizon','Neon Horizon','Retrowave','#ff84c9','Sunset Drive'),
  'lunar-drive':original('lunar-drive','Lunar Drive','Cosmic synth','#9ccaff','Sunset Drive'),
  'afterhours-bay':original('afterhours-bay','Afterhours Bay','Night synth','#79e0d1','Sunset Drive'),
  'drift-pulse':original('drift-pulse','Drift Pulse','Drift electro','#8cffb7','Drift Fuel'),
  'apex-current':original('apex-current','Apex Current','Electro drive','#82f3fc','Drift Fuel'),
  'redline-signal':original('redline-signal','Redline Signal','Turbo synth','#ff647b','Drift Fuel'),
  'midnight-boost':original('midnight-boost','Midnight Boost','Night techno','#c783ff','Drift Fuel'),
  'asphalt-velocity':original('asphalt-velocity','Asphalt Velocity','Fast outrun','#ffda7c','Drift Fuel')
}
export const stationURL=id=>radioStations[id]?.localTrack?null:radioStations[id]?.url||'https://stream.nightride.fm/'+id+'.mp3'
