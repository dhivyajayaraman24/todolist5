import fs from 'fs';
import path from 'path';

type FoundationSeed = {
  scenarios: Record<string, unknown>;
};

const seedPath = path.resolve(__dirname, '..', 'fixtures', 'feat-000-foundation.seed.json');

export function foundationScenarioSeed<T>(facId: string): T {
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf-8')) as FoundationSeed;
  const scenarioSeed = seed.scenarios[facId];

  if (!scenarioSeed) {
    throw new Error(`No seed data found for ${facId}`);
  }

  return scenarioSeed as T;
}
