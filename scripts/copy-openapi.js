const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "src", "docs", "openapi.json");
const dir = path.join(__dirname, "..", "dist", "docs");
const dest = path.join(dir, "openapi.json");
if (!fs.existsSync(src)) {
  console.warn("openapi.json manquant:", src);
  process.exit(0);
}
fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(src, dest);
console.log("Copie openapi.json -> dist/docs/");