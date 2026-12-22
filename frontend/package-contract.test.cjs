const { readPackageJson } = require('./package-contract.cjs');

test('package exposes the React build command used for preview packaging', () => {
  const packageJson = readPackageJson();

  expect(packageJson.scripts.build).toBe('vite build');
});
