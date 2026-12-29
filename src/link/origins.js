// Fixed deployment origins, not proof of player or app identity. The iOS
// wrapper has already stored saves under capacitor://localhost; keep that
// exact origin rather than moving its storage to a new hostname.
export const pagesOrigin='https://triple6xseven.github.io'
export const iosOrigin='capacitor://localhost'
// Native Lab is a separate Swift/Metal product. It never impersonates Pages
// or the Capacitor origin. This is a relay routing hint, not authentication.
export const nativeRelayOrigin='highway-native://localhost'

export function allowedGameOrigin(origin){
  return origin===pagesOrigin||origin===iosOrigin
}

// Only the WebSocket relay accepts the native product origin. HTTP CORS,
// leaderboard writes and diagnostics stay on the original two-origin gate.
export function allowedRelayOrigin(origin){
  return allowedGameOrigin(origin)||origin===nativeRelayOrigin
}

// Never enable the production relay merely because a development web app
// happens to run on localhost. The bridge is injected by Capacitor in the
// native main frame at document start. Check both the local URL and runtime.
function nativeIosGame(location,native){
  return location?.protocol==='capacitor:'&&location?.host==='localhost'&&
    native?.isNativePlatform?.()===true&&native?.getPlatform?.()==='ios'
}
export function productionGame(location,native){
  return location?.origin===pagesOrigin||nativeIosGame(location,native)
}

// An installed app's local bundle URL is not usable outside that device.
// Shared party/route links open the existing public game, not a local scheme.
// Development and ordinary Pages URLs keep their original path.
export function shareGameRoot(location,native){
  return nativeIosGame(location,native)?pagesOrigin+'/highway/':location.origin+location.pathname
}

// A browser may read the public GET leaderboard without an Origin header,
// but only the two exact origins are granted cross-origin browser access.
// The response varies by request, so cached headers cannot blend clients.
export function gameCors(request){
  const origin=request.headers.get('Origin')
  return {...allowedGameOrigin(origin)&&{'Access-Control-Allow-Origin':origin},
    'Vary':'Origin','Cache-Control':'no-store'}
}
