// Face positions on the approved v06 card faces, in a 250 × 375 coordinate
// space. Each entry is [centerX, centerY, width, height, optional angle].
// Portraits, reflections and holographic faces are included. The original
// PNGs stay untouched; both renderers place this SVG layer above the art.
(() => {
  'use strict';
  const positions = () => globalThis.MYSTERY_FACE_MARK_POSITIONS;
  const cache = new Map();
  function svg(id) {
    const signature = JSON.stringify(positions()[id] || []);
    if (cache.get(Number(id))?.signature === signature) return cache.get(Number(id)).layer;
    const content = (positions()[id] || []).map(([x,y,w,h,angle=0], face) => {
      let seed = Number(id)*167 + face*977;
      const random = () => {seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
      // Hasty, forceful zigzags double back across the face. Uneven pressure,
      // broken tips and overshooting slashes keep the ink visibly hand scrawled.
      const paths = [];
      const f = n => n.toFixed(1);
      for (let pass=0;pass<3;pass++) {
        const points=[];
        for (let i=0;i<6;i++) {
          const xx=(i%2 ? 1 : -1)*(27+random()*29);
          const yy=-46+i*17+(random()-.5)*25;
          points.push((i?'L':'M')+f(xx)+' '+f(yy));
        }
        paths.push('<path d="'+points.join(' ')+'" stroke-width="'+f(10+random()*10)+'" opacity="'+(pass===1?'.96':'.89')+'"/>');
      }
      for (let i=0;i<5;i++) {
        const direction=i%2 ? 1 : -1;
        const x=-55-random()*15, y=direction*(36+random()*32);
        paths.push('<path d="M'+f(x)+' '+f(y)+' L'+f(-5+random()*25)+' '+f((random()-.5)*35)+' L'+f(40+random()*31)+' '+f(-y+(random()-.5)*19)+'" stroke-width="'+f(2+random()*5)+'" opacity=".93"/>');
      }
      for (let i=0;i<13;i++) {
        const yy=-59+random()*121;
        const x=-61+random()*119;
        paths.push('<path d="M'+f(x)+' '+f(yy)+' l'+f(7+random()*27)+' '+f(-5-random()*25)+'" stroke-width="'+f(.8+random()*2)+'" opacity=".8"/>');
      }
      return `<g data-face="${face}" transform="translate(${x} ${y}) rotate(${angle-4}) scale(${w/100} ${h/100})">${paths.join('')}</g>`;
    }).join('');
    const layer=`<svg class="gx-face-marks" x="0" y="0" width="1024" height="1536" viewBox="0 0 250 375" aria-hidden="true" pointer-events="none"><g fill="none" stroke="#07080a" stroke-linecap="square" stroke-linejoin="bevel">${content}</g></svg>`;
    cache.set(Number(id),{signature,layer});
    return layer;
  }
  globalThis.MYSTERY_FACE_MARKS = {get faces() {return positions();},svg};
})();
