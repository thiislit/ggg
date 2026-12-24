jest.mock('./Storage.js', () => {
    const data = {};
    return {
        Storage: {
            data,
            get: jest.fn(async (key, fallback) => (key in data ? data[key] : fallback)),
            set: jest.fn(async (key, value) => {
                data[key] = value;
            }),
        },
    };
});

const { Storage } = require('./Storage.js');
const {
    UpdateCheck,
    updateStatus,
    versionUrl,
    updateAction,
    fetchVersionInfo,
    runUpdateAction,
} = require('./UpdateCheck.js');

const native = (platform) => ({ isNativePlatform: () => true, getPlatform: () => platform });
const okJson = (body) => jest.fn(async () => ({ ok: true, json: async () => body }));

describe('updateStatus', () => {
    test('none when up to date, newer or without info', () => {
        expect(updateStatus('1.3.0', null)).toBe('none');
        expect(updateStatus('1.3.0', { latest: '1.3.0', minimum: '1.0.0' })).toBe('none');
        expect(updateStatus('1.4.0', { latest: '1.3.0' })).toBe('none');
    });

    test('optional when a newer version exists', () => {
        expect(updateStatus('1.3.0', { latest: '1.4.0', minimum: '1.0.0' })).toBe('optional');
        expect(updateStatus('1.3.0', { latest: '1.10.0' })).toBe('optional');
    });

    test('required when below the minimum', () => {
        expect(updateStatus('1.2.0', { latest: '1.4.0', minimum: '1.3.0' })).toBe('required');
    });

    test('ignores malformed versions', () => {
        expect(updateStatus('1.3.0', { latest: 'soon', minimum: 42 })).toBe('none');
    });
});

describe('versionUrl and updateAction', () => {
    test('web: same site and reload', () => {
        expect(versionUrl({ capacitor: undefined })).toBe('version.json');
        expect(updateAction({ capacitor: undefined })).toBe('reload');
    });

    test('app: public site and the store', () => {
        expect(versionUrl({ capacitor: native('android'), publicUrl: 'https://x.app/' })).toBe(
            'https://x.app/version.json'
        );
        expect(updateAction({ capacitor: native('android') })).toBe(
            'https://play.google.com/store/apps/details?id=com.axel.rpsretro'
        );
    });

    test('iPhone: store link only once the App Store id exists', () => {
        const ids = { ANDROID_PACKAGE: 'a', IOS_APP_STORE_ID: '' };
        expect(updateAction({ capacitor: native('ios'), ids })).toBeNull();
        expect(
            updateAction({ capacitor: native('ios'), ids: { ...ids, IOS_APP_STORE_ID: '123' } })
        ).toBe('https://apps.apple.com/app/id123');
    });
});

describe('fetchVersionInfo', () => {
    test('reads the JSON without cache', async () => {
        const fetchFn = okJson({ latest: '1.4.0' });
        await expect(fetchVersionInfo({ url: 'version.json', fetchFn })).resolves.toEqual({
            latest: '1.4.0',
        });
        expect(fetchFn).toHaveBeenCalledWith(
            'version.json',
            expect.objectContaining({ cache: 'no-store' })
        );
    });

    test('never throws: offline, 404 or bad JSON give null', async () => {
        const offline = jest.fn(async () => {
            throw new Error('offline');
        });
        const missing = jest.fn(async () => ({ ok: false }));
        const broken = jest.fn(async () => ({ ok: true, json: async () => JSON.parse('<html>') }));
        for (const fetchFn of [offline, missing, broken]) {
            await expect(fetchVersionInfo({ url: 'v', fetchFn })).resolves.toBeNull();
        }
        await expect(fetchVersionInfo({ url: '', fetchFn: offline })).resolves.toBeNull();
    });
});

describe('runUpdateAction', () => {
    test('reloads on the web, opens the store in the app', () => {
        const location = { reload: jest.fn(), href: '' };
        runUpdateAction('reload', { location });
        expect(location.reload).toHaveBeenCalled();
        runUpdateAction('https://store/x', { location });
        expect(location.href).toBe('https://store/x');
    });
});

describe('UpdateCheck.pendingNotice', () => {
    beforeEach(() => {
        UpdateCheck.pending = null;
        UpdateCheck.shownThisSession = false;
        for (const key of Object.keys(Storage.data)) delete Storage.data[key];
    });

    test('optional notice once per session, and never again after LATER', async () => {
        UpdateCheck.check({ url: 'v', fetchFn: okJson({ latest: '1.4.0', minimum: '1.0.0' }) });
        const notice = await UpdateCheck.pendingNotice({ current: '1.3.0', action: 'reload' });
        expect(notice).toEqual({ latest: '1.4.0', required: false, action: 'reload' });
        await expect(
            UpdateCheck.pendingNotice({ current: '1.3.0', action: 'reload' })
        ).resolves.toBeNull();

        await UpdateCheck.dismiss('1.4.0');
        UpdateCheck.shownThisSession = false; // next launch
        await expect(
            UpdateCheck.pendingNotice({ current: '1.3.0', action: 'reload' })
        ).resolves.toBeNull();
    });

    test('no optional notice when there is nowhere to update', async () => {
        UpdateCheck.check({ url: 'v', fetchFn: okJson({ latest: '1.4.0' }) });
        await expect(
            UpdateCheck.pendingNotice({ current: '1.3.0', action: null })
        ).resolves.toBeNull();
    });

    test('required notice every time, even after LATER on that version', async () => {
        UpdateCheck.check({ url: 'v', fetchFn: okJson({ latest: '1.4.0', minimum: '1.4.0' }) });
        await UpdateCheck.dismiss('1.4.0');
        for (let i = 0; i < 2; i++) {
            await expect(
                UpdateCheck.pendingNotice({ current: '1.3.0', action: null })
            ).resolves.toEqual({ latest: '1.4.0', required: true, action: null });
        }
    });

    test('up to date: nothing', async () => {
        UpdateCheck.check({ url: 'v', fetchFn: okJson({ latest: '1.3.0' }) });
        await expect(
            UpdateCheck.pendingNotice({ current: '1.3.0', action: 'reload' })
        ).resolves.toBeNull();
    });
});
