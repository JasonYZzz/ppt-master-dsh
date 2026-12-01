# ppt-master-dsh

在 DeepSeek Harness（DSH）的对话里制作可编辑的 PowerPoint。用 `/ppt-master-dsh` 开始，先确认受众、目标和模板，再从样张选择整稿风格，并决定是否为指定页生成 AI 配图。制作后可逐页预览和提交意见。“保存并稍后继续”会把草稿存进项目。批准当前整稿后导出 PPTX，再从桌面侧栏打开。

## 安装与使用

1. 将此检出目录安装到 DSH 的技能目录。默认位置为 `~/.dsh/skills/ppt-master-dsh`，可用符号链接。
2. 在检出目录创建 `.venv`，安装 `requirements.txt` 中的 Python 依赖。
3. 从同一检出目录安装 `host/dsh/` 插件，启用 `ppt-master-dsh` bundle，然后重开宿主。macOS Desktop 打包安装、Web profile 和工具配置见[插件安装说明](host/dsh/README.md#install)。

DSH 技能名和 Cordis 插件 ID 均为 `ppt-master-dsh`，插件包名为 `@dongbi-ai/ppt-master-dsh`。升级时请成套更新技能与插件。需要使用 API 生图时，按 [.env.example](.env.example) 配置相应提供方。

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

| 入口 | 内容 |
| --- | --- |
| [SKILL.md](SKILL.md) | 技能入口和制作流程 |
| [宿主协议](scripts/docs/host-dsh.md) | JSON 命令、确认回执、资源状态与终审导出 |
| [贡献指南](AGENTS.md) | 目录、开发规范和提交约定 |
| [产品与设计](PRODUCT.md) | 用户任务、设计预览和迭代记录 |

## 迁移已有项目

已确认项目保留原始回执。如果移动了技能目录，可以将迁移前模板库的绝对路径写入新检出目录的 `.runtime/previous-template-root.txt`。读取历史回执时，引擎用原路径重算候选摘要，用当前模板库验证已选文件内容。新确认使用当前检出的目录。用户单独指定的外部模板工作区仍由原项目管理。

PPT Master 上游署名、许可证和已有文件的协议标识见 [SKILL.md](SKILL.md) 和 [LICENSE](LICENSE)。
