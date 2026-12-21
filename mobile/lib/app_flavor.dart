// Native --flavor takes priority. Keep the Dart define for non-native runs.
const appAudience = String.fromEnvironment(
  'FLUTTER_APP_FLAVOR',
  defaultValue: String.fromEnvironment('SEMEL_APP_FLAVOR', defaultValue: 'stock'),
);
