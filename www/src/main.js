import { SplashScene } from './scenes/SplashScene.js';
import { MainMenuScene } from './scenes/MainMenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { BackgroundScene } from './scenes/BackgroundScene.js';
import { ProfileScene } from './scenes/ProfileScene.js';
import { StoryScene } from './scenes/StoryScene.js';
import { EpilogueScene } from './scenes/EpilogueScene.js'; // Import the new scene
import { OnlineLobbyScene } from './scenes/OnlineLobbyScene.js';
import { VoiceSettingsScene } from './scenes/VoiceSettingsScene.js';
import { PhotoScene } from './scenes/PhotoScene.js';
import { WhatsNewScene } from './scenes/WhatsNewScene.js';
import { UpdateScene } from './scenes/UpdateScene.js';
import { FeedbackScene } from './scenes/FeedbackScene.js';
import { StatsScene } from './scenes/StatsScene.js';
import { RivalsScene } from './scenes/RivalsScene.js';
import { LanguageScene } from './scenes/LanguageScene.js';
import { MobileManager } from './managers/MobileManager.js'; // Import MobileManager
import { GAME_WIDTH } from './constants/game.js';
import { computeGameHeight } from './managers/ScreenFit.js';
import { installPixelTransitions } from './ui/PixelTransition.js';
import { startFpsMeter } from './managers/DevFps.js';

const config = {
    type: Phaser.AUTO,
    width: GAME_WIDTH,
    // Height from the screen's real aspect ratio: no black bars on tall phones
    height: computeGameHeight(window.innerWidth, window.innerHeight),
    backgroundColor: '#000000', // Black base color (seen while the background loads)
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // Order matters: SplashScene starts first and it launches the background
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
        UpdateScene,
        FeedbackScene,
        StatsScene,
        RivalsScene,
        LanguageScene,
        EpilogueScene,
    ],
};

// 16-bit transitions: screen fades also pixelate
installPixelTransitions(Phaser.Cameras.Scene2D.Camera);

const game = new Phaser.Game(config);

// Read-only access for the browser tests (e2e/) and debugging from the console
window.__RPS_GAME__ = game;

// Initialize MobileManager
MobileManager.init(game);

// Developers only (?dev): frame rate and drawn scenes in the bottom-left corner
startFpsMeter(game);
