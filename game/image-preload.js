// Warm lightweight images in idle time, never before the first screen appears.
(() => {
  'use strict';
  const loaded = new Set(), queued = new Set(), queue = [];
  let active = 0, scheduled = false;
  const limited = () => navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType || '');
  function pump() {
    scheduled = false;
    if (document.hidden) return;
    while (active < 2 && queue.length) {
      const source = queue.shift(); active++;
      const image = new Image(); image.decoding='async'; image.fetchPriority='low';
      const finish = () => {active--; queued.delete(source); loaded.add(source); schedule();};
      image.onload=finish; image.onerror=()=>{active--; queued.delete(source); schedule();}; image.src=source;
    }
  }
  function schedule() {
    if (scheduled || !queue.length) return;
    scheduled = true;
    if (window.requestIdleCallback) requestIdleCallback(pump,{timeout:2500});
    else setTimeout(pump,350);
  }
  function cards(ids) {
    if (limited()) return;
    for (const id of ids) {
      const card=MYSTERY_CARDS.find(card=>card.id===Number(id)), source=card?.preview||card?.face;
      if (source && !loaded.has(source) && !queued.has(source)) {queue.push(source);queued.add(source);}
    }
    schedule();
  }
  window.addEventListener('duel:render',event=>{
    if (event.detail.screen==='home') cards([1,6,7,12,17,26,32,34,35,38]);
    if (['library','editor'].includes(event.detail.screen)) cards(MYSTERY_CARDS.map(card=>card.id));
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){scheduled=false;schedule();}});
  globalThis.DuelImagePreload={cards};
})();
