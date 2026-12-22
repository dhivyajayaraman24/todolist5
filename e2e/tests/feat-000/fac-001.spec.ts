import { expect, test } from '@playwright/test';
import { foundationScenarioSeed } from '../../support/seed';

type HealthSeed = {
  healthPath: string;
  expectedStatus: number;
  expectedJson: {
    status: string;
  };
};

test('Preview health responds with the expected status document', { tag: ['@FEAT-000', '@FAC-001'] }, async ({ request }) => {
  const seed = foundationScenarioSeed<HealthSeed>('FAC-001');
  let response: Awaited<ReturnType<typeof request.get>>;
  let body: unknown;

  await test.step('Given the FastAPI preview service is running', async () => {
    response = await request.get(seed.healthPath);
    expect(response.status()).toBe(seed.expectedStatus);
  });

  await test.step('When the health endpoint is requested', async () => {
    response = await request.get(seed.healthPath);
    body = await response.json();
  });

  await test.step('Then the response status is HTTP 200', async () => {
    expect(response.status()).toBe(seed.expectedStatus);
  });

  await test.step('And the response body is the health status document', async () => {
    expect(body).toEqual(seed.expectedJson);
  });
});
