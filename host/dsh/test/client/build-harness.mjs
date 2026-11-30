/**
 * Bundle the harness page (React from node_modules plus the test driver).
 * The card code under test is the built client.js, loaded by the page.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));

await build({
  entryPoints: [path.join(here, "harness.jsx")],
  outfile: path.join(here, "out", "harness.js"),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2020",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});
