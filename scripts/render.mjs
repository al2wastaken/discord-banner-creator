#!/usr/bin/env node
// usage: node render.mjs <folder> [--preview] [--only wide,discord,server] [--at 0.4,1.2,...]
// Turns <folder>/scene.html into looping GIFs. It knows nothing about the design; it only opens the page, steps time and encodes.
//
// The page is opened once per format as scene.html?format=wide|discord|server with a viewport of that size (see FORMATS).
// It sets window.DURATION (seconds) and is moved through time in two ways, which can be mixed:
//   window.draw = t => {}   called for every frame with t in seconds
//   CSS / Web Animations    paused and set to t automatically
// window.ready, if it is a promise, is awaited before the first frame.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { launch } from './browser.mjs';

const args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const only = flag('--only'), at = flag('--at'), maxMB = +(flag('--max-mb') || 9.8), quick = args.includes('--preview'), dir = path.resolve(args.find(a => !a.startsWith('--')) || '.'), FPS = 25;
const fail = m => { console.error(m); process.exit(1); };
if (!fs.existsSync(path.join(dir, 'scene.html'))) fail(`No scene.html in ${dir}`);
const FORMATS = { wide: [1200, 400], discord: [1020, 360], server: [960, 540] }, NAMES = { wide: 'banner-3x1', discord: 'discord-banner', server: 'server-banner' };
const names = (only || 'wide,discord').split(',').map(s => s.trim()); for (const n of names) if (!FORMATS[n]) fail(`Unknown format ${n}. Use ${Object.keys(FORMATS).join(', ')}`);
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
try { execFileSync(ffmpeg, ['-version'], { stdio: 'ignore' }); } catch { fail('ffmpeg was not found. Install it (winget install Gyan.FFmpeg / brew install ffmpeg / apt install ffmpeg) or set FFMPEG_PATH.'); }
const run = a => new Promise((ok, no) => { const p = spawn(ffmpeg, ['-v', 'error', '-y', ...a.map(String)]); let e = ''; p.stderr.on('data', d => e += d); p.on('close', c => c ? no(new Error('ffmpeg: ' + e)) : ok()); });

const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' };
const browser = await launch(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'banner-'));
async function open(name, scale) {
  const [width, height] = FORMATS[name], ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale }), p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // Served from a made-up host so canvas and WebGL may read the images; the folder is the only thing reachable, and nothing goes online.
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue(); const f = path.resolve(dir, '.' + decodeURIComponent(u.pathname));
    if (u.host !== 'scene.local' || !f.startsWith(dir + path.sep) || !fs.existsSync(f)) { if (!u.pathname.endsWith('favicon.ico')) errors.push('Not in the folder: ' + u.href); return r.abort(); }
    return r.fulfill({ body: fs.readFileSync(f), contentType: MIME[f.split('.').pop().toLowerCase()] || 'application/octet-stream' }); });
  await p.goto(`http://scene.local/scene.html?format=${name}`); await p.evaluate(async () => { await window.ready; await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
  const duration = await p.evaluate(() => window.DURATION); if (!(duration > 0)) errors.push('scene.html must set window.DURATION in seconds'); if (errors.length) throw new Error(`${name}: ${[...new Set(errors)].slice(0, 4).join(' | ')}`);
  const seek = async t => { await p.evaluate(async t => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = t * 1000; } await window.draw?.(t); }, t); if (errors.length) throw new Error(`${name} at ${t}s: ${errors[0]}`); };
  return { duration, close: () => ctx.close(), shot: async (t, file) => { await seek(t); await p.screenshot({ path: file, animations: 'allow' }); } };
}
async function frames(name, scale, times, out) { fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); const n = Math.min(4, times.length);
  await Promise.all([...Array(n).keys()].map(async j => { const s = await open(name, scale); for (let i = j; i < times.length; i += n) await s.shot(times[i], path.join(out, String(i).padStart(4, '0') + '.png')); await s.close(); })); }

const shots = {}, slug = path.basename(dir).toLowerCase().replace(/-?banner$/, '') || 'brand';
async function make(name) {
  const probe = await open(name, 1), D = probe.duration; await probe.close();
  const N = Math.round(D * FPS), keys = at ? at.split(',').map(Number) : [...Array(12).keys()].map(i => i * D / 12), kd = path.join(tmp, name + '-k');
  if (quick) await frames(name, 1, keys, kd);
  else { const fd = path.join(tmp, name), gif = path.join(dir, `${slug}-${NAMES[name]}.gif`), times = [...Array(N + 1).keys()].map(i => i === N ? D : i / FPS); let scale = 1;
    for (let pass = 0; ; pass++) { await frames(name, scale, times, fd);
      // The frame at t = DURATION must equal t = 0. It is compared, then dropped.
      if (!pass) { const end = path.join(fd, String(N).padStart(4, '0') + '.png'), raw = f => execFileSync(ffmpeg, ['-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e8 }), a = raw(path.join(fd, '0000.png')), b = raw(end); let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); d /= a.length; if (d > .6) console.warn(`${name}: LOOP JUMP, the end differs from the start (mean ${d.toFixed(2)} of 255)`); }
      fs.rmSync(path.join(fd, String(N).padStart(4, '0') + '.png'));
      // One shared palette and a fixed Bayer pattern: no flicker, smooth gradients, and still areas cost nothing.
      await run(['-framerate', FPS, '-i', path.join(fd, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=256:stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', 0, gif]);
      const size = fs.statSync(gif).size; if (size <= maxMB * 1e6) { const w = 2 * Math.round(FORMATS[name][0] * scale / 2); console.log(`${path.basename(gif)}: ~${w} px wide, ${N} frames, ${D}s, ${(size / 1e6).toFixed(2)} MB`); break; }
      if (pass > 4) throw new Error(`${name} does not fit in ${maxMB} MB; move fewer pixels per frame`); scale *= Math.min(.95, Math.sqrt(maxMB * 1e6 / size) * .98); }
    fs.mkdirSync(kd); const idx = [...new Set(keys.map(t => Math.min(N - 1, Math.round(t * FPS))))]; await run(['-i', gif, '-vf', `select='${idx.map(i => `eq(n,${i})`).join('+')}'`, '-fps_mode', 'passthrough', '-start_number', 0, path.join(kd, '%04d.png')]); }
  shots[name] = fs.readdirSync(kd).sort().map((f, i) => ({ t: keys[i], f: path.join(kd, f) }));
}

try {
  await Promise.all(names.map(make));
  // The one fixed template: how the banner sits behind a Discord profile card.
  const img = f => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`, card = s => `<div class=c><img src="${img(s.f)}"><i class=av></i><i class=d></i><i class=s></i><i class=b style="left:225px"></i><i class=b style="left:266px"></i></div>`;
  const page = await browser.newPage({ viewport: { width: 1240, height: 100 } }), pick = a => [0, 1, 2, 3].map(i => a[Math.floor(i * a.length / 4)]);
  await page.setContent(`<style>body{margin:0;padding:12px;background:#313338;color:#ccc;font:13px sans-serif}.g{display:grid;grid-template-columns:repeat(3,400px);gap:6px;margin:6px 0 16px}.g div{position:relative}.g img{width:400px;display:block}.g span{position:absolute;right:0;bottom:0;background:#000a;padding:1px 4px;font-size:11px}.r{display:flex;gap:8px;margin-top:6px}.c{position:relative;width:300px;height:170px;background:#111214;overflow:hidden;border-radius:8px}.c img{width:300px;height:106px;display:block}i{position:absolute;border-radius:99px}.av{left:20px;top:66px;width:76px;height:76px;background:#5865f2;outline:6px solid #111214}.d{left:104px;top:90px;width:10px;height:10px;background:#2b2d31}.s{left:106px;top:106px;width:130px;height:32px;background:#2b2d31}.b{top:14px;width:28px;height:28px;background:#111214cc}</style>` +
    names.map(n => `${n}<div class=g>${shots[n].map(s => `<div><img src="${img(s.f)}"><span>${s.t.toFixed(2)}s</span></div>`).join('')}</div>`).join('') + (shots.discord ? `on a Discord profile card<div class=r>${pick(shots.discord).map(card).join('')}</div>` : ''));
  await page.screenshot({ path: path.join(dir, 'preview.png'), fullPage: true }); console.log('preview: ' + path.join(dir, 'preview.png'));
} catch (e) { console.error(String(e.message || e).split('\n').slice(0, 3).join('\n')); process.exitCode = 1; }
finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
