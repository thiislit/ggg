/**
 * Online Versus mode settings (Supabase Realtime).
 *
 * Copy these two values from your Supabase project:
 *   Project Settings → API → "Project URL" and the "anon public" key.
 *
 * The "anon" key is meant to ship inside web/mobile apps (it is public),
 * so it can live in the code. NEVER put the "service_role" key here.
 *
 * While they are empty, ONLINE VERSUS only offers practice against a simulated rival.
 */
export const ONLINE_CONFIG = {
    SUPABASE_URL: 'https://tqsbidpyjpwptyinywap.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_RjgoYecwk5upX8dTEfrriw_bU1PFv49',
    /**
     * Public address of the game (Netlify). The native app uses it for the invite
     * link (on the web the page itself is used). Empty = invite without a link.
     */
    PUBLIC_GAME_URL: 'https://flourishing-conkies-0716c6.netlify.app',
};

export function isOnlineConfigured() {
    return Boolean(ONLINE_CONFIG.SUPABASE_URL && ONLINE_CONFIG.SUPABASE_ANON_KEY);
}
