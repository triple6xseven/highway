// Locally authored instrumental masters: see scripts/radio/render-drift.py.
// Same finite receiver/mixer as the curated playlists, but no provider,
// third-party recordings, network dependency or fabricated live metadata.
const track=(title,file)=>Object.freeze({title,artist:'Highway Afterglow Originals',
  url:'./radio-original/'+file+'.mp3'})
const station=(label,genre,tone,tracks)=>Object.freeze({label,genre,tone,local:true,tracks:Object.freeze(tracks)})
export const originalPlaylists=Object.freeze({
  'future-synth':station('Future Synth','Future synth / driving electro','#53e4ff',[
    track('Ion Oversteer','ion-oversteer'),track('Vector Bloom','vector-bloom')
  ]),
  'drift-phonk':station('Drift Phonk','Drift phonk / dark bass','#ff755d',[
    track('Carbon Sideslip','carbon-sideslip'),track('Blacktop Arc','blacktop-arc')
  ])
})
