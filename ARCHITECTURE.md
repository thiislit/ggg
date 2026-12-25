# RPS Retro Architecture

## Purpose

RPS Retro is a rock, paper, scissors game built with Phaser and packaged for Android and iOS with Capacitor. The source of truth for the experience is the web app in `www/`; the `android/` and `ios/` folders are native projects generated and synced from that app.

## Code map

```text
www/
├── index.html              Web entry point and Phaser loading
├── src/main.js             Configuration and scene registration
├── src/scenes/             Screens and game flow
├── src/managers/           Reusable logic: combat, data, audio, saving and mobile
├── src/ui/                 Visual components and combat interaction
├── src/data/               Configurable content: opponents, languages, layout and assets
├── src/constants/          Global values and asset keys
├── css/                    Styles of the host page
└── assets/                 Audio, images, icons and local libraries

android/ and ios/           Capacitor native containers
assets/ and source_design/  Original icons, splash and design sources
__mocks__/                  Test stand-ins that don't load the real Phaser
```

## Language conventions

- Code, comments, JSDoc, test names, log messages and docs are written in **English**. This applies to everything new as well.
- The game is fully bilingual (English / Spanish) and switches **completely** when the player changes language: titles, buttons, notices, story, credits and the privacy policy.
- Player-facing text is never hard-coded: it goes through `t('KEY')` (see [Languages](#languages-english--spanish)), with the key added to **both** `data/i18n/en.js` and `data/i18n/es.js`. Spanish lives only in `data/i18n/es.js`.
- Text outside the game also comes in both languages: `www/privacy.html` (opened with `?lang=en|es`) and the iOS permission prompts (`ios/App/App/en.lproj` and `es.lproj/InfoPlist.strings`; iOS shows them in the phone's language).

## Visual style (colors and text)

- Fixed named colors in `CONFIG.PALETTE` (`data/config.js`): `GOLD`, `CONFIRM`, `WIN_STR`, `LOSE_STR`, `DANGER_STR`, `MUTED_STR`, `SUBTLE_STR`, `DIM_STR`, `OFF`, `OFF_DARK`, `REC`, difficulty colors. Theme colors (green/purple/blue) stay in `CONFIG.THEME`. **Don't hard-code colors** (except white/black).
- Font: always `CONFIG.FONTS.MAIN`. For new text, `pixelText(scene, x, y, text, { size: 'BODY' })` (`ui/components/PixelText.js`, sizes TITLE · HEADING · BODY · LABEL · SMALL · TINY).
- Menu development shortcuts (keys 1/2/3 = campaign levels, E = epilogue): only with `?dev` in the URL.

## Working rules

1. Don't access an asset path directly from a scene when a key exists in `AssetManifest.js` or `AssetKeys.js`.
2. Game rule logic must live in `managers/`; scenes should focus on flow, animation and interaction.
3. Web changes are validated first with `npm run verify`.
4. After changing assets or Capacitor plugins, run `npm run sync` before testing Android or iOS.
5. `android/` and `ios/` are not edited by hand except for documented native settings; any native change must be tested on a device or emulator.

## Full screen

- **Adaptive height**: the game width is always 720 and the height is computed from the screen's real aspect ratio (`managers/ScreenFit.js`, between 1280 and 1700). Scenes must position things with `this.scale.height`, never a fixed 1280.
- **Edge to edge**: `viewport-fit=cover` (index.html) + Capacitor's `SystemBars` plugin (`hidden: true`, immersive mode) + an Android theme with `windowLayoutInDisplayCutoutMode=shortEdges`.
- **Camera area**: SplashScene stores `safeTop`/`safeBottom` (game units) in the registry. For text or buttons near the edges use `belowSafeTop(scene, y)` and `aboveSafeBottom(scene, y)`.
- On Android with WebView < 140 Capacitor moves the app away from the camera area (a bar remains); with a current WebView (up-to-date phones) it fills the whole screen.

## 16-bit interface

- Buttons and windows use gray 16×16 templates (`www/assets/ui/`, generated with `tools/generate-ui-skins.js`) stretched in 9 parts (*nine-slice*, 4 px corners) and painted with the theme color.
- Everything goes through `ui/components/PixelFrame.js` (`addPixelFrame`). Phaser's *nine-slice* only exists with WebGL: without it, it returns `null` and each place draws its previous flat design.
- Converted: `RetroButton` (all buttons), combat dialogues, story window, menu record, name field, online room code and keypad, series score, combat screen frame, avatar frames, PLAY/NEXT button, rock/paper/scissors buttons, arrow selectors, OPTIONS switches and sliders.
- The screen frame (`ui_border`, 80×80) has rounded corners that follow the curve of modern screens: radius ≈ 55 real px, enough for iPhone Pro; on screens with smaller corners it just looks rounder (fixed 38 px corners, `BORDER_SLICE`).
- Circles (`ui_round`, `ui_ring`, 24×24) are not stretched: they are scaled up by a whole number (`addPixelImage`).
- Combat time bar: 10 blocks per side that switch off (`PixelTimeBar` in `CombatTimer.js`); online emoji panels with rings (`ui_ring`, transparent center).
- Transitions: `ui/PixelTransition.js` hooks a stepped pixelation into `camera.fadeIn/fadeOut` (installed in `main.js`), so no scene has to change.
- Hand clash when the round is revealed: `ui/components/ClashEffect.js` (charge → pixel sparks + micro-pause → the loser is knocked away in red). The flash, the shake and the hearts breaking (`HeartBar.shatter`) happen on impact.
- Streak of rounds won in a row (per session, kept across rematches and levels; resets in the menu): `managers/RoundStreak.js` + badge `ui/components/StreakBadge.js` (x2 theme color, x3 golden "ON FIRE!", x5 "UNSTOPPABLE!" with zoom; losing a 2+ streak shows "STREAK LOST" falling).
- Main menu: logo made with the pixel font (`ui/components/MenuLogo.js`: drops with a bounce, masked shine, clashing hands), STORY highlighted, ONLINE and QUICK side by side, OPTIONS on the bottom-left gear; buttons enter staggered and flash when tapped (`addMenuButton`). The e2e tests tap the buttons at their real position (`menuButtons`).
- Background of the whole game, "spaceship window": `ui/components/SpaceParallax.js`. 4 pixel art layers drawn in code (nebulas, stars, planets, asteroids and dust) on 512×512 textures that repeat horizontally without seams (`TileSprite` ×4) and slide left at different speeds, swaying a little. The voyage distance (`voyage`) is shared: `BackgroundScene` and the screens with their own opaque background (profile, options, stats, photo, voice) create their own copy and don't jump when switching screens. The options theme tints the nebula (`setTheme`); campaign levels show their galaxy/star/black hole between the planets and asteroids. To use images made elsewhere (AI, etc.), just load textures with the same keys (`px_nebula`, `px_far_stars`, `px_planets`, `px_asteroids`). Shooting stars: `ui/components/StarField.js`.
- The phone is a window to space (`managers/WindowLook.js`, started by `BackgroundScene`): the tilt sensor (`deviceorientation`) sets `view.targetX/Y` (-1..1) and every layer shifts by its `look` factor, far nebula the most and asteroids near the glass the least. The resting position slowly becomes the new center (`REST_MS`). Without a sensor the mouse, or a dragging finger, moves the view. Where the system asks (iPhone, recent Chromium), permission is requested on the first touch. Layers are drawn `MARGIN` rows taller so looking up/down never shows an edge. Opening a menu screen (`TURN_SCREENS`) turns the ship (`turnShip`: the whole landscape slides `PAN_STEP` in `TURN_MS` with an ease in-out and the speed pulses). The speed is `voyage.speed × voyage.cruise × pulseFactor(voyage.pulses)`: `pulseVoyage(peak, ms)` for short speed-ups/brakes, `setCruise` for a steady factor. In a match, `scenes/combat/VoyageReactions.js` speeds up on a won round, pushes the ship back (negative pulse) on a lost one, cruises faster while a round can decide the match and pulses on a win.
- Pixel art UI icons: `ui/components/PixelIcons.js` (gear, speaker on/off, mic, trophy, lock, camera, switch sides, tutorial hand). 16×16 grids drawn in code with a shared palette, instead of emojis (which each system draws differently). `addIcon` for an image, `addIconButton` for a tappable button (72 px area) with `setIcon` to change the drawing. The online reaction emojis and the rock, paper, scissors hands are still emojis.
- Background rocket (on every screen, from `BackgroundScene`): `ui/components/Rocket.js`, pixel art drawn in code (15×26, 3-frame fire). Every 25–45 s, a takeoff (ignition, false start, smoke, random path and speed) or a curved voyage to a distant planet. Sounds generated with Web Audio in `managers/RocketSound.js` (no files; they respect mute and the effects volume). `?rocket` in the URL launches one every 9 s for testing.
- Background alien ship (also from `BackgroundScene`): `ui/components/Ufo.js`, pixel art saucer (23×12, 3-frame lights). Every 30–55 s, a cruise (stops to look around, escapes or jumps to hyperspace) or an abduction (tractor beam that lifts stars). Sounds in `managers/UfoSound.js` (Web Audio). `?ufo` launches one every 10 s.
- Minimum readable text: 10–12 px (on a phone the game shows at ~55 % of its size).

## Generated sound effects

`managers/SynthSfx.js` draws chiptune effects with Web Audio (no files): each one is a function `(ctx, out, options)` built from `tone`, `noise` and `melody`, returning its length. `managers/SynthSound.js` `playSynth(scene, name, options)` plays them through Phaser's sound manager (mute and the effects volume apply, `SYNTH_LEVEL` matches them to the recorded effects). Where they play: GAME OVER (victory, defeat, level up), achievements, the last 3 seconds of the countdown, rival ready, heart lost, win streak, switches, selector arrows, BACK links and buttons (`RetroButton.setClickSound`), errors, typing (name, room code), overlay panels, and the background ship (turn, boost, push back; skipped with LESS MOTION like the motion itself). To keep them clean on modest phones: every sound starts `LOOKAHEAD` (30 ms) ahead, noise sounds share one buffer per audio context, all generated sounds pass through one limiter (`DynamicsCompressor`) so overlapping ones don't saturate, and the same sound repeated within `REPEAT_GAP_MS` is skipped. The Android emulator itself glitches audio when it is short of CPU (`SyncReader::Read timed out, audio glitch` in logcat): judge sound quality on a real phone. The recorded effects (choices, round results, fatalities, music) stay. `npm run sounds:page` rebuilds `docs/sound-test.html`, a standalone ES/EN page to listen to every generated effect.

## Profile photo (pixel art)

- In PLAYER PROFILE, after the avatars: **📷 ADD PHOTO** → `PhotoScene` (CAMERA / GALLERY, quick style RETRO · SNES · HD, **ADJUST FILTER** with DETAIL, COLORS, SATURATION, CONTRAST, DITHERING and DARK OUTLINE → CUSTOM style, USE THIS PHOTO, DELETE PHOTO). The settings are saved with the photo (`settings`).
- `managers/PhotoPicker.js`: in the app it uses `@capacitor/camera` (`takePhoto` with the front camera / `chooseFromGallery`); on the web, `<input type="file">`.
- `managers/PixelPortrait.js`: the filter (square crop → averaged N×N → saturation/contrast → k-means palette → Bayer dithering → outline → grid background). Pure functions with tests.
- `managers/CustomAvatar.js`: texture `player_custom_photo` created at startup (SplashScene) from `DataManager.getCustomPhoto()` (PNG portrait ~8 KB + 256 px JPEG crop ~30 KB, to change style without retaking the photo).
- **Privacy:** the photo is only stored on the phone. The room profile sends `DataManager.getPublicAvatar()` (the last in-game avatar chosen), never the photo.
- **PHOTO SHARING** (`managers/PhotoShare.js`, with tests): **mutual** exchange of the pixel art portrait in online matches. Turned on in YOUR PHOTO (SHARE ONLINE) or in OPTIONS → ONLINE ⚙ (off by default). Only the portrait is sent (~13 KB, never the original photo) and only if it is your avatar; it is validated on receipt (PNG ≤ 60 KB). The rival's photo is a temporary texture (`rival_photo`) deleted when the match ends; 🙈/👁️ in the top-left corner of the rival's avatar hides it or shows it again (the photo is kept while hidden). Messages: `photo-status` { enabled, reply } and `photo` { data }.
- iOS permissions: `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription`. Android needs no permissions (Photo Picker and the system camera).

## Languages (English / Spanish)

- All text goes through `t('KEY')` (`managers/I18n.js`). Dictionaries: `data/i18n/en.js` (base) and `data/i18n/es.js`. A test requires both to have **the same keys** and the same `{PARAMETERS}`.
- Internal values (species, planet, difficulty) are stored in English and translated only when shown (`tValue('SPECIES', 'HUMAN')`).
- The first time, the player picks a language (`scenes/LanguageScene.js`, the phone's language appears first); later it is changed in OPTIONS → LANGUAGE. It is saved in `DataManager` (`language`).
- The pixel font draws Á É Í Ó Ú badly: when shown they are written without the accent (`forPixelFont`); Ñ, ¡ ¿ and accented lowercase letters are kept.
- Long text shrinks to fit on its own (`fitText` on buttons and the record).
- Default player name: stored as `PLAYER 1` (`DEFAULT_PLAYER_NAME`, also what online rivals receive) and shown in the current language with `displayName()` ("PLAYER 1" / "JUGADOR 1"). `DataManager.getName()` returns the name ready to show; `getStoredName()` the stored one.
- **Adding new text:** create the key in `en.js` and in `es.js` and use `t('KEY')`. **Adding a language:** copy `en.js`, translate it and register it in `I18n.js` (`DICTIONARIES` and `LANGUAGES`).

## Stats, achievements and tips

- `managers/StatsManager.js` (with tests): matches, wins per mode, rounds, moves per type, perfect wins, voice messages sent, the record against each CPU rival; 14 achievements with progress (3 of them for RIVAL FILES). Stored on the phone (`stats`, `achievements`). GameScene records rounds (`showResults`) and matches (`finishGame`).
- Golden "ACHIEVEMENT UNLOCKED" notices (`ui/components/AchievementToast.js`): on GAME OVER, the main menu (after WHAT'S NEW), the profile (photo) and when sending a voice message.
- **STATS** screen (`scenes/StatsScene.js`): opened by tapping the record in the main menu (🏆 … ►).
- **RIVAL FILES** (`scenes/RivalsScene.js`, opened from STATS): one card per CPU rival (ZORG + the 7 Quick Play rivals) with your wins and losses against it. `StatsManager.recordMatch` keeps `stats.rivals` (`{ [name]: { wins, losses } }`, never for online matches); after `REVEAL_WINS` (2) wins the card shows its personality (`STYLE_<STYLE>_NAME/_HINT/_TIP` texts) and GAME OVER shows a golden "PERSONALITY REVEALED" notice. The card logic is in `managers/RivalFiles.js` (with tests).
- `managers/Onboarding.js` (with tests): first-time tips (`ui/components/TipBubble.js`: profile → ADD PHOTO, room → invite link, first online match → microphone) and **WHAT'S NEW** (`data/WhatsNew.js`, `scenes/WhatsNewScene.js`) only for players who update (new players don't see it).
- When releasing a new version: add its entry at the top of `data/WhatsNew.js` and bump the version with `npm version x.y.z --no-git-tag-version` (syncs web, Android and iOS).

## Publishing on the web (Netlify)

- Netlify publishes **only the `production` branch**. Commits go to `master` (backup, without spending credits).
- Publishing = `git push origin master:production`.

## Online Versus

1-vs-1 matches between two devices using **Supabase Realtime** (no tables or server of our own).

```text
MainMenuScene ─► OnlineLobbyScene ─► GameScene (+ OnlineVersusController) ─► GameOverScene ─┬─► REMATCH: GameScene (same room)
                                                                                            └─► NEW ROOM: OnlineLobbyScene
                 create / join with      synced rounds, emojis,
                 a 5-digit code          disconnections
```

| Piece | Responsibility |
|---|---|
| `data/onlineConfig.js` | Supabase URL and *publishable* key (public by design; never the `secret`/`service_role` key) |
| `managers/OnlineChannel.js` | Channel interface (`send`, `on`, `close`) and simulated rival for PRACTICE |
| `managers/SupabaseOnlineChannel.js` | Real room: presence (who is there, max. 2), message broadcast, reconnection |
| `managers/OnlineMatch.js` | Round protocol `ready → commit → reveal` (fair moves with hash + salt) |
| `managers/RematchHandshake.js` | Rematch agreement on GAME OVER: starts only if both accept (retries + reply, like the rounds) |
| `scenes/online/OnlineVersusController.js` | Everything online inside `GameScene`; Quick Play/Story never create it |

**Invite link**: SHARE CODE sends `…/?room=12345` (`managers/ShareManager.js`). SplashScene stores the code in the registry (`inviteRoom`) and MainMenuScene goes straight to `OnlineLobbyScene`, joining that room. The preview card (WhatsApp, iMessage) comes from the `og:` tags in `index.html` and from `assets/icons/share-card.jpg`. The native app uses `ONLINE_CONFIG.PUBLIC_GAME_URL` for the link; if the Netlify domain changes, update that value and the `og:` tags.

**Voice messages (walkie-talkie)**

- Your avatar has a 🎙️ button in the top-right corner: the first tap turns voice on; after that, each tap records up to **5 s** (tapping again sends it earlier). On the rival's avatar, their status (🔇/🔊); tapping it mutes them.
- `managers/VoiceClip.js`: records with Web Audio, downsamples to **8 kHz 16-bit PCM** in base64 (~107 KB per 5 s; Supabase Free allows 256 KB per message) and plays through the game's audio context (already unlocked: iPhone doesn't block received audio). Same format on iPhone, Android and web.
- `managers/VoiceChat.js` (protections, with tests): off by default (`DataManager.isVoiceChatOn`, VOICE CHAT switch in OPTIONS); only sent if **both** turned it on; 3 s pause between messages; invalid or back-to-back audio (<2 s) is discarded; rival can be muted; nothing is stored on any server.
- Music is lowered while recording or while a voice plays (`AudioManager.duckMusic`).
- **VOICE CHAT** panel (`scenes/VoiceSettingsScene.js`, opened from the VOICE CHAT row in OPTIONS): on/off, **MIC LEVEL** (gain 0.1–2×), **TEST MIC** (records 3 s with a 10-block meter and plays it back) and **RIVAL VOLUME** (0–2×). Saved in `DataManager` (`micGain`, `voiceVolume`).
- Permissions: `RECORD_AUDIO` (Android) and `NSMicrophoneUsageDescription` (iOS). Permission is requested only when voice is turned on.
- When publishing: declare in Play *Data safety* that audio and pixel art photos are transmitted between players (not stored) and mention it in the privacy policy; mute (voice) and 🙈 (photo) cover the requirement of being able to block other players' content.

**Network fault tolerance**

- Supabase reconnects on its own; `SupabaseOnlineChannel` announces presence again (same `joinedAt`) and emits `connection`.
- `OnlineMatch` resends what is pending every 2 s and answers duplicates (marked `reply` to avoid loops): a lost message doesn't freeze the match.
- Its own time limit per round (`setTimeout`): if Phaser's visual timer freezes (app in the background) the round closes as "did not choose in time".
- When the match ends the room stays open for **15 s** in the background (`LINGER_MS`): if the rival lost the last move, they recover it with their retries instead of staying on "WAITING FOR RIVAL...". If the match is abandoned midway, it closes immediately.
- Rival disconnected: a notice and **20 s of grace** (`RIVAL_GRACE_MS`) to come back; if they don't, the player returns to the room.
- Nothing is sent while offline (avoids Supabase's REST path and quota use); the resends recover when the connection is back.
- Verified against the real server by cutting the WebSocket mid-round: reconnection in ~1 s and an identical result on both sides.

**Supabase Free plan capacity** ([limits](https://supabase.com/docs/guides/realtime/limits), [pricing](https://supabase.com/docs/guides/realtime/pricing))

| Limit | Value | What it means for the game |
|---|---|---|
| Concurrent connections | 200 | ~100 matches at once (1 connection per device in a room or match) |
| Messages per month | 2 million | A typical match uses ~150–300 messages (counting sent and received) → on the order of **7,000–13,000 matches/month** |
| Messages per second | 100 | Plenty: a match sends a few per second at peaks |
| When the quota is exceeded | It is cut off, not billed | Check *Project → Reports → Realtime* in Supabase; the Pro plan raises the limits |

## Combat screen (GameScene)

`scenes/GameScene.js` runs the round cycle (PLAY → countdown → choice → clash → result) and decides where to go when the match ends. The rest lives in focused modules:

| Piece | Responsibility |
|---|---|
| `managers/MatchSetup.js` | Opponent, difficulty and scenery for Story / Quick Play (pure, with tests) |
| `managers/OpponentAI.js` | CPU move: each opponent has a personality (`style` in `data/Opponents.js`: BRUTE, SCISSORS_FAN, MIRROR, HUNTER, CYCLE, STUBBORN, READER). `DIFFICULTY_MIX` sets how often it follows its style, uses the habit reader (`predictPlayer`: replays the match and keeps the human habit that guessed best) or plays at random. It reads `GameScene.roundHistory` and picks before the player chooses. Tests simulate hundreds of matches to check the balance (random players can't be beaten, every style can be exploited, EASY < MEDIUM < HARD) |
| `managers/MatchEnd.js` | What a finished match saves: campaign progress, Quick Play streak, stats and achievements (with tests) |
| `scenes/combat/CombatLayout.js` | Fighter columns, rival indicator position and the side-switch animation |
| `scenes/combat/CombatDialogues.js` | Speech bubbles and shuffled line decks |
| `scenes/combat/ContinuousShake.js` | Story level 3 camera shake |
| `ui/CombatUI.js`, `ui/components/ChoiceControls.js` | What is drawn |
| `scenes/online/OnlineVersusController.js` | Everything online (drives the rounds in a real match) |

## Settings rows

`ui/components/OptionRow.js` (with tests): every row of OPTIONS and the ONLINE panel shares the same layout and theme colors. `SwitchRow` (label + ON/OFF), `SelectorRow` (label + ‹ value ›, with optional fixed colors per option) and the base `OptionRow` for custom controls (the ONLINE button). `refreshColors()` on each row recolors it after a theme change.

## New version notice

`managers/UpdateCheck.js` (with tests) + `scenes/UpdateScene.js`. `npm version` writes `www/version.json` (`{ latest, minimum }`) through `scripts/sync-version.mjs`; the main menu reads it (from the page's own site on the web, from `ONLINE_CONFIG.PUBLIC_GAME_URL` in the app) after WHAT'S NEW.
- Newer `latest`: optional notice, UPDATE or LATER (once per version).
- Below `minimum` (`minimumVersion` in package.json): notice that cannot be closed. Raise it only when old versions must stop playing, e.g. when the online protocol changes.
- UPDATE reloads the page on the web and opens Google Play / the App Store in the app. Fill in `STORE_IDS.IOS_APP_STORE_ID` once Apple gives the id; until then iPhone gets no store button.
- The notice only reaches players who already have this code, so it must ship before the first store release.

## Player feedback

`scenes/FeedbackScene.js` (OPTIONS > FEEDBACK) + `managers/Feedback.js` (with tests). The comment goes to Sentry as user feedback (`captureFeedback`, or `captureMessage` on older SDKs), tagged with `app_version`, `language`, `platform` and `source: in-game`. Sentry's loader script downloads the full SDK on demand, so sending goes through `Sentry.onLoad` + `forceLoad`. The text box is a real HTML `<textarea>` over the canvas; keep its background slightly transparent (an opaque box over the WebGL canvas can leave a blank band).

## Online connection errors

`managers/ConnectionDiagnosis.js` (with tests): when a room cannot be created or joined, the lobby probes the Supabase server and the game's own site. Server down but site up → "the online server is not answering" (e.g. the free Supabase project was paused); nothing answers → "check your internet"; both answer → "try again".

## Screen effects and LESS MOTION

`managers/Motion.js` (with tests): use `shakeCamera(camera, ms, intensity)` and `flashCamera(camera, ms)` instead of `camera.shake` / `camera.flash`. With the LESS MOTION option on (`DataManager.isReducedMotion()`) they do nothing, and `playHyperspaceJump` (`ui/components/HyperspaceJump.js`) is skipped, as well as the window look, the ship turns and the speed pulses of the background. On the first launch the option follows the system's `prefers-reduced-motion`.

## Priority areas to refactor

- `CombatUI.js`: extract the selection, result and life panels as components.
- `DataManager.js`: keep only the state and move content transformations to pure data modules.

## Performance

- `?dev` in the address shows `managers/DevFps.js`: real FPS and the scenes drawn this frame (bottom-left).
- `coverScenesBelow` (`ui/components/SpaceParallax.js`): a screen that creates its own space is opaque, so the scenes below it are hidden (`sys.setVisible(false)`) from its first frame and shown again on its shutdown. Stacked screens (RIVAL FILES over STATS, VOICE over OPTIONS) restore in order.
- Measured on the Android emulator (WebView over CDP): the game step takes ~1.4 ms in the menu and ~3.6 ms in a match; the frame pacing (~19 ms) comes from the emulator.

## Quality status

- `npm run verify`: lint + type check (`tsc`, JS with JSDoc) + unit tests (Jest). Runs in CI and before each Netlify deploy.
- `npm run test:e2e`: real browser tests (Playwright/Chromium). `e2e/smoke.spec.js`: startup, a Quick Play round and the online/Quick Play separation. `e2e/story.spec.js`: first launch (language → title → story intro → profile → menu) and the whole Story mode (3 sectors → epilogue → credits → menu). `e2e/online.spec.js`: two tabs play a full Online Versus match and a rematch through a stand-in for Supabase (BroadcastChannel between the tabs, no network). Run in CI.
- `CHANGELOG.md`: notable changes per version; add to `[Unreleased]` with each change.
