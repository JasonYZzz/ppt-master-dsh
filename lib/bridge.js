/**
 * Run one skill command and return its JSON response.
 *
 * The protocol is scripts/surface/cli.py: one JSON request on stdin, one JSON
 * line on stdout, exit 0 served / 3 refused / 1 crash. The interpreter is
 * chosen on first use and reused; a candidate that cannot start (ENOENT, or
 * the WindowsApps stub exiting 9009) is skipped like the skill's own rule.
 */
import { spawn } from "node:child_process";
import process from "node:process";

export class BridgeError extends Error {
  constructor(code, message, { status = 500, refused = false, details = null } = {}) {
    super(message);
    this.name = "BridgeError";
    this.code = code;
    this.status = status;
    // `refused` marks a deliberate refusal the user can fix in the card.
    this.refused = refused;
    // Structured data the skill sent with a refusal, such as the document
    // that caused a draft conflict.
    this.details = details;
  }
}

export const DEFAULT_TIMEOUT_MS = 180_000;
const WIN_STUB_EXIT = 9009;
const MISSING_MODULE = /No module named '([^']+)'/;

export function createBridge(runtime, { spawnImpl = spawn, env = process.env } = {}) {
  let python = null;

  function run(candidate, request, { signal, timeoutMs, extraEnv }) {
    return new Promise((resolve, reject) => {
      const child = spawnImpl(candidate, ["-B", runtime.cli], {
        stdio: ["pipe", "pipe", "pipe"],
        env: { ...env, PYTHONIOENCODING: "utf-8", ...extraEnv },
        signal,
      });
      const stdout = [];
      const stderr = [];
      child.stdout.on("data", (chunk) => stdout.push(chunk));
      child.stderr.on("data", (chunk) => stderr.push(chunk));
      child.stdin.on("error", () => {}); // the child may exit before reading
      const timer = setTimeout(() => {
        child.kill();
        reject(new BridgeError("timeout", `技能命令 ${request.cmd} 超时（${timeoutMs} ms）`));
      }, timeoutMs);
      child.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        const lines = Buffer.concat(stdout).toString("utf8")
          .split(/\r?\n/).filter((line) => line.trim());
        resolve({
          code,
          response: lines.length === 1 ? safeJson(lines[0]) : null,
          stderr: Buffer.concat(stderr).toString("utf8"),
        });
      });
      child.stdin.end(JSON.stringify(request));
    });
  }

  function describeStartupFailure(candidate, { code, stderr }) {
    if (code === WIN_STUB_EXIT) return null; // WindowsApps stub: try the next one
    const missing = MISSING_MODULE.exec(stderr);
    if (missing) {
      return new BridgeError(
        "python_missing_deps",
        `Python 环境 ${candidate} 缺少技能依赖（${missing[1]}）。`
        + "请在运行环境里执行 pip install -r requirements.txt，或在插件配置里指定 python。",
      );
    }
    return new BridgeError(
      "python_failed",
      `技能命令没有返回结果（${candidate}，退出码 ${code}）：${stderr.trim().slice(0, 400)}`,
    );
  }

  async function invoke(request, { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    const extraEnv = {};
    if (runtime.coverLibrary) extraEnv.PPT_MASTER_DSH_COVER_LIBRARY = runtime.coverLibrary;
    const candidates = python ? [python] : runtime.python;
    for (const candidate of candidates) {
      let outcome;
      try {
        outcome = await run(candidate, { ...request, design_version: 3 }, { signal, timeoutMs, extraEnv });
      } catch (error) {
        if (error?.code === "ENOENT") continue; // not installed: try the next one
        throw error;
      }
      const { code, response, stderr } = outcome;
      if (!response) {
        const failure = describeStartupFailure(candidate, { code, stderr });
        if (failure === null) continue; // could not start: try the next one
        throw failure;
      }
      python = candidate;
      if (response.ok) {
        if (request.cmd === "confirm.view" && response.data.stage === 2 && !(response.data.model?.design_version >= 3)) {
          throw new BridgeError("version_mismatch", "配套技能版本过旧，无法确认独立风格和必需配图。请同步更新技能和桌面插件。");
        }
        return response.data;
      }
      const error = response.error || {};
      throw new BridgeError(
        error.code || "refused",
        error.message || "技能拒绝了这次请求",
        {
          status: error.status || 400,
          refused: error.code === "rejected" || error.code === "selection",
          details: error.details && typeof error.details === "object" ? error.details : null,
        },
      );
    }
    throw new BridgeError(
      "python_not_found",
      `找不到可用的 Python（尝试了 ${candidates.join("、")}）。`
      + "请确认运行环境已安装 Python 3 及技能依赖，或在插件配置里指定 python。",
    );
  }

  return { invoke, selectedPython: () => python };
}

function safeJson(line) {
  try { return JSON.parse(line); } catch { return null; }
}
