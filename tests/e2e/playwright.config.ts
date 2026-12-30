// Runs against the production build served by the real API with an in-memory storage emulator.
// Build the site first: npm run build -w src/frontend
import { defineConfig, devices } from '@playwright/test';

const root = '../..';
const url = 'http://127.0.0.1:5297';
const table = 10112;
// The published key of the Azurite emulator, not a secret.
const key = 'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==';
const host = (port: number) => `http://127.0.0.1:${port}/devstoreaccount1`;

// Continuous integration installs Playwright's own Chromium. Elsewhere an installed Chrome is enough.
const channel = process.env.CI ? {} : { channel: process.env.CHROME_CHANNEL ?? 'chrome' };

export default defineConfig({
  testDir: 'specs',
  outputDir: 'test-results',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: url, trace: 'retain-on-failure', ...channel },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, ...channel } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...channel }, testMatch: /(pages|home|roadmap|language)\.spec/ },
  ],
  webServer: [
    {
      command: `npx --yes azurite@3.38.0 --silent --skipApiVersionCheck --inMemoryPersistence --blobPort 10110 --queuePort 10111 --tablePort ${table}`,
      port: table,
      timeout: 120_000,
    },
    {
      command: 'dotnet run --configuration Release --no-launch-profile --project src/backend/Portfolio.Api',
      cwd: root,
      url: `${url}/health/live`,
      timeout: 180_000,
      env: {
        ASPNETCORE_ENVIRONMENT: 'Development',
        ASPNETCORE_URLS: url,
        ASPNETCORE_WEBROOT: '../../frontend/dist',
        RateLimits__PerClientPerMinute: '100000',
        RateLimits__GlobalPerMinute: '100000',
        Storage__ConnectionString: `DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=${key};BlobEndpoint=${host(10110)};TableEndpoint=${host(table)};`,
      },
    },
  ],
});
