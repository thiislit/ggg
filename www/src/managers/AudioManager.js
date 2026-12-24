import { Storage } from './Storage.js';

export const AudioManager = {
    volumes: {
        music: 0.5,
        sfx: 0.5,
    },
    bgm: null,

    async init(_scene) {
        const savedMusic = await Storage.get('vol_music', '0.5');
        const savedSfx = await Storage.get('vol_sfx', '0.5');
        this.volumes.music = parseFloat(savedMusic);
        this.volumes.sfx = parseFloat(savedSfx);
    },

    setMusicVolume(value) {
        this.volumes.music = value;
        Storage.set('vol_music', value);
        if (this.bgm) {
            this.bgm.setVolume(value);
        }
    },

    setSfxVolume(value) {
        this.volumes.sfx = value;
        Storage.set('vol_sfx', value);
    },

    playMusic(scene, key, options = {}) {
        if (this.bgm && this.bgm.key === key && this.bgm.isPlaying) return;

        if (this.bgm) this.bgm.stop();

        this.bgm = scene.sound.add(key, {
            loop: true,
            volume: this.volumes.music,
            ...options,
        });
        this.bgm.play();
        return this.bgm;
    },

    playSFX(scene, key, options = {}) {
        return scene.sound.play(key, {
            volume: this.volumes.sfx,
            ...options,
        });
    },

    /**
     * Lowers the music while there is voice (when recording, so the microphone doesn't pick it up,
     * and when hearing the rival). Each `duckMusic(true)` needs its `duckMusic(false)`.
     */
    duckMusic(isDucking) {
        this.duckCount = Math.max(0, this.duckCount + (isDucking ? 1 : -1));
        const volume = this.duckCount > 0 ? this.volumes.music * 0.15 : this.volumes.music;
        if (this.bgm?.setVolume) this.bgm.setVolume(volume);
    },

    stopMusic() {
        if (this.bgm) this.bgm.stop();
    },
};
