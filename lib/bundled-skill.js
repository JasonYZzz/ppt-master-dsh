import { readFileSync } from "node:fs";
import path from "node:path";

function shellArgument(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

export function setupCommand({ skillDir, managed }) {
  const script = path.join(skillDir, "scripts", "setup_dsh_runtime.py");
  return `python3.12 ${shellArgument(script)} ${shellArgument(managed.directory)}`;
}

export function registerBundledSkill(ctx, runtime) {
  const filename = path.join(runtime.skillDir, "SKILL.md");
  const raw = readFileSync(filename, "utf8");
  const body = raw.slice(raw.indexOf("\n---\n") + 5);
  const interpreter = runtime.managed?.python ?? runtime.python[0];
  const setup = runtime.managed ? `
Before authoring, check that ${JSON.stringify(path.join(runtime.managed.directory, ".ready"))} exists and the interpreter runs. If initialization is needed, show the user this command and wait for permission before running it. Run the command when the user explicitly asks to initialize PPT Master DSH.

\`\`\`sh
${setupCommand(runtime)}
\`\`\`
` : "";
  ctx.skills.register({
    name: "ppt-master-dsh",
    description: "Create, redesign, review, and export presentations as editable PowerPoint. Use for PPT, PPTX, slides, presentations, or requests to initialize PPT Master DSH.",
    path: filename,
    source: "runtime",
    resourceBase: { kind: "directory", path: runtime.skillDir },
    content: `Packaged DSH skill. Set SKILL_DIR to ${JSON.stringify(runtime.skillDir)}. Use ${JSON.stringify(interpreter)} as the interpreter for this skill in all commands below.\n${setup}\n${body}`,
  });
}
