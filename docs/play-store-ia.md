# Origin of the art and AI-made content (Google Play)

Publishing guide (Stage 4). Based on the official Play Console help:
[Declaring AI-generated content in Play Console](https://support.google.com/googleplay/android-developer/answer/17262077?hl=en)
(checked on 2026-11-28).

## What Google asks for

- The declaration is **per image or video uploaded to Play Console**: store listing graphics and
  screenshots, promotional content and YouTube videos.
- It is done with a **checkbox** inside the upload flow of each asset (approximate text:
  *"Regulations require that AI-generated content be labeled under certain circumstances"*).
- Marked assets appear on Google Play **with an AI label**.
- It covers content **generated or edited** with AI.
- There is **no** separate questionnaire under *App content*, and the page says nothing about in-game art.
  Google's *AI-generated content* policy targets apps that **generate** content with AI
  while in use (chatbots, image generators). RPS Retro does not: its art is fixed.

## In-game art inventory

Origin verified by comparing the exact file contents (hash) with the creator's original folders
(`Desktop/assets-generales` and `Desktop/generadores-pixel-art`), plus what the creator stated.

| Assets (`www/assets/...`) | Origin | AI? |
|---|---|---|
| `avatars/*`, `player_avatars/*` (aliens, navigators, Zorg) | AI-generated (stated by the creator; one copy of the navigator avatar also carried the *"Edited with Google AI"* mark) | **Yes** |
| Space background (parallax layers, `ui/components/SpaceParallax.js`) | Drawn in code (procedural pixel art) | No |
| `backgrounds/campaign_blackhole.png` | `generadores-pixel-art` folder (probably Deep-Fold's [Pixel Planet Generator](https://deep-fold.itch.io/pixel-planet-generator)) | No |
| `backgrounds/campaign_galaxy_purple.png`, `campaign_star.png` | `assets-generales/backgrounds` and `modohistoria-back-groundas` folders; the creator says the backgrounds came from free generators | No (to be confirmed) |
| `planets/*` (Mars, Kepler, Nebula, Zorg's planet, Earth…) | AI-generated (stated by the creator) | **Yes** |
| `story/galaxy_bg.png` (animated galaxy) | `assets-generales/historia/galaxia` | To be confirmed |
| `story/robert_*.png`, `images/story/princess_*.png`, `images/story/daughter.png` | AI-generated (stated by the creator) | **Yes** |
| App icon (`icons/*`, `assets/icon.png`) | AI-generated (stated by the creator) | **Yes** |
| Rocket, UFO and UI icons (`Rocket.js`, `Ufo.js`, `PixelIcons.js`) | Drawn in code | No |

The other background images listed in earlier versions of this document (`bg_new_1…6`, `bg_green`,
`bg_purple`, `bg_blue`, `v2_space`, `v3_space`, `bg_campaign_*`…) were removed from the game in 1.2.0.

**Deep-Fold generator licenses:** MIT code. Generated images can be used in games,
even commercial ones. Credit is *appreciated but not required*. The only thing forbidden is redistributing
the images on their own or in an asset pack, which the game does not do. The game credits them in the end credits.

**Sounds:** `story/*.mp3` come from `assets-generales/sonidosdela historia`. In `sounds/`, three files keep
their authors' metadata: Mechanical Wave (*Glass* library, 2021) and Rogue Waves. The download site
could not be confirmed.

## What to mark when uploading the listing

| Listing asset | Tick the AI checkbox? |
|---|---|
| App icon | **Yes** (AI-generated) |
| Feature graphic | **Yes**, if it uses the icon, avatars, characters or planets |
| Screenshots | **Yes** on all of them: almost every screen shows avatars, characters, planets or the logo |
| Promotional video | **Yes** |

When in doubt, **mark it**. The label does not penalize the app, and Google relies on self-declaration:
under-declaring is the risk.
