// The client and the private reader share a numeric schema. Only a
// per-recording random receipt and the release revision use text on the wire.
export const version=8
export const limit=1450000, maxWindows=3600, maxSpikes=256
export const endpoint='https://highway-rides.triple6xseven.workers.dev/v1/ride'

export const areas=['Highway','Midnight Touge','Saffron Ridge','Foxfire Steps','Pearl Viaduct',
  'Violet Fang','Cloud Orchard','Ember Circuit','Last Aurora','Orchid Maze','Abyss Choir',
  'Signal East','Asterion','Helios Plaza','Glassline','Mount Lyra','Tape Beach','Night Basilica',
  'Solstice Square','Little Giant Wood','Orrery Court','Firefly Fen','Opal Garden','Ember Vale','Pearl Cathedral',
  'Saltglass Causeway','Kestrel Shelf','Vesper Relay','Sunline FM','Lantern Rest','Black Sun','Orbital Descent']
export const phases=['drive','pause','menu','garage','settings','room','events','race','results','replay','passResult','countdown','academy','lessonResult','touge']
export const views=['chase','close','bonnet','cockpit','driver']
export const profiles=['auto','eco','high','ultra','saver']
export const modes=['highway','city','cityPass','downhill','drift']
export const controls=['classic','sport','pro','adrenaline','downhill','noobies']
export const links=['solo','lan','global']
export const changes=['initial','profile','uncap','reserve','stall','pace30','recover','smaller','larger']
// Append only: historical 0 means unclassified, not PC. The v8 row width is unchanged.
export const devices=['other','ios','android','pc','console','unknown']
export const summaryColumns='platform,installed,viewportW,viewportH,dpr100,durationMs,draws,driveMs,fps10,p50,p95,p99,peakGapMs,drawLong50,paced30Ms,nearDraws,nearMs,farDraws,farMs,underruns,contextLosses,capSkips'.split(',')
export const columns=(
  'ms,windowMs,phase,mode,area,x,z,climb,kmh,yaw,view,handling,car,network,peers,nearestM,ping,warps,'+
  'callbacks,rendered,drawIntervals,driveMs,capSkips,maxGapMs,p50,p95,long50,callbackMax,lateMax,simMax10,submitMax10,hudMax10,gpu10,queueChecks,queueBusy,'+
  'profile,level,reserve,target,ceiling,width,height,aaSamples,adaptSeq,reason,shaders,geometries,textures,draws,triangles,peakDraws,peakTriangles,'+
  'passResident,passBuilt,passBuild10,passPeak10,passChunksDrawn,passFaces,passLights,ghostCars,ghostMask,ghostPrep10,'+
  'blocks,cold,warm,evicted,riderPrep,tilesKiB,uploadedKiB,water,heapMiB,contextLost,radioMs,underruns,sent,skipped,'+
  'ticks,stepsPeak,rain,fog,nitro,slip100,split,carPrep10,gamepad,shake,windowPeakGapAt,passRoadFaces,skyFaces,capMs,modeTransitions,ghostPrepCount,snow,storm,passLens,weatherFx,screenH,screenW,'+
  'direction,runMs,autoCap,callbackHz,valleyM,roadM,cityM,lightFx,reflections,shadowM,visibleVehicles,frameWorkMax10,otherWorkMax10,outsideFrameMax10,hiddenMs,scale,autoTarget,postFxAA'
).split(',')
export const spikeColumns=(
  'ms,gap10,sim10,submit10,hud10,late10,prevSim10,prevSubmit10,prevHud10,draws,triangles,passBuilt,'+
  'ghostCars,ghostMask,warps,level,target,mode,area,x,z,climb,kmh,yaw,window,work10,prevWork10,outsideFrame10,skips'
).split(',')

// v8 remains readable and upload-compatible with cached installations.
// v9 only appends fixed numeric fields: no identifiers or user text.
export const telemetryVersion=9
export const timingStages=Object.freeze([
  'diagnosticsStart','inputAndAudio','simulation','simulationStatsAndPacing',
  'adaptAndResize','cockpitPrep','gpuSetup','renderSubmit','drawStatsOverlay',
  'hudAndMarkers','diagnosticsEnd','fpsTail','unmarked','queuePoll','queueFence','captureSample',
  'downhillSectionBuild','downhillSectionWarm'
])
export const layoutOrientations=['portrait','landscape','square']
export const screenOrientations=['portrait-primary','portrait-secondary','landscape-primary','landscape-secondary']
export const actualProfiles=['auto','eco','high','ultra','saver','pc']
export const requestedAA=['auto','none','fxaa','msaa']
export const effectiveAA=['none','fxaa','msaa+fxaa']
export const pcTiers=['off','compact','full']
export const inputModes=['touch','thumb','wheel','motion','gamepad']
export const inputEvents=['pointerDown','pointerUp','pointerCancel','lostPointerCapture','focus','blur','visibility','visualResize']
export const effectBits=['surfaceMaps','normalMap','roughnessMap','materialAO','parallax','carFinish','fresnel','metalFlakes','foliage','sunShadows','water','ripples','caustics','planarReflection','fog','aerialDepth','godRays','lampScattering','directLighting','headlightSurfaces','volumetricSmoke','heatHaze','motionBlur','playerShadow','ssao','facadeDetail','dynamicReflections','bloom','rideVhs']
export const pcBits=['pcEffects','pcHeavyEffects','pcFullEffects','pcAmbientOcclusion','pcHeatHaze','pcHeatDepth','pcReflectionReady','pcIlluminatedSmoke','pcFacadeDetail','pcFleetMotion','pcShadowReady','titleTapeActive','rideTapeActive']
export const telemetryColumns=[...columns,...'layoutOrientation,screenOrientation,renderViewportW,renderViewportH,visualViewportW,visualViewportH,visualScale100,dprNow100,adaptiveEnabled,actualProfile,requestedAA,effectiveAA,requestedScale100,pcTier,pcBits,effectBits,gpuProbes,cameraFov10,orientationChanges,resizeEvents,inputMode,heldInputs,touchContacts,dragActive,wheelActive,manualDrive,gasLock,playerThrottle100,playerBrake100,pointerDown,pointerUp,pointerCancel,lostPointerCapture,focus,blur,visibility,visualResize,timedDraws,timedSkips,timedOther,externalHudCount,externalHudTotal10,externalHudMax10,externalResizeCount,externalResizeTotal10,externalResizeMax10'.split(','),
  ...timingStages.map(k=>k+'Total10'),...timingStages.map(k=>k+'Max10')]
export const telemetrySpikeColumns=[...spikeColumns,'layoutOrientation','renderViewportW','renderViewportH','dprNow100','adaptiveEnabled','actualProfile','effectiveAA','pcBits',
  ...['previous','skipped','current'].flatMap(prefix=>timingStages.map(k=>prefix+'_'+k+'10'))]
export function rideSchema(v){
  if(v===version)return {version,columns,summaryColumns,spikeColumns}
  if(v===telemetryVersion)return {version:telemetryVersion,columns:telemetryColumns,summaryColumns,spikeColumns:telemetrySpikeColumns}
  return null
}
