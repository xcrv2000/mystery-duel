(() => {
  'use strict';
  const sizes = {
    normal:{label:'标准',text:1,cards:1},
    large:{label:'大',text:1.15,cards:1.18},
    xlarge:{label:'特大',text:1.3,cards:1.36},
  };
  const colors = {classic:'经典红黑',forest:'柔和墨绿',paper:'暖纸浅色'};
  let value = {fontSize:'normal',colorMode:'classic'}, key;
  function apply() {
    const root = document.getElementById('mystery-wireframe-review');
    const size = sizes[value.fontSize];
    root.dataset.fontSize = value.fontSize;
    root.dataset.colorMode = value.colorMode;
    document.documentElement.dataset.colorMode = value.colorMode;
    root.style.setProperty('--font-scale',size.text);
    root.style.setProperty('--card-scale',size.cards);
    window.dispatchEvent(new CustomEvent('duel:preferences',{detail:{...value}}));
  }
  function init(storageKey) {
    key = storageKey;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (sizes[saved?.fontSize]) value.fontSize = saved.fontSize;
      if (colors[saved?.colorMode]) value.colorMode = saved.colorMode;
    } catch {}
    apply();
    return api;
  }
  function set(name, choice) {
    if (name==='fontSize' && !sizes[choice] || name==='colorMode' && !colors[choice] || !['fontSize','colorMode'].includes(name)) return;
    value = {...value,[name]:choice};
    try {localStorage.setItem(key,JSON.stringify(value));} catch {}
    apply();
  }
  const api = {init,set,sizes,colors,get value(){return {...value};}};
  globalThis.DuelPreferences = api;
})();
