
// ---------- Heraldic banners ----------
// Wave, boss, quest and rare announcements unfurl as a waving cloth ribbon with a gilt
// medallion, swallowtail ends, a parchment sub-strip and a light sweep. They draw on their
// own overlay canvas (#banner-cv, above the HUD panels so they are never hidden behind them);
// if that canvas has no context (test harness) they draw on the main canvas instead.
// Timing is unchanged: bannerText / bannerSub / bannerT / bannerMax drive everything.
var bnCv = null, bnCtx = null, bnDirty = false, bnKey = '', bnTheme = null;
const BN_FONT = "'Cinzel','Trajan Pro','Palatino Linotype','Book Antiqua',Palatino,Georgia,serif";
const BN_THEMES = [ // first match on the banner title wins
  { m: 'NEMESIS SLAIN', cloth: '#7a5410', icon: 'crown' },
  { m: 'NEMESIS', cloth: '#5a0612', icon: 'skull' },
  { m: 'QUEST COMPLETE', cloth: '#7a5410', icon: 'crown' },
  { m: 'QUEST', cloth: '#18534f', icon: 'scroll' },
  { m: 'BOSS', cloth: '#8a1616', icon: 'flame' },
  { m: 'RARE SLAIN', cloth: '#4e2474', icon: 'crown' },
  { m: 'RARE', cloth: '#4e2474', icon: 'skull' },
  { m: 'IT ESCAPED', cloth: '#3d3550', icon: 'skull' },
  { m: 'BLOOD MOON', cloth: '#3e0a10', icon: 'moon' },
  { m: 'DEFEND', cloth: '#2c5a22', icon: 'house' },
  { m: '', cloth: '#1d3c6c', icon: 'swords' }
];

function bnInit() {
  if (bnCv) return;
  bnCv = document.getElementById('banner-cv');
  bnCtx = bnCv && bnCv.getContext ? bnCv.getContext('2d') : null;
  bnResize(); window.addEventListener('resize', bnResize);
}
function bnResize() {
  if (!bnCtx) return;
  bnCv.width = Math.round(W * DPR); bnCv.height = Math.round(H * DPR); bnDirty = true;
}
// keep clear of the Field Guide plate when it is showing (it sits where the banner would)
function bnClear() {
  const co = document.getElementById('coach');
  if (!co || !co.getBoundingClientRect) return 0;
  const r = co.getBoundingClientRect(); return r && r.height ? r.bottom + 6 : 0;
}
const bnClamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const bnBack = t => { const c = 1.7; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };

// the ribbon's wavy edge: y offset at x across the band
function bnWave(x, w) { const e = Math.min(1, Math.abs(x) / (w * 0.5 + 1)); return Math.sin(x * 0.02 + time * 2.6) * (1.5 + 2.5 * e); }

function bnBandPath(c, cx, cy, w, h) {
  const n = 22; c.beginPath();
  for (let i = 0; i <= n; i++) { const x = -w / 2 + w * i / n; c[i ? 'lineTo' : 'moveTo'](cx + x, cy - h / 2 + bnWave(x, w)); }
  for (let i = n; i >= 0; i--) { const x = -w / 2 + w * i / n; c.lineTo(cx + x, cy + h / 2 + bnWave(x, w)); }
  c.closePath();
}

function bnIcon(c, kind, s, dark) {
  c.fillStyle = '#ffe9a8'; c.strokeStyle = dark; c.lineWidth = Math.max(1, s * 0.08); c.lineJoin = 'round';
  if (kind === 'swords') {
    for (const r of [-0.78, 0.78]) {
      c.save(); c.rotate(r);
      c.beginPath(); c.moveTo(0, -s * 0.95); c.lineTo(s * 0.13, -s * 0.72); c.lineTo(s * 0.13, s * 0.38); c.lineTo(-s * 0.13, s * 0.38); c.lineTo(-s * 0.13, -s * 0.72); c.closePath(); c.fill(); c.stroke();
      c.fillRect(-s * 0.42, s * 0.36, s * 0.84, s * 0.14); c.strokeRect(-s * 0.42, s * 0.36, s * 0.84, s * 0.14);
      c.fillRect(-s * 0.07, s * 0.5, s * 0.14, s * 0.3); c.beginPath(); c.arc(0, s * 0.88, s * 0.12, 0, TAU); c.fill(); c.stroke();
      c.restore();
    }
  } else if (kind === 'flame') {
    c.beginPath(); c.moveTo(0, -s * 0.95);
    c.bezierCurveTo(s * 0.25, -s * 0.5, s * 0.75, -s * 0.25, s * 0.6, s * 0.35);
    c.bezierCurveTo(s * 0.5, s * 0.85, -s * 0.5, s * 0.85, -s * 0.6, s * 0.35);
    c.bezierCurveTo(-s * 0.7, -s * 0.05, -s * 0.35, -s * 0.2, -s * 0.3, -s * 0.55);
    c.bezierCurveTo(-s * 0.1, -s * 0.35, -s * 0.05, -s * 0.6, 0, -s * 0.95); c.fill(); c.stroke();
    c.fillStyle = dark; c.beginPath(); c.moveTo(0, -s * 0.15); c.bezierCurveTo(s * 0.35, s * 0.15, s * 0.3, s * 0.6, 0, s * 0.62); c.bezierCurveTo(-s * 0.3, s * 0.6, -s * 0.3, s * 0.2, 0, -s * 0.15); c.fill();
  } else if (kind === 'scroll') {
    c.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1); c.strokeRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
    for (const y of [-0.62, 0.62]) { c.beginPath(); c.ellipse(0, y * s, s * 0.72, s * 0.16, 0, 0, TAU); c.fill(); c.stroke(); }
    c.strokeStyle = dark; c.lineWidth = Math.max(1, s * 0.07);
    for (const y of [-0.22, 0.02, 0.26]) { c.beginPath(); c.moveTo(-s * 0.35, y * s); c.lineTo(s * (y > 0.2 ? 0.1 : 0.35), y * s); c.stroke(); }
    c.fillStyle = '#c0392b'; c.beginPath(); c.arc(s * 0.3, s * 0.3, s * 0.18, 0, TAU); c.fill();
  } else if (kind === 'skull') {
    c.beginPath(); c.arc(0, -s * 0.15, s * 0.6, Math.PI * 0.85, Math.PI * 0.15); c.lineTo(s * 0.35, s * 0.62); c.lineTo(-s * 0.35, s * 0.62); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = dark;
    for (const x of [-0.24, 0.24]) { c.beginPath(); c.ellipse(x * s, -s * 0.08, s * 0.16, s * 0.19, 0, 0, TAU); c.fill(); }
    c.beginPath(); c.moveTo(0, s * 0.12); c.lineTo(s * 0.09, s * 0.3); c.lineTo(-s * 0.09, s * 0.3); c.closePath(); c.fill();
    for (const x of [-0.17, 0, 0.17]) c.fillRect(x * s - s * 0.03, s * 0.42, s * 0.06, s * 0.2);
  } else if (kind === 'moon') {
    c.fillStyle = '#ff5a4a'; c.beginPath(); c.arc(0, 0, s * 0.7, 0, TAU); c.fill();
    c.fillStyle = dark; c.beginPath(); c.arc(s * 0.32, -s * 0.2, s * 0.6, 0, TAU); c.fill();
  } else if (kind === 'crown') {
    c.beginPath(); c.moveTo(-s * 0.7, s * 0.45); c.lineTo(-s * 0.75, -s * 0.4); c.lineTo(-s * 0.35, -s * 0.05); c.lineTo(0, -s * 0.65);
    c.lineTo(s * 0.35, -s * 0.05); c.lineTo(s * 0.75, -s * 0.4); c.lineTo(s * 0.7, s * 0.45); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#c0392b'; for (const x of [-0.35, 0, 0.35]) { c.beginPath(); c.arc(x * s, s * 0.22, s * 0.09, 0, TAU); c.fill(); }
  } else if (kind === 'house') {
    c.beginPath(); c.moveTo(0, -s * 0.75); c.lineTo(s * 0.75, -s * 0.05); c.lineTo(s * 0.55, -s * 0.05); c.lineTo(s * 0.55, s * 0.65);
    c.lineTo(-s * 0.55, s * 0.65); c.lineTo(-s * 0.55, -s * 0.05); c.lineTo(-s * 0.75, -s * 0.05); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = dark; c.fillRect(-s * 0.15, s * 0.2, s * 0.3, s * 0.45);
  }
}

// a ribbon end: tucked behind the band, folded, swallowtail notch
function bnTail(c, cx, cy, w, h, side, cloth) {
  const x0 = cx + side * (w / 2 - h * 0.35), x1 = cx + side * (w / 2 + h * 0.95), dy = h * 0.3, t = h * 0.36;
  const top = cy - h / 2 + dy, bot = cy + h / 2 + dy;
  const g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, cShade(cloth, -0.25)); g.addColorStop(1, cShade(cloth, -0.6));
  c.fillStyle = g; c.beginPath();
  c.moveTo(x0, top + bnWave(x0 - cx, w)); c.lineTo(x1, top + bnWave(x1 - cx, w) * 0.5); c.lineTo(x1 - side * t, cy + dy);
  c.lineTo(x1, bot + bnWave(x1 - cx, w) * 0.5); c.lineTo(x0, bot + bnWave(x0 - cx, w)); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,215,106,0.55)'; c.lineWidth = 1.5; c.stroke();
  // the fold: a dark triangle where the end tucks under the band
  const fx = cx + side * (w / 2 - h * 0.35), ex = cx + side * w / 2;
  c.fillStyle = cShade(cloth, -0.78); c.beginPath();
  c.moveTo(ex, cy + h / 2 + bnWave(ex - cx, w)); c.lineTo(fx, cy + h / 2 + bnWave(fx - cx, w)); c.lineTo(fx, bot + bnWave(fx - cx, w)); c.closePath(); c.fill();
}

function drawBanner() {
  bnInit();
  const c = bnCtx || ctx, own = !!bnCtx;
  if (own && bnDirty) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, bnCv.width, bnCv.height); bnDirty = false; }
  if (!(bannerT > 0) || state === 'title' || state === 'gameover' || !bannerText) return; // never over the fall
  if (own) bnDirty = true;
  c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (bnKey !== bannerText) { bnKey = bannerText; bnTheme = BN_THEMES.find(t => bannerText.indexOf(t.m) === 0) || BN_THEMES[BN_THEMES.length - 1]; }
  const th = bnTheme, cloth = th.cloth, dark = cShade(cloth, -0.7);
  const total = Math.max(3, bannerMax), el = total - bannerT;
  const uIn = bnBack(bnClamp(el / 0.55)), uOut = bnClamp(bannerT / 0.45), u = Math.max(0.001, Math.min(uIn, uOut * (2 - uOut)));
  const alpha = Math.min(bnClamp(el / 0.15), bnClamp(bannerT / 0.3));
  // on a phone the ribbon is drawn smaller (bs) and sits just under the HUD stack, so it never covers the fight
  const bs = W < 720 ? 0.72 : 1;
  const h = Math.max(44, Math.min(62, W * 0.12)), fullW = Math.min(W / bs - h * 2.4, 580), w = fullW * u;
  const cx = W / 2, cy = Math.max(Math.round(H * (bs < 1 ? 0.22 : W < H ? 0.34 : 0.3)), bnClear() + h * 1.4 * bs) - (1 - uOut) * 18;
  c.globalAlpha = alpha;
  if (bs < 1) { c.translate(cx, cy); c.scale(bs, bs); c.translate(-cx, -cy); }

  // god rays behind the medallion while it arrives
  const my = cy - h * 0.8, mr = h * 0.5, ray = bnClamp(1.6 - el / 1.2) * uOut;
  if (ray > 0) {
    c.save(); c.translate(cx, my); c.rotate(time * 0.4); c.globalAlpha = alpha * ray * 0.5;
    const rg = c.createRadialGradient(0, 0, mr, 0, 0, mr * 4.2); rg.addColorStop(0, 'rgba(255,215,106,0.9)'); rg.addColorStop(1, 'rgba(255,160,40,0)');
    c.fillStyle = rg; c.beginPath();
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.moveTo(0, 0); c.arc(0, 0, mr * 4.2, a - 0.09, a + 0.09); }
    c.fill(); c.restore(); c.globalAlpha = alpha;
  }

  // soft drop shadow, tails, then the band
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(cx, cy + h * 0.75, w * 0.55, h * 0.28, 0, 0, TAU); c.fill();
  if (u > 0.6) { c.globalAlpha = alpha * bnClamp((u - 0.6) / 0.3); bnTail(c, cx, cy, w, h, -1, cloth); bnTail(c, cx, cy, w, h, 1, cloth); c.globalAlpha = alpha; }
  bnBandPath(c, cx, cy, w, h);
  const bg = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  bg.addColorStop(0, cShade(cloth, 0.28)); bg.addColorStop(0.45, cloth); bg.addColorStop(1, cShade(cloth, -0.5));
  c.fillStyle = bg; c.fill();
  c.save(); c.clip();
  // folds: light where the cloth faces the sun, dark in the troughs
  const n = 22;
  for (let i = 0; i < n; i++) {
    const xa = -w / 2 + w * i / n, xb = xa + w / n, sl = bnWave(xb, w) - bnWave(xa, w);
    c.fillStyle = sl > 0 ? `rgba(0,0,0,${Math.min(0.28, sl * 0.12)})` : `rgba(255,240,200,${Math.min(0.16, -sl * 0.07)})`;
    c.fillRect(cx + xa, cy - h, w / n + 0.6, h * 2);
  }
  // woven texture lines
  c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1;
  for (let y = -h / 2 + 3; y < h / 2; y += 3) { c.beginPath(); c.moveTo(cx - w / 2, cy + y); c.lineTo(cx + w / 2, cy + y); c.stroke(); }
  // a sweep of light once it has unfurled
  const sw = (el - 0.55) / 0.9;
  if (sw > 0 && sw < 1) {
    const sx = cx - w / 2 - h + (w + h * 2) * sw, sg = c.createLinearGradient(sx - h, 0, sx + h, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,250,220,0.45)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg; c.beginPath(); c.moveTo(sx - h * 0.6, cy - h); c.lineTo(sx + h * 1.2, cy - h); c.lineTo(sx + h * 0.6, cy + h); c.lineTo(sx - h * 1.2, cy + h); c.fill();
  }
  c.restore();
  // gilt trim: an outer edge and an inner stitched line top and bottom
  c.strokeStyle = '#ffd76a'; c.lineWidth = 2; bnBandPath(c, cx, cy, w, h); c.stroke();
  c.setLineDash([5, 4]); c.strokeStyle = 'rgba(255,225,150,0.6)'; c.lineWidth = 1;
  for (const s of [-1, 1]) { c.beginPath(); for (let i = 0; i <= n; i++) { const x = -w / 2 + h * 0.2 + (w - h * 0.4) * i / n; c[i ? 'lineTo' : 'moveTo'](cx + x, cy + s * (h / 2 - 5) + bnWave(x, w)); } c.stroke(); }
  c.setLineDash([]);

  // title: gilt lettering engraved into the cloth, revealed as the band unrolls
  c.save(); bnBandPath(c, cx, cy, w, h); c.clip();
  let fs = h * 0.42; c.font = `700 ${fs}px ${BN_FONT}`;
  if ('letterSpacing' in c) c.letterSpacing = Math.round(fs * 0.12) + 'px';
  const tw = c.measureText(bannerText).width || 1, maxW = fullW - h * 0.9;
  if (tw > maxW) { fs *= maxW / tw; c.font = `700 ${fs}px ${BN_FONT}`; if ('letterSpacing' in c) c.letterSpacing = Math.round(fs * 0.12) + 'px'; }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const ty = cy + h * 0.06 + bnWave(0, w);
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillText(bannerText, cx + 1, ty + 2);
  const tg = c.createLinearGradient(0, ty - fs / 2, 0, ty + fs / 2);
  tg.addColorStop(0, '#fff6d6'); tg.addColorStop(0.45, '#ffd76a'); tg.addColorStop(0.6, '#d9822b'); tg.addColorStop(1, '#ffcf6a');
  c.fillStyle = tg; c.fillText(bannerText, cx, ty);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  c.restore();

  // the medallion: gilt ring, cloth-coloured field and a sigil
  const mu = bnBack(bnClamp((el - 0.12) / 0.45)) * uOut;
  if (mu > 0.01) {
    c.save(); c.translate(cx, my + bnWave(0, w)); c.scale(mu, mu);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(1, 3, mr * 1.08, 0, TAU); c.fill();
    const rg = c.createLinearGradient(-mr, -mr, mr, mr); rg.addColorStop(0, '#fff1c2'); rg.addColorStop(0.4, '#ffd76a'); rg.addColorStop(0.75, '#c97a20'); rg.addColorStop(1, '#6a3208');
    c.fillStyle = rg; c.beginPath(); c.arc(0, 0, mr * 1.05, 0, TAU); c.fill();
    const fg = c.createRadialGradient(-mr * 0.3, -mr * 0.3, 1, 0, 0, mr * 0.85); fg.addColorStop(0, cShade(cloth, 0.25)); fg.addColorStop(1, dark);
    c.fillStyle = fg; c.beginPath(); c.arc(0, 0, mr * 0.82, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,225,150,0.7)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, mr * 0.72, 0, TAU); c.stroke();
    bnIcon(c, th.icon, mr * 0.5, dark);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-mr * 0.35, -mr * 0.55, mr * 0.35, mr * 0.14, -0.6, 0, TAU); c.fill();
    c.restore();
  }

  // parchment strip for the subtitle, sliding out from under the band
  if (bannerSub) {
    const su = bnBack(bnClamp((el - 0.35) / 0.4)) * uOut;
    if (su > 0.01) {
      const sfs = Math.max(11, Math.min(15, h * 0.26)); c.font = `italic 600 ${sfs}px Georgia, 'Times New Roman', serif`;
      // a subtitle too long for the strip loses its last ' · ' parts rather than being squashed unreadable
      let sub = String(bannerSub);
      while (sub.indexOf(' · ') > 0 && (c.measureText(sub).width || 0) + sfs * 2.6 > fullW * 0.92) sub = sub.slice(0, sub.lastIndexOf(' · '));
      const sw2 = Math.min(fullW * 0.92, (c.measureText(sub).width || 100) + sfs * 2.6), sh = sfs * 1.9;
      const sy = cy + h / 2 - sh * 0.3 + sh * 0.85 * su;
      c.save(); c.globalAlpha = alpha * bnClamp(su * 1.5);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(cx - sw2 / 2 + 2, sy - sh / 2 + 3, sw2, sh);
      const pg = c.createLinearGradient(0, sy - sh / 2, 0, sy + sh / 2); pg.addColorStop(0, '#f6ead0'); pg.addColorStop(1, '#cfb582');
      c.fillStyle = pg; c.beginPath();
      c.moveTo(cx - sw2 / 2, sy - sh / 2); c.lineTo(cx + sw2 / 2, sy - sh / 2); c.lineTo(cx + sw2 / 2 - sh * 0.25, sy); c.lineTo(cx + sw2 / 2, sy + sh / 2);
      c.lineTo(cx - sw2 / 2, sy + sh / 2); c.lineTo(cx - sw2 / 2 + sh * 0.25, sy); c.closePath(); c.fill();
      c.strokeStyle = '#7a5a2a'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#3a2410'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sub, cx, sy + 1, sw2 - sh * 0.8);
      c.restore();
    }
  }

  // gold motes drifting up off the banner
  for (let i = 0; i < 14; i++) {
    const ph = (el * 0.55 + i * 0.137) % 1, x = cx + (((i * 97) % 100) / 100 - 0.5) * w, y = cy - ph * h * 1.6;
    c.globalAlpha = alpha * Math.sin(ph * Math.PI) * 0.8; c.fillStyle = i % 3 ? '#ffd76a' : '#fff1c2';
    c.beginPath(); c.arc(x + Math.sin(el * 2 + i) * 4, y, 1 + (i % 3) * 0.6, 0, TAU); c.fill();
  }
  c.restore();
}
