// Compatibility entry: all room screens now use the accepted shared UI.
(() => {
  const url=new URL('index.html',location.href);
  const room=new URLSearchParams(location.search).get('room') || '';
  if(room) url.searchParams.set('room',room);
  else url.searchParams.set('create','1');
  location.replace(url.href);
})();
