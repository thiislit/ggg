/**
 * Globals the game receives through <script> in www/index.html (not through import).
 * They are only used for the editor's type checking / `npm run typecheck`.
 */

/// <reference types="phaser" />

interface CapacitorPlugins {
    [name: string]: any;
}

interface Window {
    /** Capacitor (only in the native Android/iOS app). */
    Capacitor?: { Plugins: CapacitorPlugins; isNativePlatform?: () => boolean; [key: string]: any };
    /** Supabase UMD: www/assets/js/supabase.min.js */
    supabase?: { createClient: (url: string, key: string, options?: any) => any };
    Sentry?: any;
    /** Game instance exposed for e2e tests and debugging (www/src/main.js). */
    __RPS_GAME__?: Phaser.Game;
}

declare var Capacitor: Window['Capacitor'];
declare var supabase: Window['supabase'];
declare var Sentry: any;
declare var WebFont: { load: (config: any) => void };
