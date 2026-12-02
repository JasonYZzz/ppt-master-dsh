/**
 * ppt-master-dsh — host half.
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
import { registerBundledSkill, setupCommand } from "./lib/bundled-skill.js";
import { runConfirm } from "./lib/confirm.js";
import { LocateError, managedReady, resolveRuntime } from "./lib/locate.js";
import { resolveProject } from "./lib/paths.js";
import { PURPOSES, runPreview } from "./lib/preview.js";

export const inject = ["skills", "tools", "userQuestions", "workingDirectory"];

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
  if (runtime?.bundled) registerBundledSkill(ctx, runtime);
  let bridge = runtime && !runtime.managed ? createBridge(runtime) : null;

  async function guarded(args, exec, run) {
    const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal);
    if (!runtime) {
      throw new LocateError("skill_not_found", "ppt-master-dsh 技能目录没有找到，请在插件配置里设置 skillDir。");
    }
    if (runtime.managed && !managedReady(runtime.managed)) {
      throw new LocateError("python_setup_required", `请先初始化 PPT Master DSH。取得用户同意后执行：${setupCommand(runtime)}`);
    }
    bridge ??= createBridge({ ...runtime, python: [runtime.managed.python] });
    const { project } = resolveProject(args?.project, cwd, { allowOutside: runtime.allowProjectsOutsideWorkspace });
    const deps = {
      bridge,
      ask: createAsker(ctx, exec, String(exec.agent.session.id)),
      meta: { ...metaFor(project, cwd, exec), signal: exec.signal },
    };
    return run(deps, { ...args, project });
  }

  ctx.tools.register({
    name: "ppt_master_dsh_confirm",
    description:
      "确认演示方案。读取当前项目已写好的推荐文件，在对话里显示确认卡：Stage 1 回答“这份稿要达成什么目标”（沟通契约和模板选择），"
      + "Stage 2 回答“用什么方式呈现”（设计方向与制作选项）。用户提交后由技能的服务端校验并写出回执，返回 status=confirmed、"
      + "完整的 result，Stage 1 另带 template_selection。返回 pending 表示用户离开了本轮：draft_saved=true 时未提交的内容已存为项目草稿，"
      + "下次调用会恢复并停在当前阶段；draft_saved=false 时没有保存。不要替用户确认，也不要自己拼提交体。"
      + "返回 status=error 且 fallback=page 时按 SKILL.md 的页面分支处理。",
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
      "在对话里显示演示页面并返回用户的决定。purpose 说明这次预览为了什么，卡片和返回值随之不同："
      + "stage（阶段预览）用于早期门之后的前几页，可带 budget_s 到期自动继续；"
      + "final（整稿终审）在最终质量门之后审阅全部页面，一直等到用户表态，只有整稿范围、最后一批、没有失败页且用户明确批准时 export_allowed=true，"
      + "其余任何结局（提交修改、暂停、关闭、过期）都保持 review=pending 且 export_allowed=false，不得导出；"
      + "delivered（成稿查看）在导出后传 delivered 指向成稿 PPTX，卡片可以打开它，反馈问题会开始新一轮修订。"
      + "常规成稿在终审时传 publish（含 speaker_notes），此调用在批准后直接导出并打开成稿卡。返回 publication 后报告其 path，只有用户要求修改才再修订。"
      + "省略 purpose 时按参数判断：有 delivered 是成稿查看，有 budget_s 是阶段预览，否则是整稿终审。"
      + "返回 decision：approve、revise（带逐页 requests，每条含全稿页号 index、文件名 file 和原文 text）或 none。"
      + "status=reviewed 是明确决定；skipped（continue=true）表示跳过或超时，可以继续；paused（continue=false）表示用户暂停、关闭或回答无法采信，"
      + "先结束本轮，draft_saved=true 时未提交的意见已存为项目草稿，用户回来说继续时用相同的 purpose 和 pages 再次调用即可恢复；"
      + "incomplete 表示页面没有全部可读，先修复 failed 里的页面；closed 表示成稿查看已结束，不要再导出。"
      + "返回 revise 时按清单修改页面，然后再次预览。",
    parameters: {
      type: "object",
      properties: {
        project: PROJECT,
        purpose: {
          type: "string",
          enum: PURPOSES,
          description: "阶段预览 stage、整稿终审 final 或成稿查看 delivered。省略时按 delivered 和 budget_s 判断。",
        },
        pages: {
          type: "string",
          description: "要预览的页，例如 1-5、3,7 或 all。默认 all。",
        },
        publish: {
          type: "object",
          description: "常规终审批准后立即生成并展示 PPTX。按最终方案填写。自定义命令行动效等高级导出仍走原导出命令。",
          properties: {
            speaker_notes: { type: "boolean" },
            native_charts_and_tables: { type: "boolean" },
            display_sized_images: { type: "boolean" },
          },
          required: ["speaker_notes"],
          additionalProperties: false,
        },
        budget_s: {
          type: "integer",
          minimum: 0,
          description: "阶段预览等待用户表态的秒数；0 表示等到用户表态。早期门建议 90。对 final 和 delivered 无效。",
        },
        delivered: {
          type: "string",
          description: "已导出的成稿 PPTX 路径；purpose 为 delivered 时必填。",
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
      "查询项目的确认阶段、回执、模板安装、页面、导出状态和未提交的草稿。恢复中断的任务时先调用它："
      + "drafts 里 confirm 草稿用 ppt_master_dsh_confirm 恢复，review 草稿用相同 purpose 和 pages 的 ppt_master_dsh_preview 恢复，"
      + "然后按 resume 的提示继续。",
    parameters: {
      type: "object",
      properties: { project: PROJECT },
      required: ["project"],
      additionalProperties: false,
    },
    output,
    execute: (args, exec) => guarded(args, exec, async ({ bridge }, { project }) => {
      const status = await bridge.invoke({ cmd: "status", project });
      return { status: "ok", ...status, resume: resumeHints(status) };
    }).catch(failure),
  });
}

/** Where each saved draft leads, in the model's own terms. */
function resumeHints(status) {
  const hints = [];
  if (status.delivery?.next === "delivered") {
    hints.push(`当前已批准版本已导出。使用 purpose=delivered 打开 ${status.delivery.publication.path}。`);
  } else if (status.delivery?.next === "export") {
    hints.push("当前版本已经通过整稿终审，继续已确认的导出。");
  }
  for (const draft of status.drafts || []) {
    if (draft.kind === "confirm") {
      hints.push(`有第 ${draft.stage} 阶段的确认草稿（${draft.edited_fields} 个字段未提交）：调用 ppt_master_dsh_confirm(project) 恢复。`);
    } else if (draft.kind === "review") {
      hints.push(`有${draft.purpose === "final" ? "整稿终审" : draft.purpose === "stage" ? "阶段预览" : "成稿查看"}草稿（${draft.pending_requests} 条修改未提交）：`
        + `用相同的 purpose 和页范围调用 ppt_master_dsh_preview 恢复。`);
    }
  }
  return hints;
}
