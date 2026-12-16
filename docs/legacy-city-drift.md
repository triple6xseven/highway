# Archived street line overlay

Retired display only. Scoring stays active.

~~~js
      if(flowing){
        const multiple=(1+.25*line.links).toFixed(2).replace(/0$/,'')
        arrow.hidden=true
        label=`${Math.round(line.points)} PTS  ×${multiple}  ·  ${Math.round(Math.abs(p.slip)*57.296)}°`
        message=line.ready>0?'Tap nitro · Catch the exit':
          line.reward>g.time?line.surge?'Afterglow · Exit boost':'Switch · +'+(90+line.links*35):
          line.deadline-g.time<1.2?'Link another turn':'Street line · '+metres(line.distance)
        hint.style.setProperty('--charge',String(line.ready?line.ready/.87:Math.min(1,(line.deadline-g.time)/1.34)))
      }
~~~

~~~css
#spotHint.flowing{
  overflow:hidden;text-align:center;min-width:min(15em,38vw);
  background:linear-gradient(112deg,#190f36ec,#350d39e3);border-color:#ff92e197;
  font-variant-numeric:tabular-nums;letter-spacing:.025em;justify-content:center;color:#ffda8b
}
#spotHint.flowing::after{
  content:"";position:absolute;bottom:0;left:0;right:0;height:3px;border-radius:4px;
  background:linear-gradient(90deg,#ff499a,#ffe4a8);transform:scaleX(var(--charge));transform-origin:left
}
#spotHint.primed{border-color:#4effed;color:#6bffe7;box-shadow:0 0 17px #68ffd65e}
#spotHint.primed::after{background:#53ffe1}
~~~
