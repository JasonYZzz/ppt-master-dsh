# ppt-master-dsh

在 DeepSeek Harness 的对话里制作可编辑的 PowerPoint。使用 `/ppt-master-dsh` 进入技能，在第一张卡片确认受众、目标和模板，在第二张卡片确认设计方案。生成后可以按页预览、提交修改要求，并在桌面侧栏打开交付的 PPTX。

## 项目与安装

| 入口 | 用途 |
| --- | --- |
| [SKILL.md](SKILL.md) | DSH 技能入口和制作流程 |
| [host/dsh](host/dsh/README.md) | 桌面插件、构建、安装及配置说明 |
| [assets/template-covers](assets/template-covers) | 随项目安装的模板封面 |
| [tools/regression.sh](tools/regression.sh) | Python、插件和桌面卡片的回归检查 |

DSH 技能名和 Cordis 插件 ID 均为 `ppt-master-dsh`。npm 包名为 `@dongbi-ai/ppt-master-dsh`。三个工具分别是 `ppt_master_dsh_confirm`、`ppt_master_dsh_preview` 和 `ppt_master_dsh_surface_status`。

桌面安装由两部分组成。技能目录提供 Python 引擎、模板和封面，插件包提供工具与对话卡片。更新桌面时，使用同一检出的技能和插件包。完整回归可在装好本地依赖后运行：

```sh
CARDS_TEST=1 tools/regression.sh
```

## 迁移已有项目

已确认项目保留原始回执。如果移动了技能目录，可以将迁移前模板库的绝对路径写入新检出目录的 `.runtime/previous-template-root.txt`。读取历史回执时，引擎用原路径重算候选摘要，用当前模板库验证已选文件内容。新确认使用当前检出的目录。用户单独指定的外部模板工作区仍由原项目管理。

PPT Master 上游署名、许可证和已有文件的协议标识见 [SKILL.md](SKILL.md) 和 [LICENSE](LICENSE)。
