import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../host/dsh/package.json", import.meta.url), "utf8"));
const { name, version } = manifest;
const url = "https://github.com/JasonYZzz/ppt-master-dsh";
const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`);
if (!response.ok) throw new Error(`npm registry returned HTTP ${response.status} for ${name}`);
const registry = await response.json();
const publishTimestamp = Math.floor(Date.parse(registry.time?.[version]) / 1000);
if (!Number.isFinite(publishTimestamp) || !registry.versions?.[version]?.dist?.tarball) {
  throw new Error(`${name}@${version} is not available on npm yet`);
}

process.stdout.write(JSON.stringify({
  format: 1,
  title: "PPT Master DSH",
  plugins: [{
    name,
    title: "PPT Master DSH",
    description: { en: manifest.description, zh: "在 DeepSeek Harness 对话里制作、审阅和导出可编辑的 PowerPoint。" },
    author: "JasonYZzz",
    homepage: url,
    repository: { url, directory: manifest.repository.directory },
    versions: [{ version, publishTimestamp, source: { type: "npm" }, engines: { dsh: manifest.engines.dsh } }],
  }],
}, null, 2) + "\n");
