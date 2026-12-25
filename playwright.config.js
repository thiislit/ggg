// Real browser (Chromium) tests of the game served from www/.
// Run: npm run test:e2e
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
    testDir: './e2e',
    timeout: 60_000,
    expect: { timeout: 15_000 },
    fullyParallel: false,
    // One file at a time: the rounds last 5 s and the online test runs two tabs, so files
    // running side by side starved each other and failed at random
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: `http://localhost:${PORT}`,
        // Same vertical format as a phone
        ...devices['Pixel 7'],
        trace: 'on-first-retry', // recording every run made the long story test ~1.5 min slower
        screenshot: 'only-on-failure',
    },
    projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
    webServer: {
        command: `npx http-server www -p ${PORT} -c-1 -s`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
    },
});
