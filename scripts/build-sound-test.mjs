// Builds docs/sound-test.html: a standalone page (opens with a double click, no server)
// to listen to every generated sound effect of the game, in Spanish or English.
// The sounds come straight from www/src/managers/SynthSfx.js, so the page always plays
// exactly what the game plays. Run: npm run sounds:page
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const synthSource = readFileSync(join(root, 'www/src/managers/SynthSfx.js'), 'utf8').replace(
    /^export /gm,
    ''
);

/**
 * Groups of sounds. Each sound: [call, { es: [label, where it plays], en: [...] }].
 * `call` is run on the page (play(name, options) or a demo helper).
 */
const GROUPS = [
    {
        es: '1. Fin de partida y progreso',
        en: '1. End of match and progress',
        sounds: [
            [
                "play('victory')",
                {
                    es: ['Victoria', 'Pantalla final cuando ganas'],
                    en: ['Victory', 'End screen when you win'],
                },
            ],
            [
                "play('defeat')",
                {
                    es: ['Derrota', 'Pantalla final cuando pierdes'],
                    en: ['Defeat', 'End screen when you lose'],
                },
            ],
            [
                "play('levelUp')",
                {
                    es: ['Nivel superado', 'Modo Historia: sector asegurado'],
                    en: ['Level up', 'Story mode: sector secured'],
                },
            ],
            [
                "play('achievement')",
                {
                    es: ['Logro', 'Aviso de logro desbloqueado'],
                    en: ['Achievement', 'Achievement unlocked notice'],
                },
            ],
        ],
    },
    {
        es: '2. Combate',
        en: '2. Combat',
        sounds: [
            [
                'countdown()',
                {
                    es: ['Cuenta atrás', 'Los 3 últimos segundos para elegir (tic, tic, TIC)'],
                    en: ['Countdown', 'Last 3 seconds to choose (tick, tick, TICK)'],
                },
            ],
            [
                "play('rivalReady')",
                {
                    es: ['Rival listo', 'La máquina o el rival online ya eligió'],
                    en: ['Rival ready', 'The CPU or the online rival has chosen'],
                },
            ],
            [
                "play('heartLost')",
                {
                    es: ['Pierdes un corazón', 'En el choque de manos, al perder una vida'],
                    en: ['Heart lost', 'At the hand clash, when you lose a life'],
                },
            ],
            [
                "play('streak', { level: 2 })",
                {
                    es: ['Racha x2', 'Insignia de racha de victorias'],
                    en: ['Streak x2', 'Win streak badge'],
                },
            ],
            [
                "play('streak', { level: 3 })",
                {
                    es: ['Racha x3', 'Cada racha suena más aguda'],
                    en: ['Streak x3', 'Each streak sounds higher'],
                },
            ],
            ["play('streak', { level: 5 })", { es: ['Racha x5', ''], en: ['Streak x5', ''] }],
        ],
    },
    {
        es: '3. Interfaz',
        en: '3. Interface',
        sounds: [
            [
                "play('confirm')",
                {
                    es: ['Confirmar', 'GUARDAR PERFIL, ENVIAR comentario'],
                    en: ['Confirm', 'CONFIRM PROFILE, SEND feedback'],
                },
            ],
            [
                "play('back')",
                {
                    es: [
                        'Volver',
                        'VOLVER en opciones, logros, voz y online; borrar en el teclado',
                    ],
                    en: ['Back', 'BACK in options, stats, voice and online; delete on the keypad'],
                },
            ],
            [
                "play('switchOn')",
                {
                    es: ['Interruptor ON', 'Activar una opción'],
                    en: ['Switch ON', 'Turning an option on'],
                },
            ],
            [
                "play('switchOff')",
                {
                    es: ['Interruptor OFF', 'Desactivar una opción'],
                    en: ['Switch OFF', 'Turning an option off'],
                },
            ],
            [
                "play('arrow')",
                {
                    es: ['Flechas', 'Planeta, avatar, especie, dificultad, idioma...'],
                    en: ['Arrows', 'Planet, avatar, species, difficulty, language...'],
                },
            ],
            [
                "play('error')",
                {
                    es: ['Error', 'Servidor online caído, comentario vacío'],
                    en: ['Error', 'Online server down, empty feedback'],
                },
            ],
            [
                'typingDemo()',
                {
                    es: ['Escribir', 'Cada letra del nombre y cada número del código de sala'],
                    en: ['Typing', 'Each letter of the name and each digit of the room code'],
                },
            ],
            [
                "play('panelOpen')",
                {
                    es: ['Abrir panel', 'Comentarios, novedades, aviso de versión nueva'],
                    en: ['Panel opens', "Feedback, what's new, new version notice"],
                },
            ],
        ],
    },
    {
        es: '4. El fondo (la nave)',
        en: '4. The background (the ship)',
        sounds: [
            [
                "play('shipTurn', { direction: 1 })",
                {
                    es: ['Giro a la derecha', 'Al entrar en perfil, opciones, logros, online...'],
                    en: ['Turn right', 'Opening profile, options, stats, online...'],
                },
            ],
            [
                "play('shipTurn', { direction: -1 })",
                {
                    es: ['Giro a la izquierda', 'Al volver al menú'],
                    en: ['Turn left', 'Going back to the menu'],
                },
            ],
            [
                "play('boost')",
                {
                    es: ['Acelerón', 'Ganas una ronda: la nave acelera'],
                    en: ['Boost', 'You win a round: the ship speeds up'],
                },
            ],
            [
                "play('pushBack')",
                {
                    es: ['Retroceso', 'Pierdes una ronda: el golpe empuja la nave'],
                    en: ['Push back', 'You lose a round: the hit pushes the ship back'],
                },
            ],
        ],
    },
];

const TEXT = {
    es: {
        title: 'RPS RETRO · SONIDOS',
        lead: 'Efectos de sonido generados en código (estilo chiptune, sin archivos). Pulsa cada uno para escucharlo. Con auriculares se oye cómo el giro de la nave cruza de un lado a otro.',
        volume: 'Volumen',
        lang: 'English',
    },
    en: {
        title: 'RPS RETRO · SOUNDS',
        lead: 'Sound effects generated in code (chiptune style, no audio files). Press each one to listen. With headphones you can hear the ship turn cross from one side to the other.',
        volume: 'Volume',
        lang: 'Español',
    },
};

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const sections = GROUPS.map(
    (group) => `
    <section>
      <h2 data-es="${escapeAttr(group.es)}" data-en="${escapeAttr(group.en)}">${group.es}</h2>
      <div class="grid">
        ${group.sounds
            .map(
                ([call, t]) =>
                    `<button onclick="${escapeAttr(call)}"><span data-es="▶ ${escapeAttr(t.es[0])}" data-en="▶ ${escapeAttr(t.en[0])}">▶ ${t.es[0]}</span><small data-es="${escapeAttr(t.es[1])}" data-en="${escapeAttr(t.en[1])}">${t.es[1]}</small></button>`
            )
            .join('\n        ')}
      </div>
    </section>`
).join('\n');

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RPS Retro · Sonidos / Sounds</title>
<style>
  body { background: #0b0718; color: #f2e9ff; font-family: system-ui, sans-serif; margin: 0; padding: 24px; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  h1 { color: #ff4fd8; font-size: 22px; margin: 0 0 4px; letter-spacing: 1px; }
  p.lead { color: #b9a8d6; margin: 0 0 18px; max-width: 760px; }
  .vol { display: flex; gap: 10px; align-items: center; margin-bottom: 20px; color: #b9a8d6; }
  #lang { background: #1d1238; color: #8ff0ff; border: 2px solid #5a3a9a; border-radius: 8px; padding: 8px 14px; cursor: pointer; }
  h2 { font-size: 16px; color: #8ff0ff; border-bottom: 1px solid #33285a; padding-bottom: 6px; margin-top: 26px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; }
  .grid button { background: #1d1238; color: inherit; border: 2px solid #5a3a9a; border-radius: 8px; padding: 12px; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 4px; }
  .grid button:hover { border-color: #ff4fd8; background: #2a1950; }
  .grid button:active { transform: translateY(1px); }
  .grid button span { font-weight: 700; font-size: 15px; }
  .grid button small { color: #b9a8d6; font-size: 12px; min-height: 14px; }
</style>
</head>
<body>
  <header>
    <div>
      <h1 data-es="${TEXT.es.title}" data-en="${TEXT.en.title}">${TEXT.es.title}</h1>
      <p class="lead" data-es="${escapeAttr(TEXT.es.lead)}" data-en="${escapeAttr(TEXT.en.lead)}">${TEXT.es.lead}</p>
    </div>
    <button id="lang" onclick="toggleLanguage()">${TEXT.es.lang}</button>
  </header>
  <label class="vol"><span data-es="${TEXT.es.volume}" data-en="${TEXT.en.volume}">${TEXT.es.volume}</span> <input id="vol" type="range" min="0" max="1" step="0.05" value="0.8"></label>
${sections}
<script>
${synthSource}

let ctx = null;
let master = null;
function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.connect(ctx.destination);
  }
  master.gain.value = Number(document.getElementById('vol').value);
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function play(name, options) { audio(); SYNTH_SFX[name](ctx, master, options); }
function countdown() {
  play('tick');
  setTimeout(() => play('tick'), 1000);
  setTimeout(() => play('tick', { final: true }), 2000);
}
function typingDemo() {
  for (let i = 0; i < 5; i++) setTimeout(() => play('typing'), i * 140);
}
let language = 'es';
const LANG_BUTTON = { es: '${TEXT.es.lang}', en: '${TEXT.en.lang}' };
function toggleLanguage() {
  language = language === 'es' ? 'en' : 'es';
  document.documentElement.lang = language;
  document.querySelectorAll('[data-es]').forEach((el) => { el.textContent = el.dataset[language]; });
  document.getElementById('lang').textContent = LANG_BUTTON[language];
}
</script>
</body>
</html>
`;

const out = join(root, 'docs/sound-test.html');
writeFileSync(out, html);
console.log(`Written ${out}`);
