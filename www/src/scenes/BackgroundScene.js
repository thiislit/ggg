import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { scheduleShootingStars } from '../ui/components/StarField.js';
import { createSpaceParallax, turnShip } from '../ui/components/SpaceParallax.js';
import { startWindowLook, screenTurnDirection } from '../managers/WindowLook.js';
import { scheduleRockets, launchTakeoff, launchVoyage } from '../ui/components/Rocket.js';
import { scheduleUfos, launchUfoCruise, launchUfoAbduction } from '../ui/components/Ufo.js';
import { playSynth } from '../managers/SynthSound.js';

/** Color themes chosen in options (they tint the background nebula). */
const THEMES = [ASSET_KEYS.IMAGES.BG_GREEN, ASSET_KEYS.IMAGES.BG_PURPLE, ASSET_KEYS.IMAGES.BG_BLUE];

export class BackgroundScene extends Phaser.Scene {
    constructor() {
        super('BackgroundScene');
    }

    /** Turns the ship a little every time a menu screen opens (once per game). */
    watchScreenChanges() {
        if (this.watchingScreens) return;
        this.watchingScreens = true;
        let current = null;
        this.game.scene.scenes.forEach((scene) => {
            const key = scene.sys.settings.key;
            scene.events.on(Phaser.Scenes.Events.CREATE, () => {
                const direction = screenTurnDirection(current, key);
                if (direction && turnShip(direction)) playSynth(this, 'shipTurn', { direction });
                if (key !== 'BackgroundScene') current = key;
            });
        });
    }

    async create() {
        const width = this.scale.width;
        const height = this.scale.height;

        this.cameras.main.setScroll(0, 0);
        this.cameras.main.setBackgroundColor(CONFIG.COLORS.BG_DARK);

        // Background of the whole game: space seen from a spaceship window,
        // sliding backward in layers (nebulas, stars, planets, asteroids)
        this.parallax = createSpaceParallax(this, DataManager.getBgTheme());
        scheduleShootingStars(this);

        // The phone is a window: tilting it (or moving the pointer) looks around space
        startWindowLook();
        this.watchScreenChanges();

        // Rocket that takes off or travels to a planet, every now and then
        scheduleRockets(this);
        this.launchTakeoff = () => launchTakeoff(this); // for tests
        this.launchVoyage = () => launchVoyage(this);

        // Alien ship: cruises or abducts stars with its beam, every now and then
        scheduleUfos(this);
        this.launchUfoCruise = () => launchUfoCruise(this); // for tests
        this.launchUfoAbduction = () => launchUfoAbduction(this);

        // Animations are created globally in SplashScene

        // Sprite holder for the star (hidden by default)
        this.campaignStar = this.add
            .sprite(width / 2, height / 2, ASSET_KEYS.SPRITESHEETS.CAMPAIGN_STAR)
            .setAlpha(0)
            .setDepth(-96) // between the planets and the asteroids
            .setScale(4)
            .play(ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_STAR);

        // Sprite holder for the purple galaxy
        this.campaignGalaxy = this.add
            .sprite(width / 2, height / 2, ASSET_KEYS.SPRITESHEETS.CAMPAIGN_GALAXY_PURPLE)
            .setAlpha(0)
            .setDepth(-96) // between the planets and the asteroids
            .setScale(8)
            .play(ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_GALAXY_PURPLE);

        // Sprite holder for the black hole
        this.campaignBlackhole = this.add
            .sprite(width / 2, height / 2, ASSET_KEYS.SPRITESHEETS.CAMPAIGN_BLACKHOLE)
            .setAlpha(0)
            .setDepth(-96) // between the planets and the asteroids
            .setScale(4) // Ajustado a 4
            .play(ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_BLACKHOLE);
    }

    /**
     * Background mood for a screen or level. Color themes tint the nebula;
     * campaign levels show their galaxy, star or black hole in space.
     * @param {string | null} textureKey null = space only (removes the campaign scenery)
     */
    changeBackground(textureKey) {
        if (THEMES.includes(textureKey)) this.parallax?.setTheme(textureKey);

        // --- CAMPAIGN ELEMENTS ---
        this.campaignGalaxy?.setAlpha(textureKey === ASSET_KEYS.IMAGES.BG_CAMPAIGN_EASY ? 1 : 0);
        this.campaignStar?.setAlpha(textureKey === ASSET_KEYS.IMAGES.BG_CAMPAIGN_MEDIUM ? 1 : 0);
        this.campaignBlackhole?.setAlpha(textureKey === ASSET_KEYS.IMAGES.BG_CAMPAIGN_HARD ? 1 : 0);
    }

    /**
     * Applies a dimming effect to the background.
     * @param {boolean} enabled Whether dimming should be on.
     */
    applyDim(enabled) {
        // We could use a graphics overlay, or simply an alpha on the main camera.
        // To keep it simple, we adjust the alpha of the whole background.
        // Optional: we could have a Graphics overlay that turns on/off.
        // For now, we adjust the main camera's overall alpha
        const alphaTarget = enabled ? 0.4 : 1; // 0.4 to dim, 1 for normal
        this.tweens.add({
            targets: this.cameras.main,
            alpha: alphaTarget,
            duration: 300,
        });
    }
}
