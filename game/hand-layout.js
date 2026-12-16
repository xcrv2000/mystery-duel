// Keep every title rail visible before allowing horizontal scrolling.
(() => {
  'use strict';
  const phone = document.getElementById('wr-phone');
  if (!phone) return;
  let frame;
  const observed = new WeakSet();
  const resize = new ResizeObserver(schedule);
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  }
  function layout() {
    for (const rail of phone.querySelectorAll('.vr-hand-scroll')) {
      if (!observed.has(rail)) { observed.add(rail); resize.observe(rail); }
      const cards = [...rail.querySelectorAll('.vr-hand-card')];
      if (!cards.length || !rail.clientWidth) continue;
      const css = getComputedStyle(rail);
      const width = cards[0].offsetWidth;
      const available = rail.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      // The art's title rail occupies 20.3% of its width. Leave extra room
      // for the border and antialiasing, including at phone sizes.
      const minimum = Math.ceil(width * .203) + 4;
      const step = cards.length < 2 ? width + 6 :
        Math.max(minimum, Math.min(width + 6, (available - width) / (cards.length - 1)));
      rail.style.setProperty('--hand-step', step + 'px');
      rail.style.setProperty('--hand-card-width', width + 'px');
      rail.dataset.overlap = String(step < width);
      const scrolling = width + step * (cards.length - 1) > available + .5;
      rail.closest('.vr-hand-dock').dataset.handScroll = String(scrolling);
      if (!scrolling) rail.scrollLeft = 0;
      cards.forEach((card, index) => card.style.setProperty('--hand-order', index + 1));
    }
  }
  new MutationObserver(schedule).observe(phone, {childList:true,subtree:true});
  resize.observe(phone);
  window.addEventListener('duel:render', schedule);
  window.TableHandLayout = {layout};
  schedule();
})();
