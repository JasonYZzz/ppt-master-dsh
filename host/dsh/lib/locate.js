/**
 * Locate the Python interpreter and the ppt-master-dsh skill directory.
 *
 * The lookup follows the skill's own conventions: the runtime's `python3`
 * (`python` on Windows, where the WindowsApps stub must be skipped) unless
 * configured otherwise, and the skill under the DSH skill directory.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SKILL_NAME = "ppt-master-dsh";
const bundledSkillDir = fileURLToPath(new URL("../skill", import.meta.url));
const interpreterPath = process.platform === "win32" ? "Scripts/python.exe" : "bin/python";

function configuredPython(config, env) {
  return [config.python, env.PPT_MASTER_DSH_PYTHON]
    .find((value) => typeof value === "string" && value.trim());
}

export class LocateError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "LocateError";
    this.code = code;
  }
}

function isDirectory(candidate) {
  try {
    return Boolean(candidate) && statSync(candidate).isDirectory();
  } catch {
    return false;
  }
}

function isFile(candidate) {
  try {
    return Boolean(candidate) && statSync(candidate).isFile();
  } catch {
    return false;
  }
}

function hasSkill(candidate) {
  return isDirectory(candidate)
    && existsSync(path.join(candidate, "SKILL.md"))
    && existsSync(path.join(candidate, "scripts", "surface", "cli.py"));
}

export function pythonCandidates(config = {}, env = process.env, { skillDir } = {}) {
  const out = [];
  const push = (value) => {
    if (typeof value === "string" && value.trim()) out.push(value.trim());
  };
  push(config.python);
  push(env.PPT_MASTER_DSH_PYTHON);
  // The skill's own environment beside SKILL.md — the same interpreter the
  // skill's Mandatory Load Order tells the model to run commands with.
  const venvPython = path.join(".venv", interpreterPath);
  if (skillDir && isFile(path.join(skillDir, venvPython))) push(path.join(skillDir, venvPython));
  // Desktop's bundled authoring runtime, when this process knows one.
  if (env.DSH_PRIMARY_RUNTIME) {
    push(path.join(
      env.DSH_PRIMARY_RUNTIME, "dependencies", "python", "bin",
      process.platform === "win32" ? "python.exe" : "python3",
    ));
  }
  // Same order the skill documents for its own commands.
  push(process.platform === "win32" ? "python" : "python3");
  push(process.platform === "win32" ? "python3" : "python");
  return [...new Set(out)];
}

export function skillCandidates(config = {}, env = process.env, { includeSelf = true } = {}) {
  const out = [];
  const push = (value) => {
    if (typeof value === "string" && value.trim()) out.push(path.resolve(value.trim()));
  };
  push(config.skillDir);
  push(env.PPT_MASTER_DSH_SKILL_DIR);
  push(env.PPT_MASTER_DSH_HOME);
  if (includeSelf) push(bundledSkillDir);
  if (env.DSH_SKILL_DIR) {
    push(path.join(env.DSH_SKILL_DIR, SKILL_NAME));
    push(env.DSH_SKILL_DIR);
  }
  const home = env.HOME || env.USERPROFILE || homedir();
  push(path.join(home, ".dsh", "skills", SKILL_NAME));
  // A plugin installed beside the skill (the repository layout).
  if (includeSelf) {
    push(path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..", "..", ".."));
  }
  return [...new Set(out)];
}

/**
 * Resolve the runtime. `python` stays a list of candidates: the bridge picks
 * the first one that actually starts (the WindowsApps stub exits 9009).
 */
export function resolveRuntime(config = {}, env = process.env, options = {}) {
  const skillDir = skillCandidates(config, env, options).find(hasSkill);
  if (!skillDir) {
    throw new LocateError(
      "skill_not_found",
      `找不到 ${SKILL_NAME} 技能目录。请把技能安装到 DSH 技能目录，或在插件配置里设置 skillDir。`,
    );
  }
  const bundledCovers = path.join(skillDir, "assets", "template-covers");
  const bundled = skillDir === bundledSkillDir;
  let managed;
  if (bundled && !configuredPython(config, env)) {
    const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    const home = env.DSH_HOME || path.join(env.HOME || env.USERPROFILE || homedir(), ".dsh");
    const directory = path.resolve(home, SKILL_NAME, "runtime", version);
    managed = { directory, python: path.join(directory, interpreterPath) };
  }
  return {
    skillDir,
    bundled,
    managed,
    cli: path.join(skillDir, "scripts", "surface", "cli.py"),
    python: pythonCandidates(config, env, { skillDir }),
    coverLibrary: config.coverLibrary || env.PPT_MASTER_DSH_COVER_LIBRARY
      || (isDirectory(bundledCovers) ? bundledCovers : null),
    allowProjectsOutsideWorkspace: config.allowProjectsOutsideWorkspace === true,
  };
}

export function managedReady({ directory, python }) {
  return isFile(path.join(directory, ".ready")) && isFile(python);
}
