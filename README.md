# discord-banner-creator

A [Claude](https://claude.com/claude-code) skill that designs an animated GIF banner from a website address.

Give it a site. Claude studies the pages, finds something that belongs only to that site, and builds an animation around it. There are no built-in backgrounds, transitions or layouts, so two sites never get the same banner in different colours. The one fixed template is a mock Discord profile card, used to check that the avatar, status bubble and buttons hide nothing important.

## What you get

| Format | Size | |
|---|---|---|
| Banner | 3:1 | |
| Discord profile banner | 17:6 | Own layout, made for the profile card |
| Discord server banner | 16:9 | On request |

All are seamless loops under 10 MB, and the first frame works as a still.

## Install

You need Node 20+, ffmpeg, and Chrome or Edge.

```bash
git clone https://github.com/al2wastaken/discord-banner-creator ~/.claude/skills/discord-banner-creator
cd ~/.claude/skills/discord-banner-creator && npm install
```

Then ask Claude:

> Make me a Discord banner for example.com

If you leave out the address, Claude asks for it, and for nothing else.

## How it works

1. `scripts/extract.mjs <url> <folder>` saves screenshots, logo files, fonts, colours and copy. If the site shows a "verify you are human" page, `--window` opens a visible browser where you can complete the check.
2. Claude designs and writes `scene.html` from scratch.
3. `scripts/render.mjs <folder>` steps through the scene, encodes the GIFs, and draws a preview with the Discord card.

Animated profile banners need Discord Nitro. Animated server banners need boost level 3. Only use logos and fonts you have the right to use.

## Türkçe

Web adresinden hareketli banner tasarlayan bir Claude skill'i. Claude siteyi inceler, yalnızca o siteye ait bir şey bulur ve animasyonu onun üzerine sıfırdan kurar. Hazır arka plan, geçiş ya da düzen yoktur. Tek sabit şablon, banner'ın Discord profilinin arkasında nasıl duracağını gösteren karttır.

Kurulumdan sonra Claude'a şunu yazman yeterli:

> example.com için discord banner yap

Adresi yazmazsan Claude yalnızca onu sorar.

## License

MIT
