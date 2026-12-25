# Changelog

All notable changes to RPS Retro. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/). The version lives in `package.json`
(`npm version x.y.z --no-git-tag-version` syncs web, Android and iOS); players see the highlights of each
release in the WHAT'S NEW screen (`www/src/data/WhatsNew.js`).

## [Unreleased]

### Added
- RIVAL FILES, opened from STATS: a card for each CPU rival with your record against it. Beat a rival twice to reveal its personality (how it plays and a tip to beat it); a golden PERSONALITY REVEALED notice announces it.
- Three RIVAL FILES achievements: DETECTIVE (reveal 3 personalities), GALACTIC TOUR (beat every rival) and CASE CLOSED (reveal them all). STATS fits the 14 achievements on short screens too.
- Developer FPS meter (`?dev` in the address): frame rate and the scenes being drawn.
- Browser test of a full two-player online match (room code, the same result on both phones, rematch) with a stand-in for Supabase, no network needed.
- The Android back button also closes STATS, RIVAL FILES, WHAT'S NEW, VOICE settings and the photo screen, and leaves the online lobby to the menu.

### Changed
- Screens with their own moving space (profile, options, stats, rival files...) stop drawing whatever they cover below (the shared background, the menu or the match) until they close. The game itself uses 1.5–3.5 ms per frame on the emulator, so no low-end mode is needed.

- Browser tests run one file at a time: running side by side they starved each other (5 s rounds, two tabs online) and failed at random.

### Fixed
- Choosing a move before the CPU had picked its own lost the first round on the spot (and later rounds reused the CPU's previous move); the CPU now chooses at the latest when the round resolves, without seeing your move.
- Losing a Quick Play match to any rival other than ZORG showed WINNER and played the victory tune (and a player named ZORG saw a defeat when winning).
- Opening OPTIONS during a round against the CPU let the timer run out behind it; the match now waits.
- VIBRATION off is respected everywhere (choosing a move, PLAY/NEXT and buttons still vibrated).
- Story level 3: Zorg's base shakes again after your first won round (it never triggered).
- Returning to the main menu restarted the whole space background (layers redrawn, rockets and UFOs cut short, DIM undone).
- Two quick taps on main menu buttons could start two modes at once.

## [1.4.0] - 2026-12-24

### Added
- 19 chiptune sound effects generated in code: victory, defeat and level-up tunes, achievement, countdown ticks, rival ready, heart lost, win streak, confirm/back, switches on/off, selector arrows, error, typing, panels and the ship (turn, boost, push back). `docs/sound-test.html` (built with `npm run sounds:page`) plays them all, in Spanish or English.
- `docs/play-store-release.md`: Google Play release kit (data safety answers, content questionnaires, ES/EN listing text, graphics and checklist).
- Every CPU opponent has a personality that can be discovered and exploited: OCTAVIUS loves rock, MATEO loves scissors, ECHO copies your last move, RAPTOR hunts it, OSCAR cycles, MICHAEL keeps his move until he loses, and JOHN and ZORG read your habits. Their intro lines give a hint. The difficulty sets how much the personality shows; on HARD every opponent also reads your habits.
- The phone is a window to space: tilting it (or moving the mouse) looks around, far space moving more than the asteroids near the glass. Opening a menu screen turns the ship, and in a match the ship speeds up on a won round, is pushed back on a lost one, goes faster in the decisive round and jumps when you win. LESS MOTION turns it all off.
- FEEDBACK in OPTIONS: players write a bug or an idea and it reaches Sentry with the game version, language and platform (no name or profile).

### Changed
- Privacy policy (ES/EN) explains the motion sensor (read only on the device, never sent) and states the game is aimed at players aged 13 and over.
- Profile screen uses the whole height: bigger planet, name box, avatar and species, larger section titles in the theme color, and a dark panel behind each section. On short screens it shrinks to fit.
- Online lobby errors tell apart "no internet" from "the online server is not answering", and are shown in a readable red.

## [1.3.0] - 2026-12-23

### Added
- Spaceship-window background: 4 parallax pixel-art layers (nebulas, stars, planets, asteroids) drawn in code, on every screen and in sync between them.
- Pixel-art UI icons (gear, speaker, microphone, trophy, lock, camera, switch sides, tutorial hand) instead of system emojis.
- Background rocket (random takeoffs and planet voyages) and UFO (cruise and tractor-beam abduction), with synthesized sounds.
- Privacy policy in English and Spanish, opened in the player's language.
- iOS permission prompts (camera, photos, microphone) in English and Spanish.
- Browser tests for the first launch (language, story intro, profile, menu) and the whole Story mode up to the epilogue.
- Hyperspace jump at the start of every match: the space background speeds up, the stars stretch into streaks and a flash marks the arrival.
- "New version" notice in the main menu: the game reads `version.json` from the website and offers UPDATE (Play Store, App Store or page reload) or LATER. Versions below `minimumVersion` get a notice that cannot be closed.
- LESS MOTION option (OPTIONS): turns off camera shakes, white flashes and the hyperspace jump. On the first launch it follows the system's "reduce motion" setting.

### Changed
- The game switches language completely: the default player name ("PLAYER 1" / "JUGADOR 1") and the credits are translated too, and counts use the singular for 1 ("1 WIN IN A ROW", "RECORD: 1 WIN").
- Capacitor 8.6.3 → 8.7.2; `npm audit` reports no production vulnerabilities.
- Code, comments, tests and docs are in English; player-facing text lives only in `data/i18n/`.
- The title ring on the splash screen sits on a dark disc with outlined letters, so it stays readable over the moving background.
- The achievements list in Statistics sits in a dark window, like the numbers above it.
- GameScene split into focused modules (MatchSetup, MatchEnd, combat layout, dialogues, shake) and a shared OptionRow component for the settings rows.

### Fixed
- Brand-new players saw the WHAT'S NEW window right after the story intro.

### Removed
- 13 background images no longer used (-1.9 MB of loading).
- The unused pause overlay.

## [1.2.0] - 2026-12-06

### Added
- Voice messages in Online Versus (push to talk, 5 s), off by default and only when both players turn them on, with a VOICE CHAT panel (mic level, mic test, rival volume).
- Your own photo as a 16-bit pixel-art avatar, with quick styles and ADJUST FILTER fine controls.
- Mutual pixel-art photo sharing with the online rival (show / hide).
- Stats and 11 achievements, first-time tips and the WHAT'S NEW screen.
- English / Spanish with a first-launch language picker.
- Invite links that join the room directly, with a preview card, and a SHARE CODE button.
- Rematch in the same room with a running series score.
- 16-bit interface: pixel buttons, panels, combat screen, timer bars, rounded screen border and pixel transitions.
- Hand clash effect with sparks and hit-stop, and a round win streak badge.
- Animated pixel logo in the main menu.

### Changed
- Full screen on modern phones (edge to edge, immersive mode, safe areas).

### Fixed
- Joining a room right after it was created said "ROOM NOT FOUND".
- App icon and splash showed the wrong name.
- On iPhone, the keyboard covered the name field.

### Removed
- 34 unused images (APK 34 MB → 27 MB).

## [1.1.0] - 2026-11-26

### Added
- Online Versus: 1 vs 1 matches with a room code over Supabase Realtime, with emoji reactions, fair moves (commit / reveal) and recovery from network drops.
- Native Android and iOS icons and splash screens.
- CI on GitHub Actions (lint, type check, unit and browser tests) gating the Netlify deploys.

### Changed
- Online logic moved out of GameScene into OnlineVersusController.
- Music and images compressed (about 15 MB less).

### Fixed
- Quick Play and Story no longer inherit the Online Versus state.

## [1.0.0] - 2025-12-28

### Added
- First complete version: Story mode with Captain Robert and Zorg (3 sectors and epilogue), Quick Play against CPU opponents, profiles, fatalities, dialogues and settings.

[Unreleased]: https://github.com/thiislit/ggg/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/thiislit/ggg/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/thiislit/ggg/compare/b6f91a4...v1.3.0
[1.2.0]: https://github.com/thiislit/ggg/compare/28244e1...b6f91a4
[1.1.0]: https://github.com/thiislit/ggg/compare/1710aba...28244e1
[1.0.0]: https://github.com/thiislit/ggg/commit/1710aba
