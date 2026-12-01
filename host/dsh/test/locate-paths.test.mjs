import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { resolveProject, ToolError } from "../lib/paths.js";
import { LocateError, pythonCandidates, resolveRuntime, skillCandidates } from "../lib/locate.js";

const CWD = "/work/session";

test("resolveProject accepts a project inside the workspace", () => {
  assert.deepEqual(resolveProject("projects/q4", CWD), {
    project: "/work/session/projects/q4",
    relative: "projects/q4",
  });
  assert.equal(resolveProject("./projects/q4/", CWD).relative, "projects/q4");
});

test("resolveProject refuses to leave the workspace unless told to", () => {
  assert.throws(() => resolveProject("../other", CWD), (error) => {
    return error instanceof ToolError && error.code === "project_outside_workspace";
  });
  assert.throws(() => resolveProject("/etc", CWD), ToolError);
  assert.equal(
    resolveProject("../other", CWD, { allowOutside: true }).relative,
    null,
  );
});

test("resolveProject requires a project argument", () => {
  for (const bad of [undefined, "", "   ", 5]) {
    assert.throws(() => resolveProject(bad, CWD), (error) => error.code === "bad_project");
  }
});

test("pythonCandidates follows the skill's own rule", () => {
  assert.deepEqual(pythonCandidates({}, {}), ["python3", "python"]);
  assert.deepEqual(pythonCandidates({ python: "/venv/bin/python" }, {}), ["/venv/bin/python", "python3", "python"]);
  assert.deepEqual(pythonCandidates({}, { PPT_MASTER_DSH_PYTHON: "/env/python" }), ["/env/python", "python3", "python"]);
});

test("pythonCandidates prefers the skill's .venv and the bundled runtime", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "ppt-master-dsh-locate-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const venv = path.join(root, "skill", ".venv", "bin");
  mkdirSync(venv, { recursive: true });
  writeFileSync(path.join(venv, "python"), "", { mode: 0o755 });
  const runtime = path.join(root, "runtime", "dependencies", "python", "bin");
  mkdirSync(runtime, { recursive: true });
  writeFileSync(path.join(runtime, "python3"), "", { mode: 0o755 });
  const env = { DSH_PRIMARY_RUNTIME: path.join(root, "runtime") };
  assert.deepEqual(
    pythonCandidates({}, env, { skillDir: path.join(root, "skill") }),
    [
      path.join(root, "skill", ".venv", "bin", "python"),
      path.join(runtime, "python3"),
      "python3",
      "python",
    ],
  );
  // A configured interpreter still wins over everything discovered.
  assert.equal(pythonCandidates({ python: "/opt/py" }, env, { skillDir: path.join(root, "skill") })[0], "/opt/py");
  // A skill without .venv contributes no candidate.
  assert.deepEqual(pythonCandidates({}, {}, { skillDir: root }), ["python3", "python"]);
});

test("skillCandidates puts configuration first and keeps the repository layout", () => {
  const list = skillCandidates({ skillDir: "/skills/ppt-master-dsh" }, {});
  assert.equal(list[0], "/skills/ppt-master-dsh");
  // The plugin lives at <skill>/host/dsh/lib, so the skill is three levels up.
  const here = path.resolve(fileURLToPath(new URL(".", import.meta.url)));
  assert.equal(list.at(-1), path.resolve(here, "..", "..", ".."));
  assert.equal(new Set(list).size, list.length);
});

test("resolveRuntime finds the skill this plugin ships with", () => {
  const runtime = resolveRuntime({}, {});
  assert.ok(runtime.cli.endsWith("scripts/surface/cli.py"));
  // The skill's own .venv leads when it exists; PATH interpreters back it up.
  const venv = path.join(runtime.skillDir, ".venv", "bin", "python");
  const expected = existsSync(venv) ? [venv, "python3", "python"] : ["python3", "python"];
  assert.deepEqual(runtime.python, expected);
  assert.equal(runtime.coverLibrary, path.join(runtime.skillDir, "assets", "template-covers"));
  assert.equal(runtime.allowProjectsOutsideWorkspace, false);
});

test("resolveRuntime reports a missing skill instead of guessing", () => {
  assert.throws(
    () => resolveRuntime(
      { skillDir: "/definitely/not/here" }, { HOME: "/definitely/not/here" }, { includeSelf: false },
    ),
    (error) => error instanceof LocateError && error.code === "skill_not_found",
  );
});
