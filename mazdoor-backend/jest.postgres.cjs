module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/src/postgresEnvironment.ts'],
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.postgres.test.ts'],
  testTimeout: 20000,
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
}
