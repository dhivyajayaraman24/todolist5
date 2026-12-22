module.exports = {
  collectCoverageFrom: [
    'package-contract.cjs',
    'src/tasks/browserTaskStore.js',
    'src/tasks/taskModel.js',
  ],
  transform: {
    '^.+\\.[jt]sx?$': '<rootDir>/jest-esm-transformer.cjs',
  },
};
