# ppt-master-dsh

在 DeepSeek Harness 的对话里选模板、逐页改稿，最后导出可编辑的 PowerPoint。你可以保存草稿稍后继续，也可以为指定页生成配图。

自由设计提供 18 种整稿风格。第二步点击样张即可查看封面与正文示意，并将样张配色用于整稿。选择「保留方案配色」可以沿用当前方案的颜色，预览会同步更新。已安装模板或已明确指定配色的方案会保留各自的配色。启用 AI 配图时，配图默认跟随风格，也可单独选择渲染方式。

## 示例演示

[《Kimi Slides 产品设计拆解》](https://github.com/JasonYZzz/ppt-master-dsh/releases/download/v0.2.1/first-deck.pptx) 是一份五页产品评审稿。下载后可以在 PowerPoint 中修改标题、角色对照表中的文字和流程图形。

[![Kimi Slides 产品设计拆解封面](examples/first-deck.png)](https://github.com/JasonYZzz/ppt-master-dsh/releases/download/v0.2.1/first-deck.pptx)

## 安装与使用

1. 在 **插件 → 添加插件** 中输入 `ppt-master-dsh`。如需固定当前正式版，可输入 `ppt-master-dsh@0.2.2`。 [npm 包](https://www.npmjs.com/package/ppt-master-dsh) · [GitHub 安装包](https://github.com/JasonYZzz/ppt-master-dsh/releases/download/v0.2.2/ppt-master-dsh-0.2.2.tgz)
2. 在插件列表中启用「ppt-master-dsh · PPT 制作」。准备好 Python 3.12，在新会话中输入 `/ppt-master-dsh` 并请它初始化，按提示授权运行安装命令。
3. 把 [示例简报](examples/first-deck.md) 放入工作区，输入「用这份简报做五页中文产品评审稿，关闭 AI 配图」，选模板并逐页审阅。批准整稿后，导出的 `.pptx` 位于项目的 `exports/`。

公开安装包包含技能、通用模板和封面样张。自有品牌模板可通过现有模板注册流程使用。需要 API 生图时，按 [.env.example](.env.example) 配置相应提供方。 [CLI 安装、兼容与迁移](docs/dsh/installation.md)

也可以在 DSH **插件 → 发现 → 添加索引源** 中添加 `https://jasonyzzz.github.io/ppt-master-dsh/index.json`。先启用实验性的「自定义插件索引」。索引会为所选版本提供安装来源。

## English quick start

Enter `ppt-master-dsh` in **Plugins → Add plugin** in DeepSeek Harness, then run `/ppt-master-dsh` and ask it to initialize the bundled skill with Python 3.12. Choose a template, review each slide in chat, and approve the deck to export a native `.pptx`. [Installation guide](docs/dsh/installation.md) · [Issue tracker](https://github.com/JasonYZzz/ppt-master-dsh/issues)

## 开发与验证

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
npm --prefix host/dsh ci
tools/regression.sh
```

回归脚本检查上游署名、运行 Python 测试、构建插件并运行 Node 与 Python 桥接测试。卡片回归额外需要 Playwright 和 Chrome 或 Playwright Chromium。

```sh
.venv/bin/pip install playwright
.venv/bin/python -m playwright install chromium
CARDS_TEST=1 tools/regression.sh
```

部分源文件转换和旁白测试还需要 PATH 中的 Pandoc、LibreOffice 或 `ffprobe`。

## 项目文档

[文档目录](docs/README.md)汇总 DSH 安装与宿主协议、工具手册、维护验证和产品设计。技能从 [SKILL.md](SKILL.md) 进入，开发和提交规范见[贡献指南](AGENTS.md)。

## 迁移已有项目

已确认项目保留原始回执。若旧项目使用完整模板库，请先将插件配置中的 `skillDir` 指向原技能目录，以便核验当时的模板清单。如果移动了技能目录，可以将迁移前模板库的绝对路径写入新检出目录的 `.runtime/previous-template-root.txt`。读取历史回执时，引擎用原路径重算候选摘要，用当前模板库验证已选文件内容。新确认使用当前检出的目录。用户单独指定的外部模板工作区仍由原项目管理。

JasonYZzz 独立维护本项目的 DeepSeek Harness 集成。PPT Master 上游署名、许可证和已有文件的协议标识见 [SKILL.md](SKILL.md) 和 [LICENSE](LICENSE)。
