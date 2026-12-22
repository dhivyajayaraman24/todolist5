import { expect, test } from '@playwright/test';
import { foundationScenarioSeed } from '../../support/seed';

type PackagedAppSeed = {
  entryPath: string;
  expectedHeading: string;
  expectedAssetResponses: {
    status: number;
    contentTypes: {
      scripts: string;
      stylesheets: string;
    };
  };
  missingAssetUrl: string;
  missingAssetStatus: number;
};

function referencedAssets(entryHtml: string, baseURL: string): { scripts: string[]; stylesheets: string[] } {
  const scripts = [...entryHtml.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map((match) =>
    new URL(match[1], baseURL).pathname
  );
  const stylesheets = [...entryHtml.matchAll(/<link\b(?=[^>]*\brel=["']stylesheet["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/gi)].map(
    (match) => new URL(match[1], baseURL).pathname
  );

  return { scripts, stylesheets };
}

test('Packaged entry renders and serves its referenced assets', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page, request, baseURL }) => {
  const seed = foundationScenarioSeed<PackagedAppSeed>('FAC-002');
  const resolvedBaseURL = baseURL ?? 'http://127.0.0.1:8000';
  const pageErrors: string[] = [];
  let entryResponseStatus: number;
  let entryHtml: string;
  let assets: { scripts: string[]; stylesheets: string[] };
  const assetResponses: { url: string; kind: 'script' | 'stylesheet'; status: number; contentType: string }[] = [];
  let missingAssetStatus: number;

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  await test.step('Given the packaged application build is available', async () => {
    const response = await request.get(seed.entryPath);
    entryResponseStatus = response.status();
    entryHtml = await response.text();
    assets = referencedAssets(entryHtml, resolvedBaseURL);

    expect(entryResponseStatus).toBe(200);
    expect([...assets.scripts, ...assets.stylesheets].length).toBeGreaterThan(0);
  });

  await test.step('When the application entry page is opened directly', async () => {
    const response = await page.goto(seed.entryPath);
    expect(response?.status()).toBe(200);
  });

  await test.step('Then the page renders the task list heading', async () => {
    const pageErrorMessage = pageErrors.length > 0 ? ` Page errors: ${pageErrors.join(' | ')}` : '';
    await expect(page.getByRole('heading', { name: seed.expectedHeading }), `Expected packaged app heading.${pageErrorMessage}`).toBeVisible();
  });

  await test.step('And every script and stylesheet referenced by the entry page loads successfully', async () => {
    for (const url of assets.scripts) {
      const response = await request.get(url);
      assetResponses.push({
        url,
        kind: 'script',
        status: response.status(),
        contentType: response.headers()['content-type'] ?? ''
      });
    }

    for (const url of assets.stylesheets) {
      const response = await request.get(url);
      assetResponses.push({
        url,
        kind: 'stylesheet',
        status: response.status(),
        contentType: response.headers()['content-type'] ?? ''
      });
    }

    for (const assetResponse of assetResponses) {
      expect(assetResponse.status, `${assetResponse.url} should load`).toBe(seed.expectedAssetResponses.status);
    }
  });

  await test.step('And each referenced asset response has an appropriate content type', async () => {
    for (const assetResponse of assetResponses) {
      const expectedContentType =
        assetResponse.kind === 'script'
          ? seed.expectedAssetResponses.contentTypes.scripts
          : seed.expectedAssetResponses.contentTypes.stylesheets;

      expect(assetResponse.contentType, `${assetResponse.url} content type`).toContain(expectedContentType);
    }
  });

  await test.step('And a missing packaged asset responds with HTTP 404', async () => {
    const response = await request.get(seed.missingAssetUrl);
    missingAssetStatus = response.status();

    expect(missingAssetStatus).toBe(seed.missingAssetStatus);
  });
});
