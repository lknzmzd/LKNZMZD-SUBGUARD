export const outlines={
  arrow:'M4 12h16m-7-7 7 7-7 7',play:'M7 4v16l13-8z',download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  copy:'M9 9h11v12H9zM15 5V3H4v12h2',check:'m5 12 4 4 10-10',back:'M20 12H4m7-7-7 7 7 7',
  bell:'M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 20q2 2 4 0',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8m0 4h-5v4h5',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6C12 12.5 12 13 12 14m0 3h.01',
  scan:'M3 9V5a2 2 0 0 1 2-2h4M15 3h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4M9 21H5a2 2 0 0 1-2-2v-4m0-3h18',
  plus:'M12 4v16M4 12h16',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9h.01',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2',
  right:'m9 6 6 6-6 6',search:'M18 10.5A7.5 7.5 0 1 1 3 10.5 7.5 7.5 0 1 1 18 10.5M16 16l5 5',
  close:'M6 6l12 12M6 18 18 6', external:'M14 4h6v6M20 4 10 14M10 5H5v14h14v-5',
  paste:'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6m-6 4h4',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  // Distinct glyphs for the synthetic demo services.
  reel:'m8 5 11 7-11 7z',box:'M12 3 3 8l9 5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
  sun:'M12 2v20M7 3l10 18M3 7l18 10M2 12h20M3 17 21 7M7 21 17 3',
  sound:'M3 12h.2M7 8v8m5-13v18m5-14v10m4-7v4',
  peak:'m2 18 6-12 5 10m-3 2 6-12 6 12z',planet:'M19 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0M5 11C-6 22 17 15 21 8q2-4-4-2'
}
export const symbols='<svg width="0" height="0" class="symbols" aria-hidden="true"><defs>'+Object.entries(outlines).map(([k,d])=>'<symbol id="i-'+k+'" viewBox="0 0 24 24"><path d="'+d+'"/></symbol>').join('')+'</defs></svg>'
export function waves(){
  const strokes=[]
  for(let i=0;i<38;i++){
    const t=i/37
    strokes.push('<path d="M 0 '+(226-30*t)+' C 225 '+(314-160*t)+' 312 '+(-88+318*t)+' 455 '+(64+128*t)+' S 607 '+(35-120*t)+' 735 '+(35-38*t)+'"/>')
  }
  return '<svg class="waves" viewBox="0 0 640 224" preserveAspectRatio="none" fill="none" aria-hidden="true"><defs><linearGradient id="wave"><stop stop-color="#8276ff" stop-opacity="0"/><stop offset=".50" stop-color="#a49cff" stop-opacity=".33"/><stop offset="1" stop-color="#c1b6ff" stop-opacity=".8"/></linearGradient></defs><g stroke="url(#wave)" stroke-width="1">'+strokes.join('')+'</g></svg>'
}
