/**
 * @dongbi-ai/ppt-master-dsh — host half.
 *
 * Registers three model tools. Each one runs a skill command in-process,
 * shows a card through `ctx.userQuestions`, and returns a structured result.
 * The model never assembles a confirmation payload and never writes a
 * receipt: the skill's unchanged server validation does, exactly as for the
 * Confirm UI page.
 *
 * Configuration (profile patch):
 *   python                        interpreter with the skill's requirements
 *   skillDir                      the ppt-master-dsh skill directory
 *   coverLibrary                  cover library root for template covers
 *   allowProjectsOutsideWorkspace allow projects outside the session workspace
 */
import { createAsker, metaFor } from "./lib/ask.js";
import { createBridge } from "./lib/bridge.js";
import { runConfirm } from "./lib/confirm.js";
import { LocateError, resolveRuntime } from "./lib/locate.js";
import { resolveProject } from "./lib/paths.js";
import { runPreview } from "./lib/preview.js";

export const inject = ["tools", "userQuestions", "workingDirectory"];

const PROJECT = {
  type: "string",
  description: "项目目录，相对会话工作目录或绝对路径，例如 projects/q4-review。",
};

// A permissive object schema: results are read by the model, not re-validated.
const output = {
  schema: { type: "object", additionalProperties: true },
  render: (_args, value) => [{ type: "text", text: JSON.stringify(value) }],
};

const PAGE_FALLBACK = "这个项目暂时无法在对话里确认或预览。请按 SKILL.md 的页面分支处理：不要替用户做决定。";

function failure(error) {
  const code = error?.code || "error";
  const message = error?.message ? String(error.message) : String(error);
  const environmental = [
    "skill_not_found", "python_not_found", "python_missing_deps", "python_failed",
    "bad_project", "project_outside_workspace", "NO_PROVIDER",
  ].includes(code);
  return {
    status: "error",
    error: { code, message },
    fallback: environmental ? "page" : null,
    note: environmental ? PAGE_FALLBACK : null,
  };
}

export function apply(ctx, config = {}) {
  let runtime;
  try {
    runtime = resolveRuntime(config);
  } catch (error) {
    if (!(error instanceof LocateError)) throw error;
    runtime = null;
  }
  const bridge = runtime ? createBridge(runtime) : null;

  async function guarded(args, exec, run) {
    const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal);
    if (!bridge) {
      throw new LocateError("skill_not_found", "ppt-master-dsh 技能目录没有找到，请在插件配置里设置 skillDir。");
    }
    const { project } = resolveProject(args?.project, cwd, { allowOutside: runtime.allowProjectsOutsideWorkspace });
    const deps = {
      bridge,
      ask: createAsker(ctx, exec, String(exec.agent.session.id)),
      meta: metaFor(project, cwd, exec),
    };
    return run(deps, { ...args, project });
  }

  ctx.tools.register({
    name: "ppt_master_dsh_confirm",
    description:
      "确认演示方案。读取当前项目已写好的推荐文件，在对话里显示确认卡：Stage 1 是沟通契约和模板选择，"
      + "Stage 2 是设计方向与制作选项。用户提交后由技能的服务端校验并写出回执，返回 status=confirmed、"
      + "完整的 result，Stage 1 另带 template_selection。返回 pending 表示用户选择了稍后继续，本轮结束。"
      + "不要替用户确认，也不要自己拼提交体。返回 status=error 且 fallback=page 时按 SKILL.md 的页面分支处理。",
    parameters: {
      type: "object",
      properties: { project: PROJECT },
      required: ["project"],
      additionalProperties: false,
    },
    output,
    execute: (args, exec) => guarded(args, exec, runConfirm).catch(failure),
  });

  ctx.tools.register({
    name: "ppt_master_dsh_preview",
    description:
      "预览演示页面。把 svg_output/ 里的页面渲染成图片在对话里显示，返回用户的决定：approve、"
      + "revise（带逐页修改清单 requests）或 none。budget_s 大于 0 时到期自动返回 none 并继续，"
      + "适合早期门之后的前几页；0 表示等到用户表态。导出后传 delivered 指向成稿 PPTX，卡片可以打开它。"
      + "返回 revise 时按清单修改页面，然后再次预览。",
    parameters: {
      type: "object",
      properties: {
        project: PROJECT,
        pages: {
          type: "string",
          description: "要预览的页，例如 1-5、3,7 或 all。默认 all。",
        },
        budget_s: {
          type: "integer",
          minimum: 0,
          description: "等待用户表态的秒数；0 表示一直等。早期门建议 90。",
        },
        delivered: {
          type: "string",
          description: "已导出的成稿 PPTX 路径，可选。",
        },
      },
      required: ["project"],
      additionalProperties: false,
    },
    output,
    execute: (args, exec) => guarded(args, exec, runPreview).catch(failure),
  });

  ctx.tools.register({
    name: "ppt_master_dsh_surface_status",
    description:
      "查询项目的确认阶段、回执、模板安装、页面和导出状态。恢复中断的任务时先调用它，再决定调用 ppt_master_dsh_confirm 还是 ppt_master_dsh_preview。",
    parameters: {
      type: "object",
      properties: { project: PROJECT },
      required: ["project"],
      additionalProperties: false,
    },
    output,
    execute: (args, exec) => guarded(args, exec, async ({ bridge }, { project }) => {
      const status = await bridge.invoke({ cmd: "status", project });
      return { status: "ok", ...status };
    }).catch(failure),
  });
}
