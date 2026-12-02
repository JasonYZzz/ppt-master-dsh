/**
 * Project path rules. A project lives under the session workspace, normally
 * in its `projects/` folder (see scripts/project_management/cli.py).
 */
import path from "node:path";

export class ToolError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = "ToolError";
    this.code = code;
    Object.assign(this, extra);
  }
}

export function resolveProject(raw, cwd, { allowOutside = false } = {}) {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new ToolError(
      "bad_project",
      "project 是必填的：填项目目录，例如 projects/q4-review。",
    );
  }
  const root = path.resolve(cwd);
  const project = path.resolve(root, raw.trim());
  const relative = path.relative(root, project);
  const outside = relative.startsWith("..") || path.isAbsolute(relative);
  if (outside && !allowOutside) {
    throw new ToolError(
      "project_outside_workspace",
      `项目目录不在当前会话工作目录内：${project}。请使用本会话创建的项目。`,
    );
  }
  return { project, relative: outside ? null : relative.split(path.sep).join("/") };
}
