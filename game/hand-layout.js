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
    fitPanels();
  }
  function fitPanels() {
    const root=phone.closest('#mystery-wireframe-review');
    const enlarged=root.dataset.fontSize && root.dataset.fontSize!=='normal';
    for(const panel of phone.querySelectorAll('.ar-target-cue,.ar-card-picker,.ar-support,.ar-rearrange,.ar-investigation,.ar-redeploy-notice')){
      if(!enlarged){
        if(panel.dataset.sizeFitted){
          for(const key of ['top','bottom','left','right','transform','min-height','max-height','max-width','overflow-y'])panel.style.removeProperty(key);
          delete panel.dataset.sizeFitted;
        }
        continue;
      }
      const base=phone.getBoundingClientRect(),seats=phone.querySelector('.vr-tabletop-seats')?.getBoundingClientRect(),hand=phone.querySelector('.vr-hand-dock')?.getBoundingClientRect();
      if(!seats || !hand)continue;
      const sideHand=hand.left>base.left+base.width*.5 && hand.top<seats.bottom+5;
      const turn=phone.querySelector('.vr-turn-bar').getBoundingClientRect();
      const labels=[...phone.querySelectorAll('.vr-column-label')].map(node=>node.getBoundingClientRect().bottom);
      const start=sideHand?Math.max(seats.bottom+5,...labels)+5:seats.bottom+5;
      const end=sideHand?turn.top-8:hand.top-8,available=Math.max(40,end-start);
      panel.style.minHeight='0';panel.style.maxHeight=available+'px';panel.style.overflowY='auto';
      if(sideHand){
        panel.style.maxWidth=Math.max(100,hand.left-base.left-20)+'px';
        panel.style.left=panel.classList.contains('ar-investigation')?'8px':(hand.left-base.left)/2+'px';
        panel.style.right='auto';
        panel.style.transform=panel.classList.contains('ar-investigation')?'none':'translateX(-50%)';
      }else{
        for(const key of ['left','right','max-width'])panel.style.removeProperty(key);
        // Support and rearrange panels already use left/right insets. Applying
        // a centering transform to them would cut half the window off-screen.
        panel.style.transform=panel.matches('.ar-investigation,.ar-support,.ar-rearrange')?'none':'translateX(-50%)';
      }
      panel.style.bottom='auto';
      const rect=panel.getBoundingClientRect();
      const top=Math.max(start,Math.min(rect.top,end-Math.min(rect.height,available)));
      panel.style.top=(top-base.top)+'px';
      panel.dataset.sizeFitted='true';
    }
  }
  new MutationObserver(schedule).observe(phone, {childList:true,subtree:true});
  resize.observe(phone);
  window.addEventListener('duel:render', schedule);
  window.addEventListener('duel:preferences', schedule);
  window.TableHandLayout = {layout};
  schedule();
})();
