// Position along the road in metres. The same profile feeds the vehicle
// and the renderer so suspension loads match the crests visible ahead.
export function arcadeHeight(s){
  return 8.6*Math.sin(s*.018-.6)+4.9*Math.sin(s*.033+.7)+12*Math.cos(s*.0087)
}
