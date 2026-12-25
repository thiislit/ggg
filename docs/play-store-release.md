# Google Play release kit (version 1.4.0)

Drafted on 2026-12-24 from what the game actually does (code, `privacy.html`, `AndroidManifest.xml`).
Google changes the console wording and some rules over time: **check each answer against the live
Play Console** before submitting. Choices made by the creator are marked **✔ Decided** (2026-12-24).

Related: [play-store-ia.md](play-store-ia.md) (AI-made art: which listing images need the AI label).

---

## 1. Before you start

| Item | Status |
|---|---|
| Privacy policy URL | `https://<netlify-site>/privacy.html` (opens in ES with `?lang=es`). **Netlify must be deploying**, or the link the store checks is dead. |
| App id | `com.axel.rpsretro` |
| Version | `1.4.0` (versionCode `10400`) |
| Target / min SDK | 36 / 24 |
| Signed bundle | Build an `.aab` in Android Studio with the upload keystore (never commit the keystore). |
| Closed test | New **personal** developer accounts must run a closed test before production. As of late 2024 that was **12 testers for 14 days in a row** — confirm the current numbers in the console. Friends testing the game count. |

---

## 2. Data safety form (draft answers)

The game has **no accounts, no ads and no analytics**. Data that leaves the device:

| What | Goes to | Stored? | Optional? |
|---|---|---|---|
| Crash / error reports (device and OS type, error details, IP address) | Sentry | Yes, Sentry keeps them for a limited time | No (automatic) |
| Feedback text + game version, language, platform | Sentry | Yes | Yes (only if the player sends it) |
| Public profile (player name, in-game avatar, species, planet), moves, emoji reactions | Other player, relayed live by Supabase Realtime | No, relayed only | Needed only for Online Versus |
| Voice messages (max 5 s) | Other player, relayed live | No | Yes, off by default |
| Pixel-art version of the profile photo | Other player, relayed live | No (deleted at match end) | Yes, off by default |
| Version check request | Netlify (`version.json`) | No personal data | Automatic |

Stays on the device only: profile, settings, stats, achievements, story progress, original photo,
motion sensor readings.

### Suggested answers

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data encrypted in transit? | **Yes** (HTTPS / secure WebSocket) |
| Do you provide a way for users to request that their data is deleted? | **Yes**: no account data is stored; for Sentry reports or feedback, players can ask through the contact in the privacy policy. |

Data types to declare (conservative: declaring more is safer than declaring less):

| Category › Type | Collected | Shared | Ephemeral | Required / optional | Purpose |
|---|---|---|---|---|---|
| App info and performance › Crash logs | Yes | No | No | Required | App functionality (fixing errors) |
| App info and performance › Diagnostics | Yes | No | No | Required | App functionality |
| App activity › Other user-generated content (feedback text) | Yes | No | No | Optional | App functionality (fixing bugs, improving the game) |
| Personal info › Name (player nickname, sent to the rival) | Yes | No ¹ | **Yes** | Optional | App functionality |
| Audio › Voice or sound recordings (voice messages) | Yes | No ¹ | **Yes** | Optional | App functionality |
| Photos and videos › Photos (pixel-art avatar) | Yes | No ¹ | **Yes** | Optional | App functionality |

¹ Sending to the other player is something the player starts in Online Versus; Google treats
user-initiated transfers as not "sharing". If the console asks, describe them as relayed live and not stored.

**✔ Decided — IP address:** Sentry, Netlify and Google Fonts see the IP address, as any web request does.
Google has no "IP address" data type; it only counts as *Location* when it is used to work out where the
player is, which the game never does. **Do not declare Location.** If a future console version asks about
IP addresses directly, answer that they are only used by those services to deliver content and error reports.

---

## 3. App content questionnaires

| Section | Answer |
|---|---|
| Ads | **No ads** |
| App access | **All functionality available without special access** (no login) |
| Target audience | **✔ Decided: 13 and over** (tick 13–15, 16–17 and 18+). This keeps the app out of the *Families* policy, which would require every SDK (Sentry, Supabase) to be Families-certified. If the console asks whether the app could unintentionally appeal to children, answer honestly: the pixel-art style is family-friendly, but there are no child-directed features, no ads and no purchases. |
| Content rating (IARC) | Cartoon/fantasy violence: **mild** (hand "fatality" animations, no blood). Users can interact: **Yes** (online duels with emoji and optional voice, only with someone who has your room code). Shares location: **No**. Digital purchases: **No**. |
| News app / COVID / government | No |
| Data safety | Section 2 above |
| Permissions | `RECORD_AUDIO`: voice messages in Online Versus, asked the first time voice chat is turned on. `VIBRATE`, `INTERNET`: standard. |

---

## 4. Store listing

Limits: title 30 characters, short description 80, full description 4000.

### English

**Title:** RPS Retro

**Short description (79):**
Rock, paper, scissors in space: rivals with personality, story and online duels

**Full description:**

RPS RETRO turns rock, paper, scissors into a pixel-art space duel.

★ STORY MODE
Captain Robert is stranded and Zorg has taken his daughter. Cross three sectors and defeat Zorg in the ancient duel.

★ RIVALS WITH PERSONALITY
ECHO copies you, RAPTOR hunts your last move, OCTAVIUS loves rock... Every rival has a trick. Find it and beat them. JOHN and ZORG read your habits.

★ ONLINE VERSUS
Challenge a friend with a room code or an invite link. Emoji reactions, optional voice messages and pixel-art photo avatars.

★ A WINDOW TO SPACE
Tilt your phone and look around: nebulas, planets and asteroids slide by, rockets take off and UFOs abduct stars. Every match starts with a hyperspace jump.

★ 16-BIT FEEL
Chiptune sounds, fatalities, win streaks and a pixel-art universe drawn in code.

★ YOUR PILOT
Pick your planet, species and avatar, or turn your own photo into pixel art.

★ STATS AND ACHIEVEMENTS
Track your record, streaks and favorite moves.

No accounts. No ads. In English and Spanish. LESS MOTION option for players sensitive to motion.

### Español

**Título:** RPS Retro

**Descripción breve (76):**
Piedra, papel o tijera espacial: rivales con personalidad, historia y online

**Descripción completa:**

RPS RETRO convierte piedra, papel o tijera en un duelo espacial pixel art.

★ MODO HISTORIA
El capitán Robert está varado y Zorg se ha llevado a su hija. Cruza tres sectores y vence a Zorg en el duelo ancestral.

★ RIVALES CON PERSONALIDAD
ECHO te copia, RAPTOR caza tu última jugada, OCTAVIUS adora la piedra... Cada rival tiene su truco. Descúbrelo y gánale. JOHN y ZORG leen tus hábitos.

★ VERSUS ONLINE
Reta a un amigo con un código de sala o un enlace de invitación. Reacciones con emojis, mensajes de voz opcionales y avatares con tu foto en pixel art.

★ UNA VENTANA AL ESPACIO
Inclina el móvil y mira a tu alrededor: nebulosas, planetas y asteroides pasan de largo, despegan cohetes y los ovnis abducen estrellas. Cada partida empieza con un salto al hiperespacio.

★ SENSACIÓN 16 BITS
Sonidos chiptune, fatalities, rachas de victorias y un universo pixel art dibujado en código.

★ TU PILOTO
Elige tu planeta, especie y avatar, o convierte tu propia foto en pixel art.

★ ESTADÍSTICAS Y LOGROS
Sigue tu récord, tus rachas y tus jugadas favoritas.

Sin cuentas. Sin anuncios. En español e inglés. Opción MENOS EFECTOS para quien sea sensible al movimiento.

---

## 5. Graphics

| Asset | Spec | Suggested content |
|---|---|---|
| App icon | 512 × 512 PNG, 32-bit | Current icon: `assets/icon.png` (source) or `www/assets/icons/icon-512.webp` converted to PNG |
| Feature graphic | 1024 × 500 JPG/PNG, no transparency | RPS RETRO logo over the space background, two avatars facing each other |
| Phone screenshots | 2–8 images, 9:16, 1080 × 1920 or more | 1. Main menu · 2. Combat at the hand clash · 3. Rival intro line (personality hint) · 4. Profile screen · 5. Story mode transmission · 6. Online lobby with room code · 7. Victory screen · 8. Stats and achievements |

Screenshots can be taken automatically from the browser version in both languages (one set per listing
language). Remember the AI label for images that show avatars, characters, planets or the icon
(see [play-store-ia.md](play-store-ia.md)).

---

## 6. Release checklist

1. Netlify deploying and `privacy.html` reachable.
2. Test 1.4.0 on a real Android phone (sound, tilt, online over mobile data).
3. Build and sign the `.aab` (versionCode 10400).
4. Create the app in Play Console, fill sections 2–5.
5. Closed test with friends for the required days.
6. Apply for production, then publish.
