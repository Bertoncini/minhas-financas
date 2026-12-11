// Complementa o app.json. EXPO_BASE_URL permite hospedar a versão web numa subpasta
// (por exemplo "/minhas-financas" no GitHub Pages).
module.exports = ({ config }) => ({
  ...config,
  web: { ...config.web, bundler: "metro", output: "single", name: "Minhas Finanças", shortName: "Finanças" },
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
