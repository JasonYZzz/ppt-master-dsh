# 项目文档

## DSH 接入

- [安装和开发](dsh/installation.md)涵盖 macOS Desktop、Web profile、插件构建和测试。
- [宿主协议](dsh/host-contract.md)定义确认、草稿、配图任务、终审和导出的 JSON 接口。

## 工具手册

- [工具索引和快速开始](tools/README.md)按任务查找命令、参数和输出。
- [源材料转换](tools/conversion.md)、[项目管理](tools/project.md)和 [SVG 到 PPTX 流程](tools/svg-pipeline.md)覆盖从导入到导出的工具链。
- [模板工具](tools/template-tools.md)、[图表与表格模板编写](tools/visualization-template-authoring.md)和[故障排查](tools/troubleshooting.md)提供维护参考。

## 维护与验证

- [个人开源与发布方案](dsh/public-release.zh.md)覆盖 GitHub、npm、DSH 插件市场、首发验收和版本维护。
- [回归命令](../README.md#开发与验证)运行 Python、Node 和可选的浏览器检查。
- 手动检查涵盖[图片与动效](validation/advanced-image-motion-smoke.md)、[蒙版与渐变](validation/mask-gradient-smoke.md)和[多语言文本](validation/multilingual-text-smoke.md)。
- [提示词审计](validation/prompt_audit.md)说明上游审计清单和维护方式。

## 产品与设计

- [产品说明](design/PRODUCT.md)包含设计预览和交互原型。
- [一期实施](design/DSH插件优化实施计划.md)、[模板与 AI 配图复盘](design/DSH桌面模板与生图复盘.md)和[二期实施与验收](design/DSH桌面第二期升级实施计划.md)记录迭代过程。
- [模板选择与确认卡升级方案](design/模板选择与确认卡升级方案.md)包含黑白灰交互样稿、实现落点和 DSH Web 宿主验收记录。

## 技能与贡献入口

运行时从 [SKILL.md](../SKILL.md) 进入，按[工作流](../workflows/index.md)和阶段引用加载规则。[模板库](../templates/README.md)提供目录、元数据和编写约定。开发与提交规范见[贡献指南](../AGENTS.md)。
