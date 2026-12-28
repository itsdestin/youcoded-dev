// Drawings of a surface's popup (Surfaces tab), injected INTO the served Work board so they use
// the board's own styles. Not app code. window.__design picks the drawing:
//   Q1 grouped cards in the side panel · Q2 no side panel, facts in one strip above the picture
//   Q3 side panel holds the template and the situations; the picture grows taller.
// WHY three: Destin (2026-11-25) on the plain facts list: "still dont like the visual styling and
// deadspace here".
(() => {
  const S = (n) => 'shots/' + encodeURIComponent(n);
  const d = window.__design;
  const sb = document.querySelector('.tabs [data-view=app]');
  sb.childNodes.forEach(n => { if (n.nodeType === 3 && /Screens/.test(n.textContent)) n.textContent = 'Surfaces '; });
  const facts = document.querySelector('.dfacts');
  const grid = facts.parentElement;
  const left = grid.querySelector('.dleft');
  const crumbs = facts.querySelector('.crumbs').outerHTML;
  const job = 'Finish a conversation and leave a note for next time.';
  const chips = ['Popup', 'Leaving & updating', '2 clicks', 'Has typing', 'Phone version', 'Error picture']
    .map(c => `<span class="badge">${c}</span>`).join('');
  // The template link: its picture, name and how many surfaces share it. Clicking opens the template.
  const tplCard = (h) => `<button class="card" style="display:grid;grid-template-columns:${h * 1.4}px 1fr auto;gap:10px;align-items:center;padding:8px;text-align:left;width:100%;cursor:pointer">
      <img src="${S('settings__about.jpg')}" style="width:100%;height:${h}px;object-fit:cover;object-position:top;border-radius:6px;border:1px solid var(--edge,#ccc)">
      <span style="display:flex;flex-direction:column;gap:2px"><span class="t-2xs muted">Surface template</span><b class="t-sm">Popup with several groups</b><span class="t-2xs muted">12 surfaces use it</span></span>
      <span class="t-sm muted">›</span></button>`;
  const card = (title, body) => `<div class="card" style="padding:10px 12px;display:flex;flex-direction:column;gap:6px"><div class="eyebrow">${title}</div>${body}</div>`;

  if (d === 'Q1') {
    // Same layout as today; the side panel becomes three filled cards that run the panel's height.
    facts.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    facts.innerHTML = `<div>${crumbs}</div>`
      + tplCard(52)
      + card('What it is for', `<p class="t-sm" style="margin:0">${job}</p><div style="display:flex;flex-wrap:wrap;gap:6px">${chips}</div>`)
      + card('Work changing it', `<span class="t-xs muted">None yet.</span>`);
  }
  if (d === 'Q2') {
    // No side panel: one strip of facts above a full-width picture.
    facts.remove();
    grid.style.gridTemplateColumns = '1fr';
    const strip = document.createElement('div');
    strip.style.cssText = 'display:grid;grid-template-columns:1fr 360px;gap:16px;align-items:center;margin-bottom:12px';
    strip.innerHTML = `<div style="display:flex;flex-direction:column;gap:6px">${crumbs}<p class="t-sm" style="margin:0">${job}</p><div style="display:flex;flex-wrap:wrap;gap:6px">${chips}</div></div>` + tplCard(44);
    grid.parentElement.insertBefore(strip, grid);
    // WHY shorter: the strip above takes room; the situations row must stay fully visible.
    const z = left.querySelector('.dimg'); z.style.height = '420px'; z.style.overflow = 'hidden';
    const zi = z.querySelector('img'); zi.style.maxHeight = '100%'; zi.style.objectFit = 'contain';
  }
  if (['Q3','Q4','Q5','Q6','Q7','Q8','Q9','Q10'].includes(d)) {
    // Side panel = template on top, then the situations as a list that fills the rest.
    // The strip under the picture goes, so the picture grows taller.
    const strip = left.querySelector('.sstrip');
    // Q7/Q8 (Destin, 2026-11-27): each situation says what it is, when you'd meet it and how it
    // differs from the usual one. Q7 = one line under the picture for the chosen situation plus a
    // hover note per row; Q8 = every row carries its line.
    const ABOUT = {
      'Usual': ['A session with a name, a tag and its lists, as most people see it.', 'Closing a session you have worked in.'],
      'Bare': ['A session with nothing added yet: no tags, no note.', 'Closing a brand-new session.'],
      'Meta unreadable': ['The session’s saved details could not be read, so an error box with Try again takes the place of its cards.', 'Rare: the saved session file is damaged or missing.'],
      'Note': ['A session that carries only a note.', 'Closing a session you left a note on earlier.'],
      'Note typing': ['A note being written in place after “+ Add a note”.', 'While leaving a note for next time.'],
      'Phone': ['The same popup on a phone-width screen.', 'On the Android app or a narrow window.'],
      'Tag edit': ['A tag clicked open for editing inside the Tags card.', 'Renaming or recolouring a tag.'],
    };
    // Q9/Q10 (Destin, 2026-12-01: "i still don't love the names for each situation ... 'usual' is
    // just unnatural"): plain names that say what is on screen. Q9 = one list; Q10 = the same
    // names under headings that say how they relate. Both keep Q7's card under the picture.
    const NAMES = { 'Usual': 'Typical session', 'Bare': 'New, nothing added', 'Note': 'Only a note',
      'Note typing': 'Writing a note', 'Tag edit': 'Changing a tag', 'Meta unreadable': 'Details won’t load',
      'Phone': 'On a phone' };
    const GROUPS = [['Normal', ['Usual', 'Bare', 'Note']], ['While you change something', ['Note typing', 'Tag edit']],
      ['When something goes wrong', ['Meta unreadable']], ['Other screen sizes', ['Phone']]];
    const renamed = d === 'Q9' || d === 'Q10';
    const rowFor = {};
    const items = [...strip.querySelectorAll('button')].map(b => {
      if (d === 'Q7' || d === 'Q8' || renamed) {
        const img = b.querySelector('img').getAttribute('src');
        const on = b.getAttribute('aria-pressed') === 'true';
        const n0 = b.textContent.trim(); const a = ABOUT[n0] || ['', ''];
        const n = renamed ? (NAMES[n0] || n0) : n0;
        // WHY white-space: filter pills never wrap; a row carrying a sentence must.
        const sub = d === 'Q8' ? `<span class="t-2xs" style="opacity:.75;line-height:1.35;white-space:normal">${a[0]}</span>` : '';
        return rowFor[n0] = `<button class="fchip" aria-pressed="${on}" ${d !== 'Q8' ? `data-tip="${a[0]}"` : ''} style="display:grid;grid-template-columns:44px 1fr;gap:8px;align-items:${d === 'Q8' ? 'start' : 'center'};padding:${d === 'Q8' ? '6px 8px' : '4px 8px'};text-align:left;width:100%;height:auto;white-space:normal;min-width:0;overflow:hidden;border-radius:${d === 'Q8' ? '10px' : ''}"><img src="${img}" style="width:44px;height:30px;object-fit:cover;object-position:top;border-radius:4px"><span style="display:flex;flex-direction:column;gap:2px"><span>${n}</span>${sub}</span></button>`;
      }
      const img = b.querySelector('img').getAttribute('src');
      const on = b.getAttribute('aria-pressed') === 'true';
      return `<button class="fchip" aria-pressed="${on}" style="display:grid;grid-template-columns:44px 1fr;gap:8px;align-items:center;padding:4px 8px;text-align:left;width:100%"><img src="${img}" style="width:44px;height:30px;object-fit:cover;object-position:top;border-radius:4px">${b.textContent.trim()}</button>`;
    }).join('');
    strip.remove();
    left.querySelector('.dbar').remove();
    const zoom = left.querySelector('.dimg');
    zoom.style.height = '600px';
    facts.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    // Q4 = Q3 mirrored, and the "where it is" trail replaces the plain title in the header
    // (Destin, 2026-11-25: "putting the main image on the right and the text and such on the left").
    const mirror = ['Q4','Q5','Q7','Q8','Q9','Q10'].includes(d);
    const crumbHead = ['Q4','Q5','Q6','Q7','Q8','Q9','Q10'].includes(d);
    if (mirror) {
      const cols = getComputedStyle(grid).gridTemplateColumns.split(' ');
      grid.style.gridTemplateColumns = cols.reverse().join(' ');
      facts.style.order = '-1';
    }
    if (crumbHead) {
      const h = document.getElementById('dti');
      if (h) { h.innerHTML = crumbs; h.querySelector('.crumbs').style.fontSize = 'inherit'; }
    }
    if (d === 'Q7' || d === 'Q8' || renamed) {
      // Trimmed facts: only the job line, the template and the situations (plus open work when any).
      if (d !== 'Q8') {
        const a = ABOUT['Usual'];
        const cap = document.createElement('div');
        cap.className = 'card';
        cap.style.cssText = 'padding:10px 12px;margin-top:10px;display:flex;flex-direction:column;gap:4px';
        cap.innerHTML = `<b class="t-sm">${renamed ? NAMES['Usual'] : 'Usual'}</b><span class="t-sm">${a[0]}</span><span class="t-xs muted">When: ${a[1]}</span>`;
        left.appendChild(cap);
        zoom.style.height = '510px';
      }
      const list = d === 'Q10'
        ? GROUPS.map(([g, ns]) => `<div class="t-2xs muted" style="margin:6px 0 0 2px">${g}</div>` + ns.map(x => rowFor[x] || '').join('')).join('')
        : items;
      facts.innerHTML = `<p class="t-sm" style="margin:0">${job}</p>` + tplCard(48)
        + `<div class="eyebrow" style="margin-top:4px">Situations</div><div style="display:flex;flex-direction:column;gap:4px">${list}</div>`;
      window.__done = 1; return;
    }
    facts.innerHTML = `<div>${crumbHead ? '' : crumbs}<p class="t-sm" style="margin:${crumbHead ? 0 : 6}px 0 0">${job}</p></div>`
      + `<div style="display:flex;flex-wrap:wrap;gap:6px">${chips}</div>`
      + tplCard(48)
      + `<div class="eyebrow" style="margin-top:4px">Situations</div><div style="display:flex;flex-direction:column;gap:4px">${items}</div>`;
  }
  window.__done = 1;
})();
