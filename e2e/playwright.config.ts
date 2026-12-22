import { defineConfig, devices } from '@playwright/test';

const PORT = 8000;
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL,
    headless: true,
    trace: 'on',
    screenshot: 'on',
    video: 'on'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],
  webServer: [
    {
      command: `bash -lc '(${[
        'python -c "import fastapi, uvicorn"',
        'python -m pip install -r backend/requirements.txt'
      ].join(' || ')}) && if [ ! -d frontend/node_modules ]; then npm --prefix frontend ci; fi && npm --prefix frontend run build -- --config "$(pwd)/e2e/support/vite.e2e.config.mjs" && cd backend && python -m uvicorn api.main:app --host 127.0.0.1 --port ${PORT}'`,
      cwd: '..',
      url: `${baseURL}/api/health`,
      reuseExistingServer: false,
      timeout: 180000
    }
  ]
});
