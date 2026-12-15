module.exports = {
  testMatch: ['<rootDir>/tests/react/**/*.test.jsx'],
  testEnvironment: '<rootDir>/tests/react/environment.cjs',
  setupFilesAfterEnv: ['<rootDir>/tests/react/setup.js'],
  transform: {
    '^.+\\.jsx?$': ['babel-jest', {
      plugins: [
        ['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }],
        '@babel/plugin-transform-dynamic-import',
        '@babel/plugin-transform-modules-commonjs',
      ],
    }],
  },
  moduleNameMapper: {
    '\\.(css|scss|sass|less|svg|png|jpe?g|gif|webp|avif|woff2?|ttf|ico)$': '<rootDir>/tests/react/asset.cjs',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@(components|pages|layouts|hooks|utils|context|data|services|assets)/(.*)$': '<rootDir>/src/$1/$2',
  },
  collectCoverageFrom: ['src/**/*.{js,jsx}', '!src/**/*.test.{js,jsx}'],
  coverageReporters: ['text-summary', 'html', 'json-summary'],
};
