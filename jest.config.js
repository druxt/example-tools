module.exports = {
  collectCoverage: true,
  collectCoverageFrom: ['src/**/*.{js,mjs,vue}', 'loader.js'],
  coverageDirectory: './coverage/',
  // A floor, not a target: what the tests reach today, rounded down. Raise it
  // as coverage improves, and never lower it to make a change pass.
  //
  // Branches sits below 100 because esbuild's transform adds branches of its
  // own to the compiled output, which no test can reach. Run `npm test` and
  // read the table before changing these.
  coverageThreshold: {
    global: {
      statements: 100,
      branches: 87,
      functions: 100,
      lines: 100,
    },
  },
  coveragePathIgnorePatterns: ['/dist/', '/node_modules/'],
  moduleFileExtensions: ['js', 'mjs', 'json', 'vue'],
  modulePathIgnorePatterns: ['/example/'],
  testEnvironment: 'jsdom',
  testPathIgnorePatterns: ['/example/', '/test/e2e/'],
  transform: {
    '^.+\\.(js)$': 'esbuild-jest',
    // Named, or esbuild-jest reads the file as text.
    '^.+\\.(mjs)$': ['esbuild-jest', { loaders: { '.mjs': 'js' } }],
    '^.+\\.(vue)$': 'vue-jest',
  },
  transformIgnorePatterns: ['/node_modules/(?!(druxt)/)'],
}
