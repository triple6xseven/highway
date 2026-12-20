// Device family is best-effort, not a hardware identity. Read only the
// browser's existing coarse signals when the player starts a recording.
// Never request high-entropy hints, inspect a gamepad or transmit a UA.
import {devices} from './format.js'

export function rideDevice(nav={}){
  const ua=nav.userAgent||'', hint=nav.userAgentData?.platform||'', platform=nav.platform||''
  // Some console browsers also advertise Windows/X11 or Android.
  if(/\b(?:Xbox|PlayStation|Nintendo)\b/i.test([ua,hint,platform].join(' ')))return 'console'
  if(/\b(?:iPhone|iPad|iPod)\b/i.test(ua)||/^(?:iOS|iPadOS)$/i.test(hint)||
      /^(?:iPhone|iPad|iPod)$/i.test(platform)||platform==='MacIntel'&&nav.maxTouchPoints>1)return 'ios'
  if(/\bAndroid\b/i.test(ua)||/^Android$/i.test(hint))return 'android'
  // Touch or a connected gamepad does not make a Windows laptop a console.
  if(/^(?:Windows|macOS|Chrome OS|Linux)$/i.test(hint)||
      /\b(?:Windows NT|Macintosh|CrOS|X11)\b/i.test(ua)||
      /^(?:Win(?:32|64)|MacIntel|Linux (?:x86_64|i[3-6]86))$/i.test(platform))return 'pc'
  return 'unknown'
}
export const deviceCode=family=>devices.indexOf(family)
const labels={pc:'PC',android:'Android',console:'Console',ios:'iOS',unknown:'Unknown'}
export const deviceLabel=family=>labels[family]??'Unknown'
