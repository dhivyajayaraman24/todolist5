const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('package exposes the React build command used for preview packaging', () => {
  const packageJson = JSON.parse(
    readFileSync(join(__dirname, 'package.json'), 'utf8'),
  );

  expect(packageJson.scripts.build).toBe('vite build');
});
