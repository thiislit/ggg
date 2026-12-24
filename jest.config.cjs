// jest.config.js
module.exports = {
  testEnvironment: 'jsdom', // for DOM compatibility
  setupFilesAfterEnv: ['./jest.setup.cjs'], // our global setup
  transform: {
    '^.+\.[tj]sx?$': 'babel-jest', // every JS/TS file goes through Babel
  },
  extensionsToTreatAsEsm: [".ts", ".tsx", ".jsx"],
  moduleFileExtensions: ['js', 'jsx', 'ts', 'tsx', 'json', 'node'],
  transformIgnorePatterns: ['/node_modules/'], // ignore node_modules
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/e2e/'], // e2e/ = Playwright
  modulePathIgnorePatterns: ['<rootDir>/android/', '<rootDir>/ios/'],
  moduleNameMapper: {
    '\.(css|scss)$': 'identity-obj-proxy', // mocks for styles
    '^phaser$': '<rootDir>/__mocks__/phaser.cjs', // Mock Phaser
  },
};
