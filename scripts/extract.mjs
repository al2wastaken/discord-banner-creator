#!/usr/bin/env node
// usage: node extract.mjs <url> <outDir> [--window]
// --window opens a visible browser and waits up to 90 s, so the person can clear a "verify you are human" page themselves.
// Reads a site's public home page and saves what a banner needs: screenshots, logo candidates, fonts, colours, copy.
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';

const win = process.argv.includes('--window');
let [url, out = 'brand'] = process.argv.slice(2).filter(a => a !== '--window');
if (!url) { console.error('usage: extract.mjs <url> <outDir>'); process.exit(1); }
if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
fs.mkdirSync(out, { recursive: true });
const save = (n, d) => { fs.writeFileSync(path.join(out, n), d); return n; };

const browser = await launch({ headless: !win });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const css = [];
page.on('response', async r => { try { if (r.request().resourceType() === 'stylesheet' && r.ok()) css.push([r.url(), await r.text()]); } catch {} });

let status = 0;
try { status = (await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }))?.status() ?? 0; }
catch (e) { console.error('Could not open ' + url + ': ' + e.message.split('\n')[0]); await browser.close(); process.exit(2); }
const CHECK = /just a moment|one more step|attention required|access denied|verify(ing)? (you are|that you)|security check|are you a robot|checking your browser/i;
if (win) { for (let i = 0; i < 90 && CHECK.test(await page.title().catch(() => 'just a moment')); i++) await page.waitForTimeout(1000); if (!CHECK.test(await page.title())) status = 200; }
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(out, 'hero.png') });

// What moves on the page by itself, and how the page is cut: corners, borders, shadows, easing.
const motion = await page.evaluate(() => { const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]), o = { radius: {}, shadow: {}, easing: {}, border: {} }, add = (k, v) => { if (v && !/^(none|0px|ease|normal)$/.test(v)) o[k][v] = (o[k][v] || 0) + 1; };
  for (const e of document.querySelectorAll('body *')) { const c = getComputedStyle(e); add('radius', c.borderTopLeftRadius); add('shadow', c.boxShadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(, )?/g, '').replace(/, $/, '')); if (c.transitionDuration !== '0s') add('easing', c.transitionTimingFunction.split(/,(?![^(]*\))/)[0]); if (c.borderTopWidth !== '0px') add('border', `${c.borderTopWidth} ${c.borderTopStyle} ${c.borderTopColor}`); }
  return { running: [...new Set(document.getAnimations().map(a => a.animationName || a.transitionProperty).filter(Boolean))].slice(0, 15), canvases: document.querySelectorAll('canvas').length, videos: document.querySelectorAll('video').length, ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, top(v)])) }; });
const info = await page.evaluate(() => {
  const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 7 && r.height > 7 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > .05; };
  // Logos: anything in the header, a home link, or something that calls itself a logo or brand.
  const seen = new Set(), cands = [];
  const score = e => {
    const r = e.getBoundingClientRect(); let s = 0;
    const own = (e.getAttribute('class') + ' ' + e.id + ' ' + (e.getAttribute('alt') || '') + ' ' + (e.getAttribute('src') || '') + ' ' + (e.getAttribute('aria-label') || '')).toLowerCase();
    if (/logo|brand|wordmark/.test(own)) s += 4;
    const a = e.closest('a');
    if (a) { try { const u = new URL(a.href); if (u.host === location.host && u.pathname.split('/').filter(Boolean).length < 2 && !u.hash) s += 3; } catch {}
      if (/logo|brand|home/.test((a.className + ' ' + (a.getAttribute('aria-label') || '')).toLowerCase())) s += 3; }
    if (e.closest('header,nav,[role=banner]')) s += 3;
    if (r.top < 160) s += 2; if (r.left < innerWidth * .4) s += 1;
    if (r.width > 60) s += 1; if (r.width < 22) s -= 4; if (r.width > 700) s -= 5;
    return s;
  };
  for (const e of document.querySelectorAll('svg,img')) {
    if (e.parentElement?.closest('svg') || !vis(e)) continue;
    const s = score(e); if (s < 6) continue;
    const r = e.getBoundingClientRect(), c = { score: s, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) };
    if (e.tagName.toLowerCase() === 'svg') {
      const k = e.cloneNode(true), A = [e, ...e.querySelectorAll('*')], K = [k, ...k.querySelectorAll('*')];
      // Page CSS does not travel with the file, so write the computed paint onto each element.
      A.forEach((n, i) => { const g = getComputedStyle(n); if (n.closest('defs') && !/stop/i.test(n.tagName)) return;
        for (const p of ['fill', 'stroke', 'stroke-width', 'fill-rule', 'opacity', 'stop-color']) { const v = g.getPropertyValue(p); if (v && !(p === 'stop-color' && !/stop/i.test(n.tagName))) K[i].setAttribute(p, v.replace(/url\("?[^#]*(#[^")]+)"?\)/, 'url($1)')); }
        K[i].removeAttribute('class'); K[i].removeAttribute('style'); });
      for (const u of k.querySelectorAll('use')) { const id = u.getAttribute('href') || u.getAttribute('xlink:href'); if (id?.startsWith('#')) { const t = document.querySelector(id); if (t && !k.querySelector(id)) { const d = document.createElementNS('http://www.w3.org/2000/svg', 'defs'); d.append(t.cloneNode(true)); k.prepend(d); } } }
      k.querySelectorAll('script,foreignObject').forEach(n => n.remove());
      const vb = e.viewBox.baseVal; if (!vb || !vb.width) k.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
      k.setAttribute('width', r.width); k.setAttribute('height', r.height); k.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      c.svg = k.outerHTML;
    } else { // take the largest file on offer, not the one sized for a small header
      const set = [...(e.srcset || '').matchAll(/(\S+)\s+([\d.]+)[wx]/g)].sort((a, b) => b[2] - a[2])[0]?.[1], own = new URL(set || e.currentSrc || e.src, location), raw = /\/_next\/image/.test(own.pathname) && own.searchParams.get('url');
      c.src = raw ? new URL(raw, location).href : own.href; c.alt = e.currentSrc || e.src; }
    const key = c.svg || c.src; if (seen.has(key)) continue; seen.add(key); cands.push(c);
  }
  cands.sort((a, b) => b.score - a.score);
  // Colours by the area they cover near the top of the page.
  const hex = v => { const m = v.match(/[\d.]+/g); if (!m || (m[3] !== undefined && +m[3] < .5)) return null; return '#' + m.slice(0, 3).map(n => Math.round(+n).toString(16).padStart(2, '0')).join(''); };
  const bg = {}, fg = {}, btn = {}, grads = new Set(); const add = (o, k, n) => { if (k) o[k] = (o[k] || 0) + n; };
  for (const e of document.querySelectorAll('body,body *')) { const r = e.getBoundingClientRect(); if (r.top > 2600 || !r.width || !r.height) continue; const c = getComputedStyle(e);
    if (/^rgb/.test(c.backgroundColor)) { add(bg, hex(c.backgroundColor), r.width * r.height); if (e.matches('a,button,[role=button]')) add(btn, hex(c.backgroundColor), 1); }
    if (c.backgroundImage.includes('gradient') && grads.size < 6) grads.add(c.backgroundImage.slice(0, 260));
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && /^rgb/.test(c.color)) add(fg, hex(c.color), e.textContent.trim().length * parseFloat(c.fontSize)); }
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]);
  const vars = {}; for (const s of document.styleSheets) { try { for (const r of s.cssRules) if (/^(:root|html|body)/.test(r.selectorText || '')) for (const p of r.style) if (p.startsWith('--') && Object.keys(vars).length < 60) { const v = r.style.getPropertyValue(p).trim(); if (/^(#|rgb|hsl|oklch)/.test(v)) vars[p] = v; } } catch {} }
  const h = [...document.querySelectorAll('h1,h2')].find(vis), hs = h && getComputedStyle(h), meta = n => document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content || '';
  return { title: document.title, lang: document.documentElement.lang, siteName: meta('og:site_name'), description: meta('description') || meta('og:description'), themeColor: meta('theme-color'), ogImage: meta('og:image'),
    icon: document.querySelector('link[rel~="apple-touch-icon"],link[rel~="icon"][type="image/svg+xml"],link[rel~="icon"]')?.href || new URL('/favicon.ico', location).href,
    headings: [...document.querySelectorAll('h1,h2')].filter(vis).slice(0, 8).map(e => e.innerText.trim().replace(/\s+/g, ' ')),
    headingFont: hs && { family: hs.fontFamily, weight: hs.fontWeight, tracking: hs.letterSpacing, size: hs.fontSize, transform: hs.textTransform },
    bodyFont: getComputedStyle(document.body).fontFamily, colors: { backgrounds: top(bg), text: top(fg), buttons: top(btn), gradients: [...grads], vars }, cands: cands.slice(0, 6) };
});

const get = async u => { if (u.startsWith('data:')) { const [h, d] = u.split(/,(.*)/s); return { body: h.includes('base64') ? Buffer.from(d, 'base64') : Buffer.from(decodeURIComponent(d)), type: h.slice(5) }; }
  const r = await page.request.get(u, { timeout: 12000, headers: { referer: page.url() } }); if (!r.ok()) throw 0; return { body: await r.body(), type: r.headers()['content-type'] || '' }; };
const ext = (t, u) => /svg/.test(t) ? 'svg' : /webp/.test(t) ? 'webp' : /avif/.test(t) ? 'avif' : /jpe?g/.test(t) ? 'jpg' : /icon|\.ico/.test(t + u) ? 'ico' : 'png';

const logos = [];
for (const c of info.cands) { const n = `logo-${logos.length + 1}`; try { let file;
  if (c.svg) file = save(n + '.svg', c.svg); else { const g = await get(c.src).catch(() => get(c.alt)); file = save(`${n}.${ext(g.type, c.src)}`, g.body); }
  logos.push({ file, shownAt: `${c.w}x${c.h}`, score: c.score }); } catch {} }
try { const g = await get(info.icon); logos.push({ file: save('icon.' + ext(g.type, info.icon), g.body), note: 'site icon' }); } catch {}
delete info.cands; delete info.icon;
if (info.ogImage) try { const g = await get(new URL(info.ogImage, page.url()).href); info.ogImage = save('og.' + ext(g.type, ''), g.body); } catch {}

// The rest of the page: up to four more screens, so the design can draw on more than the hero.
const total = await page.evaluate(() => document.documentElement.scrollHeight);
for (let i = 1; i <= 4 && i * 900 < total - 200; i++) { await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), i * 900); await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, `page-${i}.png`), scale: 'css' }); }

// @font-face files of the heading font.
for (const s of await page.$$eval('style', a => a.map(x => x.textContent))) css.push([page.url(), s]);
const fam = (info.headingFont?.family || info.bodyFont).split(',').map(s => s.trim().replace(/["']/g, '')), faces = [];
for (const f of fam) { for (const [base, text] of css) for (const [, b] of text.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const p = k => b.match(new RegExp(`(?:^|[;\\s])${k}\\s*:\\s*([^;]+)`, 'i'))?.[1].trim();
    if (p('font-family')?.replace(/["']/g, '').toLowerCase() !== f.toLowerCase() || /italic|oblique/.test(p('font-style') || '')) continue;
    const range = p('unicode-range'); if (range && !/U\+0000|U\+\?\?|U\+0?0?20|U\+0?100/i.test(range)) continue;
    const w = (p('font-weight') || '400').replace('normal', '400').replace('bold', '700'), want = +info.headingFont?.weight || 700, [lo, hi = lo] = w.split(/\s+/).map(Number);
    const u = [...b.matchAll(/url\(\s*["']?([^"')]+)/g)].map(m => m[1]); const src = u.find(x => /woff2/.test(x)) || u.find(x => /woff|ttf|otf/.test(x)) || u[0];
    if (src) faces.push({ src: new URL(src, base).href, weight: w, range, off: want < lo ? lo - want : want > hi ? want - hi : 0 }); }
  if (faces.length) { info.fontFamily = f; break; } }
const best = Math.min(...faces.map(f => f.off)), files = [];
for (const f of faces.filter(f => f.off === best).slice(0, 4)) try { if (files.some(x => x.src === f.src)) continue; const g = await get(f.src); files.push({ src: f.src, file: save(`font-${files.length + 1}.${(f.src.match(/\.(woff2?|ttf|otf)/) || [, 'woff2'])[1]}`, g.body), weight: f.weight, range: f.range }); } catch {}
info.fontFaces = files.map(({ src, ...f }) => f);

// Contact sheet: each logo candidate on dark, mid and light so the right file and recolouring are obvious.
const mime = f => ({ svg: 'image/svg+xml', jpg: 'image/jpeg', ico: 'image/x-icon' })[f.split('.').pop()] || 'image/' + f.split('.').pop();
const sheet = await browser.newPage({ viewport: { width: 1000, height: 100 } });
await sheet.setContent('<style>body{margin:0;font:13px sans-serif}div{display:flex}p{width:120px;padding:8px;margin:0}b{width:280px;height:110px;display:grid;place-items:center}img{max-width:240px;max-height:80px;min-height:40px}</style>' +
  logos.map(l => { const u = `data:${mime(l.file)};base64,${fs.readFileSync(path.join(out, l.file)).toString('base64')}`; return `<div><p>${l.file}<br>${l.shownAt || l.note}</p>${['#111', '#888', '#fff'].map(c => `<b style="background:${c}"><img src="${u}"></b>`).join('')}</div>`; }).join(''));
await sheet.waitForTimeout(300); await sheet.screenshot({ path: path.join(out, 'logos.png'), fullPage: true });
await browser.close();

const report = { url: page.url(), status, ...info, style: motion, logos };
if (status >= 400 || CHECK.test(info.title)) report.warning = `The site answered with status ${status} or a bot check, so this is probably not its real page. Look at hero.png; if it is a check page, rerun with --window.`;
save('report.json', JSON.stringify(report, null, 1)); console.log(JSON.stringify(report, null, 1));
