// ---------- One Choice a Page: the screens between waves put the decision first ----------
// Blessing page: the cards come straight under the header (the hero sheet and the road map follow them,
// ordered by CSS), the long paragraph becomes a row of chips, and an ally's offer is its own first step
// (cards wait until you take one or go alone). Merchant page: the counsel card stays on top and the wares
// fold into tabs (one section at a time) instead of a two-screen scroll. CSS: cl-* at the end of the <style>.
var mcTab = -1;

function clChip(t, k) { return `<span class="cl-chip${k ? ' ' + k : ''}">${t}</span>`; }

openUpgradeModal = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    try { clBlessing(); } catch (e) {}
    return r;
  };
})(openUpgradeModal);

function clBlessing() {
  const m = $('upgrade-modal'), sub = $('up-sub');
  if (!m || state !== 'upgrade' || pitRun) return;
  // the paragraph → chips
  if (sub) {
    const chips = [];
    if (villageResult === 'saved') {
      chips.push(clChip('🏘 village saved', 'ok'));
      if (village && village.bonus) chips.push(clChip('+' + village.bonus + ' gold', 'gold'));
      if (village && village.repairs) chips.push(clChip('−' + village.repairs + ' rebuilding', 'cost'));
    } else if (villageResult === 'lost') {
      chips.push(clChip('🔥 the village burned', 'bad'));
      if (village && village.repairs) chips.push(clChip('−' + village.repairs + ' rebuilding', 'cost'));
    }
    const evo = $('card-container') && $('card-container').querySelector && $('card-container').querySelector('.evo');
    chips.push(clChip(evo ? '★ an evolution awaits' : 'choose one blessing', 'ask'));
    if (sub.innerHTML !== undefined) sub.innerHTML = chips.join('');
    if (sub.classList) sub.classList.add('cl-chips');
  }
  // an ally's offer: its own step before the blessing
  const rb = $('recruit-box');
  const offer = rb && rb.style && rb.style.display === 'block';
  if (m.classList) m.classList.toggle('cl-recruit', !!offer);
  if (offer && rb.querySelector) {
    const h = rb.querySelector('h3'); if (h) h.innerHTML = 'AN ALLY OFFERS TO JOIN YOU<small>pick one, then choose your blessing</small>';
    const done = () => { if (m.classList) m.classList.remove('cl-recruit'); };
    if (rb.querySelectorAll) for (const b of rb.querySelectorAll('.recruit-btn')) if (b.addEventListener) b.addEventListener('click', done);
    if (document.createElement && rb.appendChild) {
      const s = document.createElement('button'); s.className = 'mm-btn cl-alone'; s.textContent = 'GO ALONE';
      s.addEventListener('click', () => { pendingRecruit = false; rb.style.display = 'none'; done(); });
      rb.appendChild(s);
    }
  }
}

// ---------- the merchant's wares as tabs ----------
openMerchant = (function (orig) { return function () { mcTab = -1; return orig.apply(this, arguments); }; })(openMerchant);
renderShop = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    try { clTabs(); } catch (e) {}
    return r;
  };
})(renderShop);

function clTabs() {
  const box = $('shop-box');
  if (!box || !box.querySelectorAll || !box.insertBefore || !document.createElement) return;
  const kids = [...box.children], groups = [];
  let g = null;
  for (const el of kids) {
    if (el.classList.contains('shop-sec')) {
      const t = el.querySelector('span'), label = t ? t.textContent.trim() : el.textContent.trim();
      g = { label, n: 0, first: el }; groups.push(g);
      el.setAttribute('data-tab', groups.length - 1);
    } else if (g && el.classList.contains('shop-item') && !el.classList.contains('shop-pick')) {
      el.setAttribute('data-tab', groups.length - 1); g.n++;
    } else if (el.classList.contains('shop-vault') || el.classList.contains('shop-empty')) g = null;
  }
  if (groups.length < 2) { box.removeAttribute('data-tab'); return; }
  if (mcTab < 0 || mcTab >= groups.length) mcTab = 0;
  box.setAttribute('data-tab', mcTab);
  const bar = document.createElement('div'); bar.className = 'cl-tabs'; bar.setAttribute('role', 'tablist');
  groups.forEach((gr, i) => {
    const b = document.createElement('button'); b.className = 'cl-tab' + (i === mcTab ? ' on' : ''); b.setAttribute('role', 'tab');
    const m = gr.label.match(/^(\S+)\s+(.*)$/), ico = m && !/[a-z]/i.test(m[1]) ? m[1] : '', name = m && ico ? m[2] : gr.label;
    b.innerHTML = `<i>${ico}</i><span>${name.replace(/^your /i, '').split(/\s+/)[0]}</span><b>${gr.n}</b>`;
    b.addEventListener('click', ev => { if (ev) ev.stopPropagation(); mcTab = i; box.setAttribute('data-tab', i); for (const x of bar.children) x.classList.toggle('on', x === b); });
    bar.appendChild(b);
  });
  box.insertBefore(bar, groups[0].first);
  clTabTop();
}
// the tab strip sticks just under the page header, whose height changes as it tightens
var clTopBound = false;
function clTabTop() {
  const m = $('merchant-modal'), h = m && m.querySelector ? m.querySelector('.bk-bar') : null;
  if (!h) return;
  const set = () => { const t = m.querySelector('.cl-tabs'); if (t && h.offsetHeight) t.style.top = (h.offsetHeight - 1) + 'px'; };
  set();
  if (!clTopBound && m.addEventListener) { clTopBound = true; m.addEventListener('scroll', () => { set(); setTimeout(set, 220); }, { passive: true }); }
}
