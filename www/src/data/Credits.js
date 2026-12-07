import { APP_VERSION } from '../constants/version.js';

/**
 * Contenido de los créditos (final del juego y Opciones → CREDITS).
 * Para añadir o cambiar algo basta con editar este archivo.
 */
export const CREDITS = {
    TITLE: 'RPS RETRO',
    VERSION: `v${APP_VERSION}`,
    AUTHOR: 'AXEL',
    /** Formas de contacto que se muestran (etiqueta + valor). */
    CONTACT: [{ label: 'TIKTOK', value: '@thiislit_' }],
    /** Mensaje del creador sobre el proyecto (aparece casi al final). */
    MESSAGE: 'CREDITS_MESSAGE', // clave de traducción (data/i18n)
    YEAR: 2026,

    /**
     * Secciones en orden. `names` son las líneas bajo cada encabezado.
     * Recursos de terceros: añade aquí autor y licencia si la licencia lo pide,
     * p. ej. { heading: 'ADDITIONAL ART', names: ['NOMBRE DEL PACK', 'BY AUTOR'] }.
     */
    SECTIONS: [
        { heading: 'CR_A_GAME_BY', names: ['AXEL'] },
        { heading: 'CR_DESIGN', names: ['AXEL'] },
        { heading: 'CR_BUILT_WITH', names: ['PHASER 3', 'CAPACITOR', 'SUPABASE'] },
        { heading: 'CR_BACKGROUNDS', names: ['CR_BACKGROUNDS_BY', 'BY DEEP-FOLD'] },
        { heading: 'CR_FONT', names: ['PRESS START 2P', 'BY CODEMAN38'] },
        { heading: 'CR_THANKS', names: ['CR_THANKS_1', 'CR_THANKS_2'] },
    ],
};
