// Runs after the test framework is installed (setupFilesAfterEnv).

// Screens appear after mock latency + navigation; under a full parallel run 1 s (the default) is
// too tight and made the long journey tests flaky. Failures still surface within 3 s.
require('@testing-library/react-native').configure({ asyncUtilTimeout: 3000 });
