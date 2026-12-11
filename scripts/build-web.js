// Gera a PWA em dist/: exporta o app para web e acrescenta o que o iPhone precisa
// para instalar na tela inicial (manifest, ícone, tela cheia e área segura).
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");

const run = spawnSync("npx", ["expo", "export", "--platform", "web", "--output-dir", "dist"], {
  cwd: root,
  stdio: "inherit",
  shell: true,
});
if (run.status !== 0) process.exit(run.status ?? 1);

const indexPath = path.join(dist, "index.html");
let html = fs.readFileSync(indexPath, "utf8");

const head = [
  '<meta name="theme-color" content="#0B0B12">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="Finanças">',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',
  '<link rel="manifest" href="manifest.webmanifest">',
  "<style>html,body{background:#0B0B12;overscroll-behavior:none}</style>",
].join("\n    ");

// viewport-fit=cover libera a área segura (notch) para o env(safe-area-inset-*).
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
if (!html.includes("manifest.webmanifest")) html = html.replace("</head>", `    ${head}\n  </head>`);
if (!html.includes("<title>") || /<title>[^<]*<\/title>/.test(html)) {
  html = html.replace(/<title>[^<]*<\/title>/, "<title>Minhas Finanças</title>");
}
fs.writeFileSync(indexPath, html);

// GitHub Pages ignora pastas iniciadas por "_" (como _expo) sem este arquivo.
fs.writeFileSync(path.join(dist, ".nojekyll"), "");
console.log("PWA gerada em", dist);
