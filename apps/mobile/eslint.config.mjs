import reactNative from '@garage/config/eslint/react-native';

export default [...reactNative, { ignores: ['vendor/**', '.bundle/**'] }];
