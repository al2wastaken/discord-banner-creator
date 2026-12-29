#!/usr/bin/env node
// usage: node render.mjs <brand.json> [--preview] [--only wide,discord,server] [--out dir]
// --preview renders key frames only (seconds, no GIF). A full run writes the GIFs plus preview.png taken from them.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';

const args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const only = flag('--only'), outArg = flag('--out'), quick = args.includes('--preview'), file = args.find(a => !a.startsWith('--'));
if (!file) { console.error('usage: render.mjs <brand.json> [--preview] [--only wide,discord,server] [--out dir]'); process.exit(1); }
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(path.resolve(file)), out = path.resolve(outArg || root), T = 5.6, FPS = 25;
fs.mkdirSync(out, { recursive: true });
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
try { execFileSync(ffmpeg, ['-version'], { stdio: 'ignore' }); } catch { console.error('ffmpeg was not found. Install it (winget install Gyan.FFmpeg / brew install ffmpeg / apt install ffmpeg) or set FFMPEG_PATH.'); process.exit(1); }

const b = JSON.parse(fs.readFileSync(file, 'utf8')), need = (v, n) => { if (v === undefined) { console.error('brand.json is missing ' + n); process.exit(1); } return v; };
need(b.name, 'name'); need(b.tagline, 'tagline'); need(b.logo, 'logo'); need(b.scenes?.a?.colors, 'scenes.a.colors'); need(b.scenes?.b?.colors, 'scenes.b.colors'); need(b.scenes.a.background, 'scenes.a.background'); need(b.scenes.b.background, 'scenes.b.background');
const MIME = { svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', ico: 'image/x-icon' };
const uri = f => { if (!f) return null; const e = f.split('.').pop().toLowerCase(); let d = fs.readFileSync(path.resolve(root, f));
  if (e === 'svg') { let s = d.toString('utf8'); const tag = s.match(/<svg[^>]*>/)[0], vb = tag.match(/viewBox=["']([^"']+)/)?.[1].split(/[\s,]+/); // without a size the browser guesses 300x150
    if (vb) s = s.replace(tag, tag.replace(/\s(width|height)=["'][^"']*["']/g, '').replace('<svg', `<svg width="${vb[2]}" height="${vb[3]}"`)); d = Buffer.from(s); }
  return `data:${MIME[e] || 'image/' + e};base64,${d.toString('base64')}`; };
const font = { weight: 700, tracking: -.02, files: [], ...b.font };
const css = font.files.map(f => { const o = typeof f === 'string' ? { file: f } : f; return `@font-face{font-family:Brand;font-weight:${o.weight || font.weight};${o.range ? `unicode-range:${o.range};` : ''}src:url(data:font/woff2;base64,${fs.readFileSync(path.resolve(root, o.file)).toString('base64')})}`; }).join('');
const scene = (s, d) => ({ overlay: 'none', text: '#ffffff', accent: s.colors.at(-1), sheen: '#ffffff', ...d, ...s });
const cfg = { font: { ...font, stack: 'Brand, "Segoe UI", "Helvetica Neue", Arial, sans-serif' }, tagline: [b.tagline].flat(),
  logo: { recolor: 'keep', entrance: 'rise', ...b.logo, src: uri(b.logo.file) }, mark: { ...b.mark, src: uri(b.mark?.file) },
  transition: { type: b.mark?.file ? 'mark' : 'curtain', rim: .012, rimColor: '#ffffff', ...b.transition }, scenes: { a: scene(b.scenes.a, { calm: .92, sheenAmount: .05 }), b: scene(b.scenes.b, { calm: 0, sheenAmount: .15 }) } };

// Layouts are fractions of the frame. discord follows the profile card (300 x 106 units):
// the avatar covers x 16-104 from y 60 down, round buttons cover x 222-300 above y 40, the status bubble touches the bottom edge from x 104.
const LAYOUTS = {
  wide: { file: 'banner-3x1', ratio: 3, start: 1200, focus: [.5, .5, .3, .62], logo: [.2, .3, .6, .4], text: [.12, .2, .76, .6], vx: [.125, .875], hy: [.17, .83] },
  discord: { file: 'discord-banner', ratio: 300 / 106, start: 1020, focus: [.63, .56, .34, .55], logo: [108 / 300, 42 / 106, 162 / 300, 40 / 106], text: [108 / 300, 40 / 106, 170 / 300, 50 / 106], vx: [.31, .96], hy: [.2, .87] },
  server: { file: 'server-banner', ratio: 16 / 9, start: 960, focus: [.5, .56, .36, .42], logo: [.18, .38, .64, .34], text: [.1, .32, .8, .46], vx: [.09, .91], hy: [.2, .9] }, // Discord writes the server name over the top left
};
const layout = (n, w) => { const L = LAYOUTS[n], W = Math.round(w / 2) * 2, H = Math.round(w / L.ratio / 2) * 2, box = ([x, y, a, c]) => ({ x: x * W, y: y * H, w: a * W, h: c * H }); return { w: W, h: H, layout: { focus: L.focus, vx: L.vx, hy: L.hy, logo: box(L.logo), text: box(L.text) } }; };
const names = (only || (b.formats || ['wide', 'discord']).join(',')).split(',').map(s => s.trim()); for (const n of names) if (!LAYOUTS[n]) { console.error(`Unknown format ${n}. Use ${Object.keys(LAYOUTS).join(', ')}`); process.exit(1); }

const code = fs.readFileSync(path.join(here, 'engine.js'), 'utf8') + '\n' + (b.custom ? fs.readFileSync(path.resolve(root, b.custom), 'utf8') : '');
const browser = await launch(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'banner-'));
async function frames(name, w, times, dir) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const c = { ...cfg, ...layout(name, w) }, n = Math.min(4, times.length); let info;
  await Promise.all([...Array(n).keys()].map(async j => { const p = await browser.newPage(); await p.setContent(`<style>${css}</style><body>`); await p.addScriptTag({ content: code });
    const r = await p.evaluate(c => setup(c), c); if (!j) info = r;
    for (let i = j; i < times.length; i += n) { const d = await p.evaluate(t => { draw(t); return cv.toDataURL('image/png'); }, times[i]); fs.writeFileSync(path.join(dir, String(i).padStart(4, '0') + '.png'), Buffer.from(d.split(',')[1], 'base64')); }
    await p.close(); })); return { ...info, w: c.w, h: c.h }; }
const run = a => new Promise((ok, no) => { const p = spawn(ffmpeg, ['-v', 'error', '-y', ...a]); let e = ''; p.stderr.on('data', d => e += d); p.on('close', c => c ? no(new Error('ffmpeg: ' + e)) : ok()); });

const slug = b.name.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand', limit = (b.maxMB || 9.8) * 1e6, KEY = [0, 1.98, 2.16, 2.5, 3.4, 4.2, 4.4, 4.72, 5.56], shots = {};
async function make(name) {
  const dir = path.join(tmp, name);
  if (quick) { const i = await frames(name, 900, KEY, dir); shots[name] = KEY.map((_, k) => path.join(dir, String(k).padStart(4, '0') + '.png')); console.log(`${name}: logo ${i.logo.join('x')} px in ${i.w}x${i.h}, tagline ${i.textPx} px`); return; }
  let w = LAYOUTS[name].start; const gif = path.join(out, `${slug}-${LAYOUTS[name].file}.gif`), N = Math.round(T * FPS), times = [...Array(N).keys()].map(i => i / FPS);
  for (let pass = 0; pass < 5; pass++) { const i = await frames(name, w, times, dir);
    // One shared 256-colour palette and a fixed Bayer pattern: no flicker, smooth gradients, and still areas compress to nothing.
    await run(['-framerate', FPS, '-i', path.join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=256:stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', 0, gif].map(String));
    const size = fs.statSync(gif).size; if (size <= limit) { console.log(`${path.basename(gif)}: ${i.w}x${i.h}, ${N} frames, ${T}s, ${(size / 1e6).toFixed(2)} MB`); break; }
    if (pass === 4) throw new Error(name + ' does not fit the size limit'); w = Math.floor(w * Math.min(.95, Math.sqrt(limit / size) * .98)); }
  const kd = path.join(tmp, name + '-k'); fs.mkdirSync(kd); const idx = KEY.map(t => Math.min(N - 1, Math.round(t * FPS))); await run(['-i', gif, '-vf', `select='${idx.map(i => `eq(n,${i})`).join('+')}'`, '-fps_mode', 'passthrough', path.join(kd, '%04d.png')]);
  shots[name] = KEY.map((_, k) => path.join(kd, String(k + 1).padStart(4, '0') + '.png')); }

try {
  await Promise.all(names.map(make));
  const img = f => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`, card = f => `<div class=c><img src="${img(f)}"><i class=av></i><i class=d></i><i class=s></i><i class=b style="left:225px"></i><i class=b style="left:266px"></i></div>`;
  const page = await browser.newPage({ viewport: { width: 1240, height: 100 }, deviceScaleFactor: 1 });
  await page.setContent(`<style>body{margin:0;padding:12px;background:#313338;color:#ccc;font:13px sans-serif}.g{display:grid;grid-template-columns:repeat(3,400px);gap:6px;margin:6px 0 16px}.g img{width:400px;display:block}.r{display:flex;gap:8px;margin-top:6px}.c{position:relative;width:300px;height:170px;background:#111214;overflow:hidden;border-radius:8px}.c img{width:300px;height:106px;display:block}i{position:absolute;border-radius:99px}.av{left:20px;top:66px;width:76px;height:76px;background:#5865f2;outline:6px solid #111214}.d{left:104px;top:90px;width:10px;height:10px;background:#2b2d31}.s{left:106px;top:106px;width:130px;height:32px;background:#2b2d31}.b{top:14px;width:28px;height:28px;background:#111214cc}</style>` +
    names.map(n => `${n}<div class=g>${shots[n].map(f => `<img src="${img(f)}">`).join('')}</div>`).join('') + (shots.discord ? `discord, on a profile card<div class=r>${[0, 2, 4, 6].map(k => card(shots.discord[k])).join('')}</div>` : ''));
  await page.waitForTimeout(200); await page.screenshot({ path: path.join(out, 'preview.png'), fullPage: true }); console.log('preview: ' + path.join(out, 'preview.png'));
} catch (e) { console.error(String(e.message || e).split('\n').slice(0, 3).join('\n')); process.exitCode = 1; }
finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
