module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // zod v4 uses `export * as ns from`, which Metro's preset doesn't cover once worklets is on.
    '@babel/plugin-transform-export-namespace-from',
    // Must stay last: compiles Reanimated worklets.
    'react-native-worklets/plugin',
  ],
};
