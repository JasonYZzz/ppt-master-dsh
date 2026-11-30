import assert from "node:assert/strict";
import { test } from "node:test";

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
  assert.deepEqual(pythonCandidates({ python: "/venv/bin/python" }, {}), ["/venv/bin/python"]);
  assert.deepEqual(pythonCandidates({}, { DB_PPT_MASTER_PYTHON: "/env/python" }), ["/env/python"]);
});

test("skillCandidates puts configuration first and keeps the repository layout", () => {
  const list = skillCandidates({ skillDir: "/skills/db-ppt-master" }, {});
  assert.equal(list[0], "/skills/db-ppt-master");
  // The plugin lives at <skill>/host/dsh/lib, so the skill is three levels up.
  assert.ok(list.at(-1).endsWith("db-ppt-master"));
  assert.equal(new Set(list).size, list.length);
});

test("resolveRuntime finds the skill this plugin ships with", () => {
  const runtime = resolveRuntime({}, {});
  assert.ok(runtime.cli.endsWith("scripts/surface/cli.py"));
  assert.deepEqual(runtime.python, ["python3", "python"]);
  assert.equal(runtime.coverLibrary, null);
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
