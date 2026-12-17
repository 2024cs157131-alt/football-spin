/* The game loads Russo One and Barlow from Google Fonts. That host is not
   reachable from this sandbox, and a promo rendered in a serif fallback would
   not look like the product, so the real faces are taken from npm and inlined
   for the render. */
const fs = require("fs"), path = require("path");
const b64 = p => fs.readFileSync(p).toString("base64");
const face = (family, weight, file) =>
  `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};` +
  `font-display:block;src:url(data:font/woff2;base64,${b64(file)}) format('woff2')}`;

const R = "node_modules/@fontsource/russo-one/files/russo-one-latin-400-normal.woff2";
const B = w => `node_modules/@fontsource/barlow/files/barlow-latin-${w}-normal.woff2`;

module.exports = () => [
  face("Russo One", 400, path.join(__dirname, R)),
  face("Barlow", 400, path.join(__dirname, B(400))),
  face("Barlow", 600, path.join(__dirname, B(600))),
  face("Barlow", 700, path.join(__dirname, B(700))),
].join("\n");
