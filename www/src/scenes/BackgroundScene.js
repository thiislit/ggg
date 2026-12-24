import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { scheduleShootingStars } from '../ui/components/StarField.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';
import { scheduleRockets, launchTakeoff, launchVoyage } from '../ui/components/Rocket.js';
import { scheduleUfos, launchUfoCruise, launchUfoAbduction } from '../ui/components/Ufo.js';

/** Temas de color que se eligen en opciones (tiñen la nebulosa del fondo). */
const THEMES = [ASSET_KEYS.IMAGES.BG_GREEN, ASSET_KEYS.IMAGES.BG_PURPLE, ASSET_KEYS.IMAGES.BG_BLUE];

export class BackgroundScene extends Phaser.Scene {
    constructor() {
        super('BackgroundScene');
    }

    async create() {
        const width = this.scale.width;
        const height = this.scale.height;

        this.cameras.main.setScroll(0, 0);
        this.cameras.main.setBackgroundColor(CONFIG.COLORS.BG_DARK);

        // Fondo de todo el juego: el espacio visto desde la ventana de una nave,
        // deslizándose hacia atrás en capas (nebulosas, estrellas, planetas, asteroides)
        this.parallax = createSpaceParallax(this, DataManager.getBgTheme());
        scheduleShootingStars(this);

        // Cohete que despega o viaja a un planeta, de vez en cuando
        scheduleRockets(this);
        this.launchTakeoff = () => launchTakeoff(this); // para pruebas
        this.launchVoyage = () => launchVoyage(this);

        // Nave alienígena: pasea o abduce estrellas con su rayo, de vez en cuando
        scheduleUfos(this);
        this.launchUfoCruise = () => launchUfoCruise(this); // para pruebas
        this.launchUfoAbduction = () => launchUfoAbduction(this);

        // Animaciones creadas globalmente en SplashScene

        // Sprite contenedor para la estrella (oculto por defecto)
        this.campaignStar = this.add
            .sprite(width / 2, height / 2, ASSET_KEYS.SPRITESHEETS.CAMPAIGN_STAR)
            .setAlpha(0)
            .setDepth(-96) // entre los planetas y los asteroides
            .setScale(4)
            .play(ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_STAR);

        // Sprite contenedor para la galaxia púrpura
        this.campaignGalaxy = this.add
            .sprite(width / 2, height / 2, ASSET_KEYS.SPRITESHEETS.CAMPAIGN_GALAXY_PURPLE)
            .setAlpha(0)
            .setDepth(-96) // entre los planetas y los asteroides
            .setScale(8)
            .play(ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_GALAXY_PURPLE);

        // Sprite contenedor para el agujero negro
        this.campaignBlackhole = this.add
            .sprite(width / 2, height / 2, ASSET_KEYS.SPRITESHEETS.CAMPAIGN_BLACKHOLE)
            .setAlpha(0)
            .setDepth(-96) // entre los planetas y los asteroides
            .setScale(4) // Ajustado a 4
            .play(ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_BLACKHOLE);
    }

    /**
     * Ambiente del fondo para una pantalla o nivel. Los temas de color tiñen la nebulosa;
     * los niveles de campaña muestran su galaxia, estrella o agujero negro en el espacio.
     * @param {string | null} textureKey null = solo el espacio (quita el escenario de campaña)
     */
    changeBackground(textureKey) {
        if (THEMES.includes(textureKey)) this.parallax?.setTheme(textureKey);

        // --- GESTIÓN DE ELEMENTOS DE CAMPAÑA ---
        this.campaignGalaxy?.setAlpha(textureKey === ASSET_KEYS.IMAGES.BG_CAMPAIGN_EASY ? 1 : 0);
        this.campaignStar?.setAlpha(textureKey === ASSET_KEYS.IMAGES.BG_CAMPAIGN_MEDIUM ? 1 : 0);
        this.campaignBlackhole?.setAlpha(textureKey === ASSET_KEYS.IMAGES.BG_CAMPAIGN_HARD ? 1 : 0);
    }

    /**
     * Aplica un efecto de oscurecimiento al fondo.
     * @param {boolean} enabled Si el oscurecimiento debe estar activado.
     */
    applyDim(enabled) {
        // Podríamos usar un graphics overlay, o simplemente un alpha en la cámara principal.
        // Para simplificar, ajustaremos el alpha del bgStatic y otros elementos.
        // Opcional: Podríamos tener un Graphics overlay que se activa/desactiva.
        // Por ahora, ajustaremos el alpha general de la cámara
        const alphaTarget = enabled ? 0.4 : 1; // 0.4 para oscurecer, 1 para normal
        this.tweens.add({
            targets: this.cameras.main,
            alpha: alphaTarget,
            duration: 300,
        });
    }
}
