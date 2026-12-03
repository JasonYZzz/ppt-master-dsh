/**
 * Build the browser half into one classic-script file, `client.js`.
 *
 * The output follows the shipped client bundles' shape exactly: the module
 * registers through `window.__ModuleLoader__.load` (the boot queue facade the
 * host injects before any application bundle executes) and the factory takes
 * the module-table `require`, which is where React comes from. react stays
 * external so the bundle resolves it through that require; everything else is
 * inlined. No chunk splitting — the web build only copies the entry file.
 */
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.dirname(fileURLToPath(import.meta.url));
const { name } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

await build({
  entryPoints: [path.join(root, "src", "index.js")],
  outfile: path.join(root, "client.js"),
  bundle: true,
  loader: { ".webp": "dataurl" },
  format: "cjs",
  platform: "browser",
  target: "es2020",
  legalComments: "none",
  external: ["react", "react/jsx-runtime"],
  // Automatic JSX imports react/jsx-runtime through the factory's require —
  // the shipped bundles' own shape; no global React identifier is involved.
  jsx: "automatic",
  banner: { js: `
window.__ModuleLoader__.load({
  id: ${JSON.stringify(name)},
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
` },
  footer: { js: `
    return { inject: module.exports.inject, apply: module.exports.apply };
  },
});
` },
});
