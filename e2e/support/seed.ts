import fs from 'fs';
import path from 'path';

type FoundationSeed = {
  scenarios: Record<string, unknown>;
};

type PersonalTodoRecord = {
  id: string;
  text: string;
  complete: boolean;
};

type PersonalTodoSeed = {
  storage: {
    key: string;
    lock: string;
    schemaVersion: number;
  };
  records: PersonalTodoRecord[];
  scenarios: Record<string, unknown>;
};

const foundationSeedPath = path.resolve(__dirname, '..', 'fixtures', 'feat-000-foundation.seed.json');
const personalTodoSeedPath = path.resolve(__dirname, '..', 'fixtures', 'feat-001-personal-to-do-list.seed.json');

export function foundationScenarioSeed<T>(facId: string): T {
  const seed = JSON.parse(fs.readFileSync(foundationSeedPath, 'utf-8')) as FoundationSeed;
  const scenarioSeed = seed.scenarios[facId];

  if (!scenarioSeed) {
    throw new Error(`No seed data found for ${facId}`);
  }

  return scenarioSeed as T;
}

export function personalTodoSeed(): PersonalTodoSeed {
  return JSON.parse(fs.readFileSync(personalTodoSeedPath, 'utf-8')) as PersonalTodoSeed;
}

export function personalTodoScenarioSeed<T>(facId: string): T {
  const seed = personalTodoSeed();
  const scenarioSeed = seed.scenarios[facId];

  if (!scenarioSeed) {
    throw new Error(`No seed data found for ${facId}`);
  }

  return scenarioSeed as T;
}
