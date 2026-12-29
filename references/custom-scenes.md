# Custom scenes

Point `"custom": "custom.js"` in `brand.json` at a file. It runs after the engine and adds entries to these tables, which `brand.json` then uses by name:

- `TRANSITIONS.name = (x, q, e) => {}`: draw a white shape on the 2D context `x`. `q` runs from 0 to 1. Draw nothing at 0 and cover the whole frame at 1. Grow the shape by `e` pixels as well: the engine draws it once with `e` for the rim and once without.
- `BACKGROUNDS.name = (u, y, a) => [tone, sheen]`: `u` and `y` are 0 to 1 across the frame, and `a` goes from 0 to 2π once per loop.
- `OVERLAYS.name = (x, t, scene) => {}`: `scene.text` and `scene.accent` are the colours.
- `LOGO_IN.name = (x, t, L) => {}`: must be finished at `t = 1`. `part(x, L, slice)` draws one piece of the logo; `L.slices` lists them from left to right.

Available: `W`, `H`, `T` (5.6), `pr(t, from, to)` for clamped progress, `mix`, `hash(n)` for fixed randomness, `easeIn`, `easeOut`, `easeInOut`, `rgba(hex, alpha)`, `MARK` (white silhouette) and `C.layout.focus` (`[centre x, centre y, radius x, radius y]` as fractions).

Two rules keep the loop seamless. Everything must be a function of `t` alone, so use `hash` in place of `Math.random`. Ambient motion must complete whole cycles in `T`, so use `Math.sin(TAU * n * t / T)` with a whole `n`.

## Example: tear the frame with shapes from the logo

A security brand's logo had three claw marks. Stretched over the whole banner, they rip open to show the next scene. Copy the `d` attributes from the logo's SVG:

```js
const CLAWS = ['M1.3,99.1c25...', 'M243.6,131.2c1...', 'M2.4,233.2c20...'];
const VB = [500, 584]; // the size of the area the shapes cover in the SVG
let shapes;
TRANSITIONS.claws = (x, q, e) => {
  shapes ??= CLAWS.map(d => { const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix([W * 1.12 / VB[0], 0, 0, H * 1.3 / VB[1], -W * .05, -H * .15])); return p; });
  x.lineJoin = 'round';
  shapes.forEach((p, i) => {
    const k = easeInOut(pr(q, i * .1, .34 + i * .1)); if (k <= 0) return;
    const r = -H * 1.7 + k * (W + H * 2.2);       // a slanted edge sweeps along the claw, so its tip is pointed
    x.save(); x.beginPath(); x.moveTo(-W * 2, -H); x.lineTo(r - H * 1.3, -H); x.lineTo(r + H * 2.6, H * 2); x.lineTo(-W * 2, H * 2); x.closePath(); x.clip();
    x.fill(p); x.lineWidth = easeIn(pr(q, .42, 1)) * H * 1.5 + e * 2; if (x.lineWidth > .3) x.stroke(p); // then the wound widens
    x.restore();
  });
};
```

Other motifs that work the same way: a block that shatters for a game host, a page that turns for a publisher, a shutter for a photographer, a wave for a drinks brand. Build it from the brand's own shapes, and preview it: a transition is on screen for 0.7 seconds, so it needs one big readable shape, not detail.
