module.exports = {
  // root: true stops ESLint walking up past this repository. Without it, a
  // checkout inside another workspace inherits that workspace's rules, which is
  // exactly how a submodule ends up linted by its parent's configuration.
  root: true,
  // The build's output, and templates that are not JavaScript until Nuxt
  // renders them.
  ignorePatterns: [
    '.nuxt/',
    'coverage/',
    'dist/',
    'example/drupal/',
    'templates/',
  ],
  env: { browser: true, es6: true, node: true },
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
  extends: [
    'eslint:recommended',
    'plugin:nuxt/recommended',
    'plugin:vue/recommended',
    // Last, so formatting rules that would fight Prettier are turned off.
    'prettier',
  ],
  overrides: [
    {
      files: ['*.test.js', 'test/**/*.js'],
      env: { jest: true },
    },
    {
      // Nuxt names a page by its path, and the first one is `index`.
      files: ['{docs-site,example/nuxt}/pages/**/*.vue'],
      rules: { 'vue/multi-word-component-names': 'off' },
    },
  ],
}
