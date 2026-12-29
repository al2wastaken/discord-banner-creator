# discord-banner-creator

A [Claude](https://claude.com/claude-code) skill that turns a website address into animated Discord banners. It reads the site's logo, colours, font and slogan, then designs a looping GIF around them. Every site gets its own banner; there is no shared template look.

![Demo banner for an invented olive oil brand](examples/demo/olivera-banner-3x1.gif)

*Demo for an invented brand, built from [examples/demo/brand.json](examples/demo/brand.json).*

## What you get

| Format | Ratio | Notes |
|---|---|---|
| Wide banner | 3:1 | For anywhere that takes a GIF header |
| Discord profile banner | 300:106 | Logo and text stay clear of the avatar, status bubble and buttons |
| Discord server banner | 16:9 | On request |

Each GIF is 5.6 seconds at 25 fps, loops without a jump, stays under 10 MB, and starts on a finished logo frame for places that show a still.

## Install

You need Node 20+, ffmpeg, and Chrome or Edge.

```bash
git clone https://github.com/al2wastaken/discord-banner-creator ~/.claude/skills/discord-banner-creator
cd ~/.claude/skills/discord-banner-creator && npm install
```

Then ask Claude:

> Make me a Discord banner for example.com

If you leave out the address, Claude asks for it, and for nothing else.

## Use without Claude

```bash
node scripts/extract.mjs example.com my-brand          # logo, fonts, colours, screenshot
# write my-brand/brand.json, see references/config.md
node scripts/render.mjs my-brand/brand.json --preview  # key frames in seconds
node scripts/render.mjs my-brand/brand.json            # the GIFs
```

If a site shows a "verify you are human" page, add `--window` to the first command and complete the check yourself in the window that opens.

Animated profile banners need Discord Nitro. Animated server banners need boost level 3. Only use logos and fonts you have the right to use.

## Türkçe

Web adresinden hareketli Discord banner'ı üreten bir Claude skill'i. Sitenin logosunu, renklerini, fontunu ve sloganını okur, her siteye kendi temasına göre ayrı bir animasyon tasarlar. Kurulumdan sonra Claude'a şunu yazman yeterli:

> example.com için discord banner yap

Adresi yazmazsan Claude yalnızca onu sorar.

## License

MIT
