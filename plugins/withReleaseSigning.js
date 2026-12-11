// Assina o build "release" do Android com a chave definida por variáveis de ambiente.
// Sem as variáveis (build local comum), mantém a chave de debug do template.
//
//   RELEASE_STORE_FILE      caminho absoluto do .jks
//   RELEASE_STORE_PASSWORD  senha do keystore
//   RELEASE_KEY_ALIAS       alias da chave
//   RELEASE_KEY_PASSWORD    senha da chave
const { withAppBuildGradle } = require("expo/config-plugins");

const SIGNING_BLOCK = `    signingConfigs {
        release {
            if (System.getenv("RELEASE_STORE_FILE")) {
                storeFile file(System.getenv("RELEASE_STORE_FILE"))
                storePassword System.getenv("RELEASE_STORE_PASSWORD")
                keyAlias System.getenv("RELEASE_KEY_ALIAS")
                keyPassword System.getenv("RELEASE_KEY_PASSWORD")
            }
        }
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes("RELEASE_STORE_FILE")) return cfg;

    const withSigning = gradle.replace(/ {4}signingConfigs \{\r?\n/, SIGNING_BLOCK);
    if (withSigning === gradle) throw new Error("withReleaseSigning: bloco signingConfigs não encontrado");

    // Só dentro de buildTypes.release (o buildTypes.debug continua com a chave de debug).
    const cut = withSigning.indexOf("buildTypes {");
    if (cut < 0) throw new Error("withReleaseSigning: bloco buildTypes não encontrado");
    const head = withSigning.slice(0, cut);
    const tail = withSigning.slice(cut);
    const newTail = tail.replace(
      /( {8}release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
      '$1signingConfig System.getenv("RELEASE_STORE_FILE") ? signingConfigs.release : signingConfigs.debug',
    );
    if (newTail === tail) throw new Error("withReleaseSigning: buildTypes.release não encontrado");
    const withRelease = head + newTail;

    cfg.modResults.contents = withRelease;
    return cfg;
  });
};
