// Runs inside the browser page. render.mjs calls setup(cfg) once, then draw(t) for every frame.
// Everything is a pure function of t, and every ambient motion completes whole cycles in T, so the GIF loops cleanly.
// A custom scene file can add to BACKGROUNDS, OVERLAYS, TRANSITIONS and LOGO_IN (see references/custom-scenes.md).
const T = 5.6, S1 = 1.7, S2 = 4, D = .7, TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), pr = (t, a, b) => cl((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const easeOut = x => 1 - (1 - x) ** 4, easeIn = x => x ** 3, easeInOut = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('An image in brand.json could not be decoded')); i.src = src; });
let W, H, C, cv, g, buf = {}, LOGO, MARK, TEXT;

// ---- backgrounds: (u, y, a) -> [tone 0..1 along the ramp, sheen 0..1]; a goes 0..2π once per loop
const BACKGROUNDS = {
  folds(u, y, a) { let p = u * 1.9 + .1 * Math.sin(y * 2.4 + a) + .07 * Math.sin(u * 5 + y * 1.5 - a) + .1 * Math.sin(a + .6); p -= Math.floor(p);
    return [p < .72 ? .5 - .5 * Math.cos(Math.PI * p / .72) : .5 + .5 * Math.cos(Math.PI * (p - .72) / .28), Math.exp(-(((p - .74) / .055) ** 2))]; },
  blobs(u, y, a) { const b = (cx, cy, r, f) => Math.exp(-((((u - cx - .07 * Math.cos(a + f)) * 2.9) ** 2 + (y - cy - .16 * Math.sin(a + f)) ** 2) / (r * r)));
    return [cl(b(.12, .85, .6, 0) + b(.88, .1, .62, 2.1) + .55 * b(.55, 1.05, .45, 4)), 0]; },
  beams(u, y, a) { const k = (o, w, f) => Math.exp(-(((u + (y - .5) * .28 - o - .06 * Math.sin(a + f)) / w) ** 2)); return [cl(.08 + .75 * k(.14, .1, 0) + .5 * k(.34, .045, 2) + .9 * k(.9, .12, 4)), .5 * k(.9, .03, 4)]; },
  waves(u, y, a) { return [cl(y * .9 + .22 * Math.sin(u * 6 + a) + .12 * Math.sin(u * 11 - a)), 0]; },
  flat(u, y) { return [.5 + .2 * (y - .5), 0]; },
};
function background(x, t, scene) {
  const s = C.scenes[scene], c = buf.low, w = c.width, h = c.height, k = c.getContext('2d'), im = k.createImageData(w, h), d = im.data;
  const a = TAU * (Math.floor(t * 12.5 + 1e-6) / 12.5) / T; // half frame rate: slow gradients look the same and the GIF is far smaller
  const f = BACKGROUNDS[s.background], F = C.layout.focus, ramp = s.lut, sh = rgb(s.sheen);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / w, y = j / h; let [v, q] = f(u, y, a);
    const calm = 1 - s.calm * Math.exp(-(((u - F[0]) / F[2]) ** 2 + ((y - F[1]) / F[3]) ** 2)); v *= calm; q *= calm * s.sheenAmount;
    const e = ramp[cl(v) * 255 | 0], o = (j * w + i) * 4; for (let n = 0; n < 3; n++) d[o + n] = mix(e[n], sh[n], q); d[o + 3] = 255; }
  k.putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h, -2, -2, W + 4, H + 4);
}

// ---- overlays: quiet detail on top of the background
const OVERLAYS = {
  none() {},
  lines(x, t, s) { const L = C.layout, l = Math.max(1, Math.round(H / 360)); x.fillStyle = rgba(s.text, s.name === 'a' ? .1 : .2);
    for (const v of L.vx) x.fillRect(Math.round(v * W), 0, l, H); for (const v of L.hy) x.fillRect(0, Math.round(v * H), W, l);
    const len = W * .055, b = Math.max(2, Math.round(H / 150));
    [[.1, 0, 1.1], [.9, 1, 1.4], [4.3, 1, 1.2], [4.6, 0, 1.5]].forEach(([t0, r, d], i) => { const u = ((t - t0 + T) % T) / d; if (u > 1) return;
      const px = u * (W + len), y = Math.round(L.hy[r] * H), q = x.createLinearGradient(px - len, 0, px, 0), c = i % 2 ? s.text : s.accent; q.addColorStop(0, rgba(c, 0)); q.addColorStop(1, rgba(c, 1)); x.fillStyle = q; x.fillRect(px - len, y - b / 2, len, b); }); },
  dots(x, t, s) { const p = H / 13, r = H / 260; for (let j = 0; j < 13; j++) for (let i = 0; i * p < W; i++) { const k = .5 + .5 * Math.sin(TAU * t / T * 2 - (i + j) * .32); x.fillStyle = rgba(s.text, .05 + .22 * k ** 4); x.beginPath(); x.arc((i + .5) * p, (j + .5) * p, r * (1 + .5 * k), 0, 7); x.fill(); } },
  pixels(x, t, s) { const p = H / 9, F = C.layout.focus; for (let j = 0; j < 9; j++) for (let i = 0; i * p < W; i++) { const n = i * 31 + j * 7, u = (i + .5) * p / W, y = (j + .5) / 9;
      if (hash(n) < .8 || ((u - F[0]) / F[2]) ** 2 + ((y - F[1]) / F[3]) ** 2 < 1.5) continue; const k = Math.max(0, Math.sin(TAU * (t / T * (1 + Math.floor(hash(n + 1) * 2)) + hash(n + 2)))); x.fillStyle = rgba(hash(n + 3) > .6 ? s.accent : s.text, .3 * k); x.fillRect(Math.round(i * p), Math.round(j * p), Math.ceil(p), Math.ceil(p)); } },
  particles(x, t, s) { for (let i = 0; i < 26; i++) { const y = (((hash(i) - t / T * (1 + i % 2)) % 1) + 1) % 1, u = hash(i + 50) + .012 * Math.sin(TAU * t / T + i); x.fillStyle = rgba(i % 3 ? s.text : s.accent, .55 * Math.sin(Math.PI * y)); x.beginPath(); x.arc(u * W, y * H, H * (.004 + .006 * hash(i + 9)), 0, 7); x.fill(); } },
};

// ---- transitions: draw a white shape that grows until it covers the frame at q = 1; e widens it by e px for the rim
const TRANSITIONS = {
  slash(x, q, e) { [.18, .5, .82].forEach((c, n) => { const k = easeInOut(pr(q, n * .1, .36 + n * .1)); if (k <= 0) return; const grow = easeIn(pr(q, .4, 1)) * H * 1.3 + e, L = H * 1.7, cx = W * (c * 1.1 - .05), w = H * .17;
      x.save(); x.translate(cx + H * .42, -H * .35); x.rotate(Math.PI / 2 + .55); x.beginPath(); x.moveTo(-grow, 0); x.quadraticCurveTo(L * k * .5, -w - grow * 1.6, L * k + grow, 0); x.quadraticCurveTo(L * k * .5, w + grow * 1.6, -grow, 0); x.fill(); x.restore(); }); },
  mark(x, q, e) { if (!MARK) return TRANSITIONS.iris(x, q, e); const k = easeInOut(pr(q, 0, .4)) * .8 + easeIn(pr(q, .35, 1)) * 9; if (k <= 0) return; const F = C.layout.focus, cx = F[0] * W, cy = F[1] * H, h = H * k + e * 2, w = h * MARK.width / MARK.height;
    x.drawImage(MARK, cx - w / 2, cy - h / 2, w, h); const r = easeIn(pr(q, .5, .97)) * W; if (r > 0) { x.beginPath(); x.arc(cx, cy, r + e, 0, 7); x.fill(); } },
  tiles(x, q, e) { const p = H / 8, nx = Math.ceil(W / p); for (let j = 0; j < 8; j++) for (let i = 0; i < nx; i++) { const d = (i / nx * .6 + hash(i * 13 + j * 57) * .4) * .7, k = easeOut(pr(q, d, d + .3)); if (k <= 0) continue; const s = p * k / 2 + (k < .85 ? e * .5 : 0) + .5; x.fillRect((i + .5) * p - s, (j + .5) * p - s, s * 2, s * 2); } },
  curtain(x, q, e) { const k = easeInOut(q), f = -H + k * (W + H * 2.2) + e, b = H * .75 * Math.sin(Math.PI * k); x.beginPath(); x.moveTo(-W, -5); x.lineTo(f - H * .3, -5); x.quadraticCurveTo(f + b, H * .5, f - H * .6, H + 5); x.lineTo(-W, H + 5); x.fill(); },
  iris(x, q, e) { const F = C.layout.focus; x.beginPath(); x.arc(F[0] * W, F[1] * H, easeInOut(q) * W * 1.05 + (q > 0 ? e : 0), 0, 7); x.fill(); },
  blinds(x, q, e) { const n = 10, w = W / n; for (let i = 0; i < n; i++) { const k = easeInOut(pr(q, i * .05, i * .05 + .5)); if (k > 0) x.fillRect(i * w - .5 - e / 2, i % 2 ? H - H * k - e : 0, w + 1 + e, H * k + e); } },
};

// ---- logo entrance, t in seconds since it began; must be complete by t = 1
const LOGO_IN = {
  rise(x, t, L) { const n = L.slices.length, st = Math.min(.05, .34 / n); L.slices.forEach((s, i) => { const k = easeOut(pr(t, .1 + i * st, .62 + i * st)); if (k <= 0) return; x.save(); x.beginPath(); x.rect(L.x + s[0] * L.k - 1, L.y - H * .02, (s[1] - s[0]) * L.k + 2, L.h + H * .04); x.clip(); x.translate(0, (1 - k) * (L.h + H * .05)); part(x, L, s); x.restore(); }); },
  wipe(x, t, L) { const k = easeInOut(pr(t, .05, .9)); x.save(); x.beginPath(); x.rect(L.x - 2, 0, (L.w + 4) * k, H); x.clip(); part(x, L, [0, L.c.width]); x.restore(); },
  pop(x, t, L) { const n = L.slices.length, st = Math.min(.05, .34 / n); L.slices.forEach((s, i) => { const u = pr(t, .1 + i * st, .6 + i * st); if (u <= 0) return; const k = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, cx = L.x + (s[0] + s[1]) / 2 * L.k, cy = L.y + L.h / 2; x.save(); x.translate(cx, cy); x.scale(k, k); x.translate(-cx, -cy); part(x, L, s); x.restore(); }); },
};
const part = (x, L, s) => x.drawImage(L.c, s[0], 0, s[1] - s[0], L.c.height, L.x + s[0] * L.k, L.y, (s[1] - s[0]) * L.k, L.h);
function logo(x, t) { if (t >= 1.05) part(x, LOGO, [0, LOGO.c.width]); else if (t > 0) LOGO_IN[C.logo.entrance](x, t, LOGO); }
function tagline(x, t) { const s = C.scenes.b, F = TEXT; x.fillStyle = s.text; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; setFont(x, F.size);
  F.lines.forEach((l, i) => { const k = easeOut(pr(t, .1 + i * .12, .7 + i * .12)); if (k <= 0) return; x.save(); x.beginPath(); x.rect(0, l.y - F.size * 1.02, W, F.size * 1.3); x.clip(); x.fillText(l.t, F.x, l.y + (1 - k) * F.size * 1.35); x.restore(); }); }
const setFont = (x, s) => { x.font = `${C.font.weight} ${s}px ${C.font.stack}`; x.letterSpacing = C.font.tracking * s + 'px'; };

// ---- preparation
function recolor(c, how, bg) { // "keep" | "#hex" (one colour) | "neutral:#hex" (greys take the colour, brand colours stay)
  const k = c.getContext('2d'), im = k.getImageData(0, 0, c.width, c.height), d = im.data;
  if (bg) { const b = [d[0], d[1], d[2]]; for (let i = 0; i < d.length; i += 4) { const m = Math.max(...b.map((v, n) => Math.abs(v - d[i + n]))); d[i + 3] = d[i + 3] * cl((m - 12) / 70); } }
  const neutral = how.startsWith('neutral:'), hex = how.replace('neutral:', '');
  if (hex !== 'keep') { const q = rgb(hex); for (let i = 0; i < d.length; i += 4) { if (neutral && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 48) continue; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; } }
  k.putImageData(im, 0, 0); return c; }
function trim(c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, r = -1, z = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 12) { if (x < a) a = x; if (x > r) r = x; if (y < b) b = y; if (y > z) z = y; }
  if (r < 0) throw new Error('The logo is empty after processing; check logo.file and logo.recolor'); const o = canvas(r - a + 1, z - b + 1); o.getContext('2d').drawImage(c, -a, -b); return o; }
async function raster(src, opt, px = 1600) { const i = await loadImg(src), r = i.width / i.height, w = r > 1 ? px : px * r, c = canvas(w, w / r), k = c.getContext('2d', { willReadFrequently: true }); k.imageSmoothingQuality = 'high'; k.drawImage(i, 0, 0, c.width, c.height); return trim(recolor(c, opt.recolor || 'keep', opt.removeBackground)); }
function wordmark(sym, text, col) { const h = 300, m = canvas(10, 10).getContext('2d'), fs = sym ? h * .72 : h; setFont(m, fs); const tw = m.measureText(text).width, sw = sym ? sym.width * h / sym.height : 0, gap = sym ? h * .24 : 0, c = canvas(sw + gap + tw + 30, h * 1.6), k = c.getContext('2d', { willReadFrequently: true }); k.imageSmoothingQuality = 'high'; if (sym) k.drawImage(sym, 0, h * .3, sw, h); setFont(k, fs); k.fillStyle = col; k.textBaseline = 'alphabetic'; const b = m.measureText(text); k.fillText(text, sw + gap, h * .8 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2); return trim(c); }
async function setup(cfg) {
  C = cfg; W = C.w; H = C.h; cv = canvas(W, H); document.body.append(cv); g = cv.getContext('2d'); buf.low = canvas(W / 4, H / 4); buf.m = canvas(W, H).getContext('2d'); buf.to = canvas(W, H).getContext('2d');
  await document.fonts.load(`${C.font.weight} 40px ${C.font.stack}`, 'AaĞğİış'); await document.fonts.ready;
  for (const n of ['a', 'b']) { const s = C.scenes[n]; s.name = n; s.lut = [...Array(256).keys()].map(i => { const p = i / 255 * (s.colors.length - 1), j = Math.min(s.colors.length - 2, p | 0), a = rgb(s.colors[j]), b = rgb(s.colors[j + 1]); return a.map((v, z) => mix(v, b[z], p - j)); }); }
  for (const [o, n] of [[BACKGROUNDS, C.scenes.a.background], [BACKGROUNDS, C.scenes.b.background], [OVERLAYS, C.scenes.a.overlay], [OVERLAYS, C.scenes.b.overlay], [TRANSITIONS, C.transition.type], [LOGO_IN, C.logo.entrance]]) if (!o[n]) throw new Error(`Unknown option "${n}". Available: ${Object.keys(o).join(', ')}`);
  let c = C.logo.src ? await raster(C.logo.src, C.logo) : null; if (C.logo.text) c = wordmark(c, C.logo.text, C.scenes.a.text); if (!c) throw new Error('brand.json needs logo.file, logo.text, or both');
  if (C.mark.src) MARK = await raster(C.mark.src, { recolor: '#ffffff', removeBackground: C.mark.removeBackground }, 1200);
  const B = C.layout.logo, k = Math.min(B.w / c.width, B.h / c.height), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, slices = []; let open = -1;
  for (let x = 0; x <= c.width; x++) { let ink = false; if (x < c.width) for (let y = 0; y < c.height; y += 2) if (d[(y * c.width + x) * 4 + 3] > 12) { ink = true; break; } if (ink && open < 0) open = x; if (!ink && open >= 0) { slices.push([open, x]); open = -1; } }
  LOGO = { c, k, w: c.width * k, h: c.height * k, slices }; LOGO.x = B.x + (B.w - LOGO.w) / 2; LOGO.y = B.y + (B.h - LOGO.h) / 2;
  const s = c.width / LOGO.w; if (s > 2) { const n = canvas(c.width / s * 2, c.height / s * 2), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, n.width, n.height); LOGO.slices = slices.map(v => v.map(z => z / s * 2)); LOGO.c = n; LOGO.k = .5; }
  const R = C.layout.text, lines = C.tagline, m = g; let size = R.h / (lines.length * 1.12); setFont(m, 100); const widest = Math.max(...lines.map(l => m.measureText(l).width)); size = Math.min(size, R.w / widest * 100, H * .26);
  const lh = size * 1.12, y0 = R.y + (R.h - lh * lines.length) / 2 + size * .87; TEXT = { size, x: R.x + R.w / 2, lines: lines.map((t, i) => ({ t, y: y0 + i * lh })) };
  return { logo: [LOGO.w, LOGO.h].map(Math.round), textPx: Math.round(size), pieces: slices.length };
}

// ---- timeline: logo → transition → tagline → transition → logo. t = 0 is a finished frame, since some places show only that one.
function sceneA(x, t, e) { background(x, t, 'a'); OVERLAYS[C.scenes.a.overlay](x, t, C.scenes.a); logo(x, e); }
function sceneB(x, t, e) { background(x, t, 'b'); OVERLAYS[C.scenes.b.overlay](x, t, C.scenes.b); tagline(x, e); }
function reveal(from, to, q) { const m = buf.m, shape = e => { m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H); m.fillStyle = m.strokeStyle = '#fff'; m.save(); TRANSITIONS[C.transition.type](m, q, e); m.restore(); m.globalCompositeOperation = 'source-in'; };
  from(g); if (C.transition.rim > 0) { shape(C.transition.rim * H); m.fillStyle = C.transition.rimColor; m.fillRect(0, 0, W, H); g.drawImage(m.canvas, 0, 0); } shape(0); to(buf.to); m.drawImage(buf.to.canvas, 0, 0); m.globalCompositeOperation = 'source-over'; g.drawImage(m.canvas, 0, 0); }
function draw(t) { const A = x => sceneA(x, t, t >= S2 ? t - S2 - .36 : 99), B = x => sceneB(x, t, t - S1 - .36);
  if (t < S1) A(g); else if (t < S1 + D) reveal(A, B, (t - S1) / D); else if (t < S2) B(g); else if (t < S2 + D) reveal(B, A, (t - S2) / D); else A(g); }
