import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../host/dsh/package.json", import.meta.url), "utf8"));
const { name, version } = manifest;
const url = "https://github.com/JasonYZzz/ppt-master-dsh";
const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`);
const registry = response.ok ? await response.json() : {};
let publishTimestamp = Math.floor(Date.parse(registry.time?.[version]) / 1000);
let source = { type: "npm" };
if (!Number.isFinite(publishTimestamp) || !registry.versions?.[version]?.dist?.tarball) {
  const ref = `refs/tags/dsh-bundle-v${version}`;
  const commit = execFileSync("git", ["ls-remote", `${url}.git`, ref], { encoding: "utf8" }).split("\t")[0];
  if (!/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error(`${name}@${version} is absent from npm and ${ref} is missing`);
  }
  const published = await fetch(`https://api.github.com/repos/JasonYZzz/ppt-master-dsh/releases/tags/v${version}`);
  if (!published.ok) throw new Error(`GitHub release v${version} returned HTTP ${published.status}`);
  publishTimestamp = Math.floor(Date.parse((await published.json()).published_at) / 1000);
  if (!Number.isFinite(publishTimestamp)) throw new Error(`Missing publication time for v${version}`);
  source = { type: "git", url, commit };
}

process.stdout.write(JSON.stringify({
  format: 1,
  title: "PPT Master DSH",
  plugins: [{
    name,
    title: "PPT Master DSH",
    description: { en: manifest.description, zh: "在 DeepSeek Harness 对话里选择 18 种整稿风格，预览封面与正文配色，逐页审阅并导出可编辑的 PowerPoint。" },
    author: "JasonYZzz",
    homepage: url,
    repository: { url, directory: manifest.repository.directory },
    versions: [{ version, publishTimestamp, source, engines: { dsh: manifest.engines.dsh } }],
  }],
}, null, 2) + "\n");
