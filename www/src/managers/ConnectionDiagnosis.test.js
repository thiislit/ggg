import { diagnoseConnection, isReachable, DIAGNOSIS_MESSAGE } from './ConnectionDiagnosis.js';

/** fetch that answers only for the listed hosts (any status counts as "up"). */
const fetchFor = (...up) =>
    jest.fn(async (url) => {
        if (up.some((host) => url.includes(host))) return { ok: false, status: 401 };
        throw new TypeError('Failed to fetch');
    });
const urls = {
    serverUrl: 'https://server.example/rest/v1/',
    siteUrl: 'https://site.example/version.json',
};

describe('isReachable', () => {
    test('any HTTP answer means up; a network error means down', async () => {
        await expect(isReachable('https://a', { fetchFn: fetchFor('a') })).resolves.toBe(true);
        await expect(isReachable('https://b', { fetchFn: fetchFor('a') })).resolves.toBe(false);
        await expect(isReachable('', { fetchFn: fetchFor('a') })).resolves.toBe(false);
    });
});

describe('diagnoseConnection', () => {
    test('offline when the phone says so', async () => {
        await expect(
            diagnoseConnection({ onLine: false, ...urls, fetchFn: fetchFor() })
        ).resolves.toBe('offline');
    });

    test('server down when only our site answers', async () => {
        await expect(
            diagnoseConnection({ onLine: true, ...urls, fetchFn: fetchFor('site.example') })
        ).resolves.toBe('server');
    });

    test('offline when nothing answers', async () => {
        await expect(
            diagnoseConnection({ onLine: true, ...urls, fetchFn: fetchFor() })
        ).resolves.toBe('offline');
    });

    test('unknown (try again) when the server answers', async () => {
        await expect(
            diagnoseConnection({
                onLine: true,
                ...urls,
                fetchFn: fetchFor('server.example', 'site.example'),
            })
        ).resolves.toBe('unknown');
    });

    test('every diagnosis has a message', () => {
        expect(Object.keys(DIAGNOSIS_MESSAGE).sort()).toEqual(['offline', 'server', 'unknown']);
    });
});
