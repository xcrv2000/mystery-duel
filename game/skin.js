(() => {
  'use strict';
  const root = document.getElementById('mystery-wireframe-review');
  // Same paths and palette as the A+ study and the card master.
  const qp = {
    观察: {
      color: '#FFD43B',
      shape:
        '<path d="M-44 0Q0-44 44 0Q0 44-44 0Z" fill="none" stroke="currentColor" stroke-width="8"/><circle r="13" fill="currentColor"/>',
    },
    重建: {
      color: '#25DCE3',
      shape:
        '<path d="M-33 27V-23H25V19H-8" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="-33" cy="27" r="9" fill="currentColor"/><circle cx="25" cy="-23" r="9" fill="currentColor"/><path d="M-16 10L-2 19-16 29Z" fill="currentColor"/>',
    },
    推理: {
      color: '#467DFF',
      shape:
        '<path d="M0-29L-33 27H33Z" fill="none" stroke="currentColor" stroke-width="8"/><g fill="currentColor"><circle cy="-29" r="12"/><circle cx="-33" cy="27" r="12"/><circle cx="33" cy="27" r="12"/></g>',
    },
    科学: {
      color: '#64EE61',
      shape:
        '<path d="M-18-34H18M-11-34V-7L-35 30Q-39 37-29 37H29Q39 37 35 30L11-7V-34" fill="none" stroke="currentColor" stroke-width="8"/><path d="M-20 16H20L31 33H-31Z" fill="currentColor"/>',
    },
    心理: {
      color: '#B06AFF',
      shape:
        '<path d="M-22 36V17L-35 10-22-9-22-20-7-35H17L30-21 25 3 11 19V36Z" fill="currentColor"/><circle cx="5" cy="-10" r="9" fill="var(--q)"/>',
    },
    语用: {
      color: '#FF983D',
      shape:
        '<path d="M-39-23H-8V6H-25Q-26 21-39 30V14Q-31 7-31 0H-39ZM9-23H40V6H23Q22 21 9 30V14Q17 7 17 0H9Z" fill="currentColor"/>',
    },
  };
  function quality(name, cls = '') {
    const q = qp[name];
    return `<span class="wf-quality ${cls}" data-quality="${name}"><svg viewBox="-50 -50 100 100" aria-hidden="true">${q.shape}</svg>${name}</span>`;
  }
  const paths = {
    decks: 'M5 6 3 7l4 14 9-3M9 4l11-1 1 15-11 1zM12 8l5-.5',
    library: 'M12 6c-4-3-6-3-10-2v15c4-1 6-1 10 2 4-3 6-3 10-2V4c-4-1-6-1-10 2Zm0 0v15',
    cardbacks: 'M5 2h14v20H5zM12 7l4 5-4 5-4-5z',
    achievements: 'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2c0 6 2 7 5 7m11-7h4c0 6-2 7-5 7M12 15v6m-5 0h10',
    messages: 'M2 5h20v14H2zM3 6l9 7 9-7',
    join: 'M3 12h13m-5-5 5 5-5 5m3-14h7v18h-7',
    online: 'M4 6h16v12H4zM8 21h8M12 18v3',
    new: 'M12 4v16M4 12h16',
    export: 'M12 3v12M7 8l5-5 5 5M4 13v7h16v-7',
    import: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    grave: 'M3 16l9 5 9-5M3 12l9 5 9-5M3 8l9 5 9-5-9-5z',
    aim: 'M12 1v6m0 10v6M1 12h6m10 0h6M12 4a8 8 0 1 0 .01 0M12 11v2',
  };
  const icon = (name) =>
    `<svg class="gx-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
  root.insertAdjacentHTML('beforeend', '<svg width="0" height="0" aria-hidden="true" class="gx-sprite"><defs><linearGradient id="duel-blood-rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111116"/><stop offset=".46" stop-color="#111116"/><stop offset=".72" stop-color="#570e23"/><stop offset="1" stop-color="#991b30"/></linearGradient><clipPath id="duel-card-outline"><path d="M52 16H968L1008 56V1480L968 1520H52L16 1484V52Z"/></clipPath></defs></svg>');
  function face(id, place, lazy = false, blood = false, cls = 'gx-card', attrs = '') {
    const card = window.MYSTERY_CARDS.find((c) => c.id === Number(id));
    if (!card) return '';
    const source = card.preview || card.face;
    const common = `class="${cls}" data-we-media="${place} · ${card.name}" data-blood="${Boolean(blood)}" ${attrs}`;
    if (blood) return `<svg ${common} viewBox="0 0 1024 1536" role="img" aria-label="${card.name}" focusable="false"><g clip-path="url(#duel-card-outline)"><image href="${source}" width="1024" height="1536"/>${MYSTERY_FACE_MARKS.svg(id)}<g class="gx-card-rail">${MYSTERY_CARD_OVERLAYS[id]}</g></g><path d="M52 16H968L1008 56V1480L968 1520H52L16 1484V52Z" fill="none" stroke="#FFF8E8" stroke-width="8" stroke-linejoin="miter"/></svg>`;
    return `<img ${common} alt="${card.name}" src="${source}" draggable="false" decoding="async" ${lazy ? 'loading="lazy"' : ''}>`;
  }
  const avatar = (index) => `<span class="gx-avatar p${index}" aria-hidden="true"></span>`;
  function decorate({ screen }) {
    const phone = document.getElementById('wr-phone');
    phone.dataset.active = screen;
    for (const b of phone.querySelectorAll(
      '.wf-page[data-screen="home"] [data-page], [data-act="create-room"], [data-act="new-deck"], [data-page="import"]',
    )) {
      const k = ['create-room', 'new-deck'].includes(b.dataset.act) ? 'new' : b.dataset.page;
      if (paths[k] && !b.querySelector('.gx-icon')) b.insertAdjacentHTML('afterbegin', icon(k));
    }
    for (const el of phone.querySelectorAll('.vr-grave-face,.ar-investigation .ar-heading')) {
      if (!el.querySelector('.gx-icon'))
        el.insertAdjacentHTML('afterbegin', icon(el.classList.contains('vr-grave-face') ? 'grave' : 'aim'));
    }
  }
  window.addEventListener('duel:render', (event) => decorate(event.detail));
  window.TableStyle = { face, avatar, quality, icon };
})();
