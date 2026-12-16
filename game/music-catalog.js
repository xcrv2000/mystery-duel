// Full recordings supplied by the user. Keep the original filenames and use
// encoded URLs so spaces, punctuation and local file entry points all work.
globalThis.MYSTERY_MUSIC_TRACKS = [
  {id:'take-the-a-train',gainDb:-7.53,title:'Take the "A" Train',artist:'Duke Ellington',file:'Take the A Train · Duke Ellington .m4a'},
  {id:'take-five',gainDb:-4.53,title:'Take Five',artist:'The Dave Brubeck Quartet',file:'Take Five · The Dave Brubeck Quartet .m4a'},
  {id:'giant-steps',gainDb:-2.85,title:'Giant Steps',artist:'John Coltrane',file:'Giant Steps · John Coltrane .m4a'},
  {id:'strike-up-the-band',gainDb:-10.45,title:'Strike Up the Band',artist:'George Gershwin / Ella Fitzgerald',file:'Strike Up the Band · Ella Fitzgerald .m4a'},
  {id:'west-end-blues',gainDb:-2.57,title:'West End Blues',artist:'Louis Armstrong',file:'West End Blues · Louis Armstrong .mp3'},
  {id:'impressions',gainDb:5.33,title:'Impressions',artist:'John Coltrane',file:'Impressions · John Coltrane .m4a'},
  {id:'stardust',gainDb:-3.73,title:'Stardust',artist:'Nat King Cole',file:'Stardust · Nat King Cole .m4a'},
].map(track=>({...track,src:'audio/music/'+encodeURIComponent(track.file)}));
