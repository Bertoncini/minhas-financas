// Complementa o app.json.
// - EXPO_BASE_URL: hospeda a versão web numa subpasta (por exemplo "/minhas-financas" no GitHub Pages).
// - APP_VERSION / ANDROID_VERSION_CODE: definidos no GitHub Actions a cada release.
//   O versionCode precisa crescer para o Android aceitar a atualização por cima.
module.exports = ({ config }) => ({
  ...config,
  version: process.env.APP_VERSION || config.version,
  web: { ...config.web, bundler: "metro", output: "single", name: "Minhas Finanças", shortName: "Finanças" },
  android: {
    ...config.android,
    versionCode: Number(process.env.ANDROID_VERSION_CODE) || config.android?.versionCode || 1,
  },
  plugins: [...(config.plugins ?? []), "./plugins/withReleaseSigning"],
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
