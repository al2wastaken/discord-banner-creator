# brand.json reference

File paths are relative to `brand.json`. Colours are `#rrggbb`.

| Key | Meaning |
|---|---|
| `name` | Brand name. Used for file names. |
| `tagline` | List of lines, one to three. The size is fitted automatically. |
| `formats` | Any of `wide` (3:1), `discord` (profile, 300:106), `server` (16:9). Default: the first two. |
| `maxMB` | Size limit per GIF. Default 9.8. |
| `custom` | Path to a JS file with extra scenes. See custom-scenes.md. |

## logo

| Key | Meaning |
|---|---|
| `file` | svg, png, webp, avif, jpg or ico. SVG gives the sharpest result. |
| `text` | Name set in the brand font. Placed beside `file`, or used alone. |
| `recolor` | `keep`, `#hex` (one flat colour), or `neutral:#hex` (greys, black and white take the colour; saturated colours stay). |
| `removeBackground` | `true` removes a flat background, using the colour of the top left pixel. |
| `entrance` | `rise` (letters slide up one by one), `pop` (pieces bounce in, playful), `wipe` (left to right, for script or joined logos). |

## mark

`file` is a solid symbol used by the `mark` transition. Only its silhouette matters. The site icon is often right, unless it sits on a filled square; then set `removeBackground` or choose another file.

## font

`weight`, `tracking` (in em, so -1.1px at 55px is -0.02), and `files`, a list of `{file, weight, range}`. Without files a system sans is used.

## scenes.a (logo) and scenes.b (slogan)

| Key | Meaning |
|---|---|
| `background` | Required. `folds`, `blobs`, `beams`, `waves`, `flat` |
| `overlay` | `none`, `lines` (hairline grid with small light streaks), `dots`, `pixels`, `particles`. Default `none`. |
| `colors` | Two or more colours, from base to brightest. |
| `text`, `accent` | Text colour (default white) and detail colour (default: last of `colors`). |
| `calm` | 0 to 1, how far the background settles to the base colour behind the content. Default .92 for a, 0 for b. |
| `sheen`, `sheenAmount` | Colour and strength of the light edge in `folds` and `beams`. Default .05 for a, .15 for b. |

## transition

| Key | Meaning |
|---|---|
| `type` | `mark` (symbol grows), `slash` (blade cuts), `tiles` (squares), `curtain` (curved sweep), `iris` (circle), `blinds` (bars) |
| `rim` | Outline thickness as a share of the height. Default .012; 0 turns it off. |
| `rimColor` | Default white. An accent colour often looks better on light scenes. |

## Timing

5.6 s at 25 fps: logo until 1.7 s, transition, slogan by 2.9 s, second transition at 4.0 s, logo complete by 5.5 s.
