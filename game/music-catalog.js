// Full recordings supplied by the user. Keep the original filenames and use
// encoded URLs so spaces, punctuation and local file entry points all work.
globalThis.MYSTERY_MUSIC_TRACKS = [
  {id:'take-the-a-train',title:'Take the "A" Train',artist:'Duke Ellington',file:'Take the A Train · Duke Ellington .m4a'},
  {id:'take-five',title:'Take Five',artist:'The Dave Brubeck Quartet',file:'Take Five · The Dave Brubeck Quartet .m4a'},
  {id:'giant-steps',title:'Giant Steps',artist:'John Coltrane',file:'Giant Steps · John Coltrane .m4a'},
  {id:'strike-up-the-band',title:'Strike Up the Band',artist:'George Gershwin / Ella Fitzgerald',file:'Strike Up the Band · Ella Fitzgerald .m4a'},
  {id:'what-a-wonderful-world',title:'What a Wonderful World',artist:'Louis Armstrong',file:'What a Wonderful World · Louis Armstrong .m4a'},
  {id:'west-end-blues',title:'West End Blues',artist:'Louis Armstrong',file:'West End Blues · Louis Armstrong .mp3'},
  {id:'impressions',title:'Impressions',artist:'John Coltrane',file:'Impressions · John Coltrane .m4a'},
  {id:'stardust',title:'Stardust',artist:'Nat King Cole',file:'Stardust · Nat King Cole .m4a'},
  {id:'the-best-is-yet-to-come',title:'The Best Is Yet to Come',artist:'Frank Sinatra',file:'The Best Is Yet to Come · Frank Sinatra .m4a'},
].map(track=>({...track,src:'audio/music/'+encodeURIComponent(track.file)}));
