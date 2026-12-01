import assert from "node:assert/strict";
import { test } from "node:test";

import { BridgeError, createBridge } from "../lib/bridge.js";

const RUNTIME = { cli: "/skill/scripts/surface/cli.py", python: ["py-a", "py-b"], coverLibrary: "/covers" };

/** A spawnImpl driven by a per-candidate script: { spawnError, stdout, stderr, code }. */
function fakeSpawn(scripts) {
  const seen = [];
  const spawnImpl = (command, args, options) => {
    seen.push({ command, args, env: options.env });
    const script = scripts[command] || {};
    const listeners = { stdout: [], stderr: [], close: [], error: [] };
    const child = {
      stdout: { on: (_event, handler) => listeners.stdout.push(handler) },
      stderr: { on: (_event, handler) => listeners.stderr.push(handler) },
      stdin: {
        on: () => {},
        end: (input) => {
          seen.at(-1).input = JSON.parse(input);
          if (script.spawnError) {
            listeners.error.forEach((handler) => handler(Object.assign(new Error("enoent"), { code: "ENOENT" })));
            return;
          }
          (script.stdout || "").split(/(?<=\n)/).forEach((chunk) => listeners.stdout.forEach((h) => h(Buffer.from(chunk))));
          (script.stderr || "").split(/(?<=\n)/).forEach((chunk) => listeners.stderr.forEach((h) => h(Buffer.from(chunk))));
          listeners.close.forEach((handler) => handler(script.code ?? 0));
        },
      },
      on: (event, handler) => listeners[event].push(handler),
      kill: () => {},
    };
    return child;
  };
  return { spawnImpl, seen };
}

test("a served command returns data and pins the working interpreter", async () => {
  const { spawnImpl, seen } = fakeSpawn({ "py-a": { stdout: '{"ok":true,"data":{"stage":1}}\n' } });
  const bridge = createBridge(RUNTIME, { spawnImpl, env: { PATH: "/bin" } });
  assert.deepEqual(await bridge.invoke({ cmd: "confirm.view", project: "/p" }), { stage: 1 });
  assert.equal(bridge.selectedPython(), "py-a");
  assert.equal(seen[0].args[0], "-B");
  assert.equal(seen[0].input.cmd, "confirm.view");
  assert.equal(seen[0].env.PPT_MASTER_DSH_COVER_LIBRARY, "/covers");
  assert.equal(seen[0].env.PATH, "/bin");
});

test("an interpreter that cannot start is skipped for the next candidate", async () => {
  const { spawnImpl, seen } = fakeSpawn({
    "py-a": { spawnError: true },
    "py-b": { stdout: '{"ok":true,"data":{}}\n' },
  });
  const bridge = createBridge(RUNTIME, { spawnImpl, env: {} });
  assert.deepEqual(await bridge.invoke({ cmd: "status", project: "/p" }), {});
  assert.equal(bridge.selectedPython(), "py-b");
  assert.deepEqual(seen.map((call) => call.command), ["py-a", "py-b"]);

  const stub = fakeSpawn({
    "py-a": { code: 9009, stderr: "" },
    "py-b": { stdout: '{"ok":true,"data":{}}\n' },
  });
  const viaStub = createBridge(RUNTIME, { spawnImpl: stub.spawnImpl, env: {} });
  await viaStub.invoke({ cmd: "status", project: "/p" });
  assert.equal(viaStub.selectedPython(), "py-b");
});

test("no usable interpreter is reported with every candidate tried", async () => {
  const { spawnImpl } = fakeSpawn({ "py-a": { spawnError: true }, "py-b": { spawnError: true } });
  const bridge = createBridge(RUNTIME, { spawnImpl, env: {} });
  await assert.rejects(bridge.invoke({ cmd: "status", project: "/p" }), (error) => {
    return error instanceof BridgeError && error.code === "python_not_found"
      && error.message.includes("py-a") && error.message.includes("py-b");
  });
});

test("a missing dependency and a crash are told apart", async () => {
  const missing = createBridge(RUNTIME, {
    spawnImpl: fakeSpawn({ "py-a": { code: 1, stderr: "ModuleNotFoundError: No module named 'flask'\n" } }).spawnImpl,
    env: {},
  });
  await assert.rejects(missing.invoke({ cmd: "status", project: "/p" }), (error) => {
    return error.code === "python_missing_deps" && error.message.includes("requirements.txt");
  });

  const crashed = createBridge(RUNTIME, {
    spawnImpl: fakeSpawn({ "py-a": { code: 1, stderr: "Traceback …\n" } }).spawnImpl,
    env: {},
  });
  await assert.rejects(crashed.invoke({ cmd: "status", project: "/p" }), (error) => error.code === "python_failed");
});

test("a refusal keeps the skill's code, message and status and is marked fixable", async () => {
  const { spawnImpl } = fakeSpawn({
    "py-a": { code: 3, stdout: '{"ok":false,"error":{"code":"rejected","message":"Choose at most one workspace per kind.","status":400}}\n' },
  });
  const bridge = createBridge(RUNTIME, { spawnImpl, env: {} });
  await assert.rejects(bridge.invoke({ cmd: "confirm.submit", project: "/p" }), (error) => {
    return error.refused === true && error.status === 400
      && error.message === "Choose at most one workspace per kind.";
  });
});

test("a refusal carries the structured details the skill sent with it", async () => {
  const current = { kind: "confirm", version: 7, draft: { stage: 1 } };
  const { spawnImpl } = fakeSpawn({
    "py-a": { code: 3, stdout: JSON.stringify({
      ok: false,
      error: { code: "draft_conflict", message: "newer draft", status: 409, details: { current } },
    }) + "\n" },
  });
  const bridge = createBridge(RUNTIME, { spawnImpl, env: {} });
  await assert.rejects(bridge.invoke({ cmd: "draft.write", project: "/p" }), (error) => {
    return error.code === "draft_conflict" && error.refused === false
      && JSON.stringify(error.details?.current) === JSON.stringify(current);
  });
});
