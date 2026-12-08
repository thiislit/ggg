# Arquitectura de RPS Retro

## Propósito

RPS Retro es un juego de piedra, papel o tijera creado con Phaser y empaquetado para Android e iOS con Capacitor. La fuente de verdad de la experiencia es la aplicación web en `www/`; las carpetas `android/` e `ios/` son proyectos nativos generados y sincronizados desde esa aplicación.

## Mapa del código

```text
www/
├── index.html              Punto de entrada web y carga de Phaser
├── src/main.js             Configuración y registro de escenas
├── src/scenes/             Pantallas y flujo de juego
├── src/managers/           Lógica reutilizable: combate, datos, audio, guardado y móvil
├── src/ui/                 Componentes visuales e interacción de combate
├── src/data/               Contenido configurable: oponentes, idioma, diseño y recursos
├── src/constants/          Valores globales y claves de recursos
├── css/                    Estilos de la página contenedora
└── assets/                 Audio, imágenes, iconos y librerías locales

android/ y ios/             Contenedores nativos de Capacitor
assets/ y source_design/    Iconos, splash y fuentes de diseño originales
__mocks__/                  Sustitutos para pruebas que no cargan Phaser real
```

## Estilo visual (colores y textos)

- Colores fijos con nombre en `CONFIG.PALETTE` (`data/config.js`): `GOLD`, `CONFIRM`, `WIN_STR`, `LOSE_STR`, `DANGER_STR`, `MUTED_STR`, `SUBTLE_STR`, `DIM_STR`, `OFF`, `OFF_DARK`, `REC`, colores de dificultad. Los del tema (verde/morado/azul) siguen en `CONFIG.THEME`. **No escribir colores a mano** (salvo blanco/negro).
- Fuente: siempre `CONFIG.FONTS.MAIN`. Para textos nuevos, `pixelText(scene, x, y, texto, { size: 'BODY' })` (`ui/components/PixelText.js`, tamaños TITLE · HEADING · BODY · LABEL · SMALL · TINY).
- Atajos de desarrollo del menú (teclas 1/2/3 = niveles de campaña, E = epílogo): solo con `?dev` en la dirección.

## Reglas de trabajo

1. No se debe acceder a una ruta de recurso directamente desde una escena cuando exista una clave en `AssetManifest.js` o `AssetKeys.js`.
2. La lógica de reglas de juego debe vivir en `managers/`; las escenas deben concentrarse en flujo, animación e interacción.
3. Los cambios web se validan primero con `npm run verify`.
4. Después de modificar recursos o complementos de Capacitor se ejecuta `npm run sync` antes de probar Android o iOS.
5. `android/` e `ios/` no se editan manualmente salvo configuraciones nativas que estén documentadas; cualquier cambio nativo debe probarse en un dispositivo o emulador.

## Pantalla completa

- **Alto adaptable**: el ancho del juego es siempre 720 y el alto se calcula con la proporción real de la pantalla (`managers/ScreenFit.js`, entre 1280 y 1700). Las escenas deben posicionar con `this.scale.height`, nunca con 1280 fijo.
- **Borde a borde**: `viewport-fit=cover` (index.html) + plugin `SystemBars` de Capacitor (`hidden: true`, modo inmersivo) + tema Android con `windowLayoutInDisplayCutoutMode=shortEdges`.
- **Zona de la cámara**: SplashScene guarda `safeTop`/`safeBottom` (unidades del juego) en el registry. Para textos o botones cerca de los bordes usar `belowSafeTop(scene, y)` y `aboveSafeBottom(scene, y)`.
- En Android con WebView < 140 Capacitor aparta la app de la zona de la cámara (queda una franja); con WebView actual (teléfonos al día) ocupa toda la pantalla.

## Interfaz 16 bits

- Botones y ventanas usan plantillas de 16×16 en gris (`www/assets/ui/`, generadas con `tools/generate-ui-skins.js`) estiradas en 9 partes (*nine-slice*, esquinas de 4 px) y pintadas con el color del tema.
- Todo pasa por `ui/components/PixelFrame.js` (`addPixelFrame`). El *nine-slice* de Phaser solo existe con WebGL: si no hay, devuelve `null` y cada sitio dibuja su diseño plano anterior.
- Convertidos: `RetroButton` (todos los botones), diálogos de combate, ventana de la historia, récord del menú, campo de nombre, código y teclado de la sala online, marcador de serie, marco de la pantalla de combate, marcos de avatar, botón PLAY/NEXT, botones de piedra/papel/tijera, selectores con flechas, interruptores y deslizadores de OPTIONS.
- El marco de pantalla (`ui_border`, 80×80) tiene esquinas redondeadas que siguen la curva de las pantallas modernas: radio ≈ 55 px reales, suficiente para iPhone Pro; en pantallas con esquinas menores solo se ve más redondo (esquinas fijas de 38 px, `BORDER_SLICE`).
- Los círculos (`ui_round`, `ui_ring`, 24×24) no se estiran: se agrandan un número entero de veces (`addPixelImage`).
- Barra de tiempo del combate: 10 bloques por lado que se apagan (`PixelTimeBar` en `CombatTimer.js`); paneles de emojis online con aros (`ui_ring`, centro transparente).
- Transiciones: `ui/PixelTransition.js` engancha un pixelado por escalones a `camera.fadeIn/fadeOut` (instalado en `main.js`), así ninguna escena tiene que cambiar.
- Choque de manos al revelar la ronda: `ui/components/ClashEffect.js` (embestida → chispas pixeladas + micropausa → el perdedor sale despedido en rojo). El destello, la sacudida y la rotura de corazones (`HeartBar.shatter`) ocurren en el impacto.
- Racha de rondas ganadas seguidas (por sesión, sigue entre revanchas y niveles; se reinicia en el menú): `managers/RoundStreak.js` + insignia `ui/components/StreakBadge.js` (x2 color del tema, x3 dorada "¡EN LLAMAS!", x5 "¡IMPARABLE!" con zoom; al perder una racha de 2+ se ve "RACHA ROTA" cayendo).
- Menú principal: logo hecho con la fuente pixel (`ui/components/MenuLogo.js`: cae con rebote, brillo con máscara, manos que chocan), HISTORIA destacado, ONLINE y RÁPIDO lado a lado, OPCIONES en el engranaje de abajo a la izquierda; los botones entran escalonados y parpadean al tocarlos (`addMenuButton`). Las pruebas e2e tocan los botones por su posición real (`menuButtons`).
- Fondo de todo el juego, "ventana de nave": `ui/components/SpaceParallax.js`. 4 capas pixel art dibujadas en código (nebulosas, estrellas, planetas, asteroides y polvo) en texturas de 512×512 que se repiten en horizontal sin costura (`TileSprite` ×4) y se deslizan a la izquierda a distinta velocidad, meciéndose un poco. La distancia del viaje (`voyage`) es compartida: `BackgroundScene` y las pantallas con fondo opaco propio (perfil, opciones, estadísticas, foto, voz) crean su copia y no saltan al cambiar de pantalla. El tema de opciones tiñe la nebulosa (`setTheme`); los niveles de campaña muestran su galaxia/estrella/agujero negro entre planetas y asteroides. Para usar imágenes hechas fuera (IA, etc.), basta con cargar texturas con las mismas claves (`px_nebula`, `px_far_stars`, `px_planets`, `px_asteroids`). Estrellas fugaces: `ui/components/StarField.js`.
- Iconos de la interfaz en pixel art: `ui/components/PixelIcons.js` (engranaje, altavoz on/off, micro, trofeo, candado, cámara, cambiar de lado, mano del tutorial). Cuadrículas de 16×16 dibujadas en código con una paleta común, en lugar de emojis (que cada sistema dibuja distinto). `addIcon` para una imagen, `addIconButton` para un botón tocable (zona de 72 px) con `setIcon` para cambiar el dibujo. Los emojis de reacciones online y las manos de piedra, papel o tijera siguen siendo emojis.
- Cohete de fondo (en todas las pantallas, desde `BackgroundScene`): `ui/components/Rocket.js`, pixel art dibujado en código (15×26, fuego de 3 fotogramas). Cada 25–45 s, despegue (encendido, falso arranque, humo, trayectoria y velocidad al azar) o viaje en curva hacia un planeta lejano. Sonidos generados con Web Audio en `managers/RocketSound.js` (sin archivos; respetan silencio y volumen de efectos). `?rocket` en la dirección lanza uno cada 9 s para probar.
- Nave alienígena de fondo (también desde `BackgroundScene`): `ui/components/Ufo.js`, platillo pixel art (23×12, luces de 3 fotogramas). Cada 30–55 s, paseo (se para a mirar, escapa o salta al hiperespacio) o abducción (rayo tractor que sube estrellas). Sonidos en `managers/UfoSound.js` (Web Audio). `?ufo` lanza una cada 10 s.
- Texto mínimo legible: 10–12 px (en un teléfono el juego se ve a ~55 % de su tamaño).

## Foto de perfil (pixel art)

- En PLAYER PROFILE, al final de los avatares: **📷 ADD PHOTO** → escena `PhotoScene` (CAMERA / GALLERY, estilo rápido RETRO · SNES · HD, **ADJUST FILTER** con DETAIL, COLORS, SATURATION, CONTRAST, DITHERING y DARK OUTLINE → estilo CUSTOM, USE THIS PHOTO, DELETE PHOTO). Los ajustes se guardan con la foto (`settings`).
- `managers/PhotoPicker.js`: en la app usa `@capacitor/camera` (`takePhoto` con cámara frontal / `chooseFromGallery`); en la web, `<input type="file">`.
- `managers/PixelPortrait.js`: el filtro (recorte cuadrado → N×N promediado → saturación/contraste → paleta k-means → tramado Bayer → contorno → fondo de cuadrícula). Funciones puras con tests.
- `managers/CustomAvatar.js`: textura `player_custom_photo` creada al arrancar (SplashScene) desde `DataManager.getCustomPhoto()` (retrato PNG ~8 KB + recorte JPEG 256 px ~30 KB, para cambiar de estilo sin repetir la foto).
- **Privacidad:** la foto solo se guarda en el teléfono. En el perfil de la sala se envía `DataManager.getPublicAvatar()` (el último avatar del juego elegido), nunca la foto.
- **PHOTO SHARING** (`managers/PhotoShare.js`, con tests): intercambio **mutuo** del retrato pixel art en partidas online. Se activa en YOUR PHOTO (SHARE ONLINE) o en OPTIONS → ONLINE ⚙ (apagado por defecto). Solo se envía el retrato (~13 KB, nunca la foto original) y solo si es tu avatar; al recibir se valida (PNG ≤ 60 KB). La foto del rival es una textura temporal (`rival_photo`) que se borra al acabar la partida; 🙈/👁️ en la esquina superior izquierda del avatar del rival la oculta o la vuelve a mostrar (la foto se conserva mientras está oculta). Mensajes: `photo-status` { enabled, reply } y `photo` { data }.
- Permisos iOS: `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription`. Android no necesita permisos (Photo Picker y cámara del sistema).

## Idiomas (inglés / español)

- Todos los textos pasan por `t('CLAVE')` (`managers/I18n.js`). Diccionarios: `data/i18n/en.js` (base) y `data/i18n/es.js`. Un test exige que ambos tengan **las mismas claves** y los mismos `{PARÁMETROS}`.
- Valores internos (especie, planeta, dificultad) se guardan en inglés y se traducen solo al mostrarlos (`tValue('SPECIES', 'HUMAN')`).
- La primera vez se elige idioma (`scenes/LanguageScene.js`, el del teléfono aparece primero); después se cambia en OPTIONS → LANGUAGE. Se guarda en `DataManager` (`language`).
- La fuente pixel dibuja mal Á É Í Ó Ú: al mostrar se escriben sin tilde (`forPixelFont`); Ñ, ¡ ¿ y minúsculas con tilde se mantienen.
- Textos largos se encogen solos para caber (`fitText` en botones y récord).
- **Añadir un texto nuevo:** crear la clave en `en.js` y en `es.js` y usar `t('CLAVE')`. **Añadir un idioma:** copiar `en.js`, traducirlo y registrarlo en `I18n.js` (`DICTIONARIES` y `LANGUAGES`).

## Estadísticas, logros y ayudas

- `managers/StatsManager.js` (con tests): partidas, victorias por modo, rondas, jugadas por tipo, victorias perfectas, voces enviadas; 11 logros con progreso. Se guarda en el teléfono (`stats`, `achievements`). GameScene registra rondas (`showResults`) y partidas (`finishGame`).
- Avisos dorados "ACHIEVEMENT UNLOCKED" (`ui/components/AchievementToast.js`): en GAME OVER, menú principal (tras WHAT'S NEW), perfil (foto) y al enviar una voz.
- Pantalla **STATS** (`scenes/StatsScene.js`): se abre tocando el récord del menú principal (🏆 … ►).
- `managers/Onboarding.js` (con tests): consejos de primera vez (`ui/components/TipBubble.js`: perfil → ADD PHOTO, sala → link de invitación, primera partida online → micrófono) y **WHAT'S NEW** (`data/WhatsNew.js`, `scenes/WhatsNewScene.js`) solo para quien actualiza (los jugadores nuevos no lo ven).
- Al publicar una versión nueva: añadir su entrada al principio de `data/WhatsNew.js` y subir la versión con `npm version x.y.z --no-git-tag-version` (sincroniza web, Android e iOS).

## Publicar en la web (Netlify)

- Netlify publica **solo la rama `production`**. Los commits van a `master` (respaldo, sin gastar créditos).
- Publicar = `git push origin master:production`.

## Online Versus

Partidas 1 contra 1 entre dos dispositivos usando **Supabase Realtime** (sin tablas ni servidor propio).

```text
MainMenuScene ─► OnlineLobbyScene ─► GameScene (+ OnlineVersusController) ─► GameOverScene ─┬─► REMATCH: GameScene (misma sala)
                                                                                            └─► NEW ROOM: OnlineLobbyScene
                 crear / unirse con      rondas sincronizadas, emojis,
                 código de 5 dígitos     desconexiones
```

| Pieza | Responsabilidad |
|---|---|
| `data/onlineConfig.js` | URL y clave *publishable* de Supabase (pública por diseño; nunca la `secret`/`service_role`) |
| `managers/OnlineChannel.js` | Interfaz del canal (`send`, `on`, `close`) y rival simulado para PRACTICE |
| `managers/SupabaseOnlineChannel.js` | Sala real: presencia (quién está, máx. 2), broadcast de mensajes, reconexión |
| `managers/OnlineMatch.js` | Protocolo de ronda `ready → commit → reveal` (jugadas justas con huella + sal) |
| `managers/RematchHandshake.js` | Acuerdo de revancha en GAME OVER: empieza solo si ambos aceptan (reintentos + respuesta, como las rondas) |
| `scenes/online/OnlineVersusController.js` | Todo lo online dentro de `GameScene`; Quick Play/Story nunca lo crean |

**Invitación por link**: SHARE CODE envía `…/?room=12345` (`managers/ShareManager.js`). SplashScene guarda el código en el registry (`inviteRoom`) y MainMenuScene entra directo a `OnlineLobbyScene` uniéndose a esa sala. La tarjeta de vista previa (WhatsApp, iMessage) sale de las etiquetas `og:` de `index.html` y de `assets/icons/share-card.jpg`. La app nativa usa `ONLINE_CONFIG.PUBLIC_GAME_URL` para el link; si cambia el dominio de Netlify, hay que actualizar ese valor y las etiquetas `og:`.

**Mensajes de voz (walkie-talkie)**

- Tu avatar tiene un botón 🎙️ en la esquina superior derecha: el primer toque activa la voz; después, cada toque graba hasta **5 s** (tocar otra vez lo envía antes). En el avatar del rival, su estado (🔇/🔊); tocarlo lo silencia.
- `managers/VoiceClip.js`: graba con Web Audio, baja a **8 kHz PCM 16 bits** en base64 (~107 KB por 5 s; Supabase Free admite 256 KB por mensaje) y reproduce por el contexto de audio del juego (ya desbloqueado: iPhone no bloquea el audio recibido). Mismo formato en iPhone, Android y web.
- `managers/VoiceChat.js` (protecciones, con tests): apagado por defecto (`DataManager.isVoiceChatOn`, interruptor VOICE CHAT en OPTIONS); solo se envía si **ambos** lo activaron; pausa de 3 s entre mensajes; se descartan audios inválidos o seguidos (<2 s); silenciar al rival; nada se guarda en ningún servidor.
- La música baja mientras se graba o suena una voz (`AudioManager.duckMusic`).
- Panel **VOICE CHAT** (`scenes/VoiceSettingsScene.js`, se abre desde la fila VOICE CHAT de OPTIONS): encendido/apagado, **MIC LEVEL** (ganancia 0,1–2×), **TEST MIC** (graba 3 s con medidor de 10 bloques y lo reproduce) y **RIVAL VOLUME** (0–2×). Se guardan en `DataManager` (`micGain`, `voiceVolume`).
- Permisos: `RECORD_AUDIO` (Android) y `NSMicrophoneUsageDescription` (iOS). El permiso se pide solo al activar la voz.
- Al publicar: declarar en Play *Data safety* que se transmite audio y fotos pixel art entre jugadores (no se almacenan) y mencionarlo en la política de privacidad; el silencio (voz) y 🙈 (foto) cubren el requisito de poder bloquear contenido de otros jugadores.

**Tolerancia a fallos de red**

- Supabase reconecta solo; `SupabaseOnlineChannel` vuelve a anunciar la presencia (mismo `joinedAt`) y emite `connection`.
- `OnlineMatch` reenvía cada 2 s lo pendiente y responde a duplicados (marcados `reply` para evitar bucles): un mensaje perdido no congela la partida.
- Tiempo límite propio por ronda (`setTimeout`): si el temporizador visual de Phaser se congela (app en segundo plano) la ronda se cierra como "no eligió a tiempo".
- Al terminar la partida la sala sigue abierta **15 s** en segundo plano (`LINGER_MS`): si al rival se le perdió la última jugada, la recupera con sus reintentos en vez de quedarse en "WAITING FOR RIVAL...". Si se abandona a mitad, se cierra al instante.
- Rival desconectado: aviso y **20 s de gracia** (`RIVAL_GRACE_MS`) para volver; si no vuelve, se regresa a la sala.
- Sin conexión no se envía nada (evita la vía REST de Supabase y gasto de cuota); los reenvíos recuperan al volver.
- Comprobado contra el servidor real cortando el WebSocket a mitad de ronda: reconexión ~1 s y resultado idéntico en ambos.

**Capacidad del plan Free de Supabase** ([límites](https://supabase.com/docs/guides/realtime/limits), [precios](https://supabase.com/docs/guides/realtime/pricing))

| Límite | Valor | Qué significa para el juego |
|---|---|---|
| Conexiones simultáneas | 200 | ~100 partidas a la vez (1 conexión por dispositivo en sala o partida) |
| Mensajes al mes | 2 millones | Una partida típica gasta ~150–300 mensajes (contando envío y recepción) → del orden de **7.000–13.000 partidas/mes** |
| Mensajes por segundo | 100 | Sobra: una partida envía unos pocos por segundo en los picos |
| Al superar la cuota | Se corta, no se cobra | Revisar *Project → Reports → Realtime* en Supabase; el plan Pro sube los límites |

## Áreas prioritarias para refactorizar

- `GameScene.js`: separar el ciclo de ronda, coordinación visual y navegación (la parte online ya está en `OnlineVersusController`).
- `CombatUI.js`: extraer los paneles de selección, resultado y vida como componentes.
- `DataManager.js`: conservar únicamente el estado y mover transformaciones de contenido a módulos de datos puros.

## Estado de calidad

- `npm run verify`: lint + comprobación de tipos (`tsc`, JS con JSDoc) + pruebas unitarias (Jest). Se ejecuta en CI y antes de cada deploy de Netlify.
- `npm run test:e2e`: pruebas en navegador real (Playwright/Chromium) del arranque, una ronda de Quick Play y la separación online/Quick Play. Se ejecutan en CI.
- Pendiente: prueba e2e del flujo completo de campaña (inicio → perfil → menú → combate → resultado → epílogo).
