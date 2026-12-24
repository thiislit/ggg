# RPS Retro 🎮

Retro **Rock, Paper, Scissors** game with a story, fights, dialogues, a life bar and special effects.

## 📁 Project Structure

```text
ggg/
├── www/                       # Web app source code (Capacitor webDir)
│   ├── index.html             # Main HTML entry point
│   ├── css/                   # Stylesheets
│   ├── assets/                # Game images, audio, fonts and sprite sheets
│   └── src/                   # JavaScript code (ES Modules)
│       ├── main.js            # Phaser game initialization
│       ├── scenes/            # Phaser scenes (GameScene, MainMenu, Story, etc.)
│       ├── managers/          # System managers (AudioManager, Storage, Combat, etc.)
│       ├── ui/                # Interactive UI components
│       ├── data/              # Opponent data, settings and levels
│       └── constants/         # Asset keys and global constants
├── scripts/                   # Utility scripts
│   ├── launch_game.bat        # 1-click local development server
│   └── create_shortcut.ps1    # Desktop shortcut generator
├── android/                   # Native Android project (Capacitor)
├── ios/                       # Native iOS project (Capacitor)
├── assets/                    # Official icons and splash for native builds
├── source_design/             # Original designs and resources
├── ARCHITECTURE.md            # How the code is organized and the working rules
├── TESTS.md                   # Test architecture documentation
├── CHANGELOG.md               # Notable changes per version
└── jest.config.cjs            # Jest configuration (ESM / JSDOM)
```

## 🚀 How to Launch the Game

### 1. From the Desktop (1-Click)
Double-click the **`Jugar RPS Retro.lnk`** icon or the **`🎮 Jugar RPS Retro.bat`** file on your Desktop
(created by `scripts/create_shortcut.ps1`).

### 2. From the Terminal
```bash
npm start
```
This starts the local web server and opens the game at `http://localhost:8080`.

## 🧪 Tests

```bash
npm run verify     # lint + type check + unit tests (Jest)
npm run test:e2e   # real browser tests (Playwright / Chromium)
```

## 📱 Mobile Sync (Capacitor)

To build and update the native platforms:
```bash
npm run sync
```

## 🌐 Languages

The game is in English and Spanish. All player-facing text lives in `www/src/data/i18n/`
(`en.js` is the base language); code, comments and docs are in English.
