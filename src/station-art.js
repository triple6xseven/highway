// Single-stroke badges at 24px. No remote logos or artwork in the render loop.
const marks={
  chillsynth:'M3 13a9 9 0 0 1 18 0M3 13h18M5 10h14M7 7h10M2 17q2-2 5 0t5 0 5 0 5 0M6 20h12',
  plaza:'M4 20h16M6 17h12M7 17V9m5 8V9m5 8V9M3 7l9-4 9 4z',
  chillhop:'M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M7 6q-2-2 0-4m5 4q-2-2 0-4',
  nightride:'M2 13h20M2 9l4-3 6 7 5-6 5 4M8 3h7M3 21l6-8m12 8-6-8m-3 4v3',
  datawave:'M3 8h4V4h10v4h4v11H3zM6 12h1m10 0h1M6 16h12M12 9v4',
  spacesynth:'M4 11a8 8 0 1 1 1 5M3 16c-6 0 21-14 19-9 0 2-17 11-19 9M6 3H3v3',
  'd-notive':'M9 17V6l11-3v11M9 10l11-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m11-3a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
  darksynth:'M12 21L3 11 2 4l7 5 3-4 3 4 7-5-1 7zM7 12l3 2m4 0 3-2m-5 5v4',
  horrorsynth:'M6 17q-7-8 0-12 6-4 12 0 7 4 0 12h-2v4H8v-4zM6 10l4 2-3 1zM18 10l-4 2 3 1zM12 17v4',
  ebsm:'M3 7l9-5 9 5v10l-9 5-9-5zM14 5l-6 8h4l-2 6 6-9h-4z',
  rekt:'M4 20V4h11a5 5 0 1 1 0 10h-5m1 0 8 6M2 10h10',
  rektify:'M2 12h2l2-5 3 11 3-15 3 18 3-13 2 4h2',
  rektory:'M3 7l9-5 9 5-9 5zM3 12l9 5 9-5m-18 5 9 5 9-5',
  'flux-80s':'M4 5h16l2 2v10l-2 2H4l-2-2V7zM7 9h10v4H7zm0 10 2-3h6l2 3',
  'flux-b-funk':'M12 3a9 9 0 1 1-9 9 9 9 0 0 1 9-9zm0 6a3 3 0 1 1-3 3 3 3 0 0 1 3-3zM6 9l2-2m8 10 2-2',
  'flux-indie-disco':'M12 4a8 8 0 1 1-8 8 8 8 0 0 1 8-8Zm0 0v16M5 8h14M4 12h16M5 16h14M12 1v3',
  'flux-elektro':'M2 14h3l3-9 3 14 3-10 3 5h5m-3-7 2-2m-5-1 1-2',
  'flux-clubsandwich':'M6 14V8l3 2 3-2 3 2 3-2v6M3 14h18l-3 5H6zm2-9h2m5-2h1m4 2h2',
  'flux-berlin':'M3 21h18M3 17h3v-6h3v6h6v-8h3v8h3M12 21V5m-2 2 2-2 2 2M12 2v1',
  'flux-techno':'M3 20V4h18v16zm4-5h2v-5h2v5h2v-8h2v6h2m0 4h1',
  'flux-beach-house':'M2 17c3-4 5-4 8-2s6 2 12-1M2 21c3-4 5-4 8-2s6 2 12-1M6 10a6 6 0 0 1 12 0',
  'flux-electronic-chillout':'M3 17h4l3-7 4 7h7M3 21h18M15 5h6m-3-3v6M3 5h3',
  'flux-chillout':'M18 16A8 8 0 0 1 8 6a8 8 0 1 0 10 10ZM17 4v5m-2.5-2.5h5M21 11v2',
  classic:'M3 5h18v14H3zM8 14l-2 5m10-5 2 5m-10-5h8M7 9h2m6 0h2',
  afterglow:'M3 21L12 3l9 18-9-6zM4 3l16 2'
}
export const stationArt=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+(marks[id]||marks.afterglow)+'"/></svg>'
