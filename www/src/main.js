import { SplashScene } from './scenes/SplashScene.js';
import { MainMenuScene } from './scenes/MainMenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { BackgroundScene } from './scenes/BackgroundScene.js';
import { ProfileScene } from './scenes/ProfileScene.js';
import { StoryScene } from './scenes/StoryScene.js';
import { EpilogueScene } from './scenes/EpilogueScene.js'; // Importar la nueva escena
import { OnlineLobbyScene } from './scenes/OnlineLobbyScene.js';
import { VoiceSettingsScene } from './scenes/VoiceSettingsScene.js';
import { PhotoScene } from './scenes/PhotoScene.js';
import { WhatsNewScene } from './scenes/WhatsNewScene.js';
import { StatsScene } from './scenes/StatsScene.js';
import { LanguageScene } from './scenes/LanguageScene.js';
import { MobileManager } from './managers/MobileManager.js'; // Import MobileManager
import { GAME_WIDTH } from './constants/game.js';
import { computeGameHeight } from './managers/ScreenFit.js';
import { installPixelTransitions } from './ui/PixelTransition.js';

const config = {
    type: Phaser.AUTO,
    width: GAME_WIDTH,
    // Alto según la proporción real de la pantalla: sin franjas negras en teléfonos alargados
    height: computeGameHeight(window.innerWidth, window.innerHeight),
    backgroundColor: '#000000', // Color base negro (se verá mientras carga el fondo)
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // El orden importa: SplashScene arranca primero y ella lanza el background
    scene: [
        SplashScene,
        StoryScene,
        BackgroundScene,
        ProfileScene,
        MainMenuScene,
        OnlineLobbyScene,
        GameScene,
        GameOverScene,
        SettingsScene,
        VoiceSettingsScene,
        PhotoScene,
        WhatsNewScene,
        StatsScene,
        LanguageScene,
        EpilogueScene,
    ],
};

// Transiciones 16 bits: los fundidos de pantalla también se pixelan
installPixelTransitions(Phaser.Cameras.Scene2D.Camera);

const game = new Phaser.Game(config);

// Acceso de solo lectura para las pruebas en navegador (e2e/) y depuración desde la consola
window.__RPS_GAME__ = game;

// Initialize MobileManager
MobileManager.init(game);
