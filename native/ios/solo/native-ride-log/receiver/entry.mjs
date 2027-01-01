import legacy from './legacy.mjs'
import {nativeRide} from './worker.mjs'
export default {fetch(request,env,ctx){
  if(new URL(request.url).pathname==='/v1/native-ride')return nativeRide(request,env)
  return legacy.fetch(request,env,ctx)
}}
