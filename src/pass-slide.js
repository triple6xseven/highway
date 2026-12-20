// Fixed feedback categories for the pass HUD. They describe the existing
// judge; they are not score, record eligibility, or a new drift policy.
export const passSlide=Object.freeze({
  ready:0,spin:1,contact:2,air:3,progress:4,speed:5,angle:6,grip:7,hold:8,clean:9
})
export const passSlideLabels=Object.freeze([
  'Get rolling','Too sideways','Contact','Airborne','Forward only',
  'Build speed','Start a slide','Settle the car','Hold the slide',''
])
