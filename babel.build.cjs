module.exports = {
  presets: ['module:react-native-builder-bob/babel-preset'],
  minified: true,
  shouldPrintComment: (val) => val.includes('#__PURE__'),
};
