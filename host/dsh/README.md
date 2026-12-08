# PPT Master DSH

在 DeepSeek Harness 对话里把简报做成可编辑的 PowerPoint。先选模板、预览整稿风格，再逐页检查内容、指定要改的页。审阅可以保存为草稿，回来继续；确认整稿后即可导出 `.pptx`。

第一轮可以浏览项目海报、按主题搜索模板，打开详情查看原始封面。第二轮以扇形展示三套方案的内置风格封面。点击中央封面可放大，从「全部风格」可选用 18 种预设。切换方案后恢复新方案的默认风格。选择「保留方案配色」后，整稿沿用方案颜色，样张始终显示原图。

在 **插件 → 添加插件** 中输入 `ppt-master-dsh` 并启用。准备好 Python 3.12，然后在新会话中输入 `/ppt-master-dsh` 并请求初始化。插件随包提供技能、通用模板和导出引擎。

![五页产品评审稿在 DSH 中的逐页审阅卡片](https://raw.githubusercontent.com/JasonYZzz/ppt-master-dsh/v0.2.4/host/dsh/screenshots/slide-review.png)

[下载五页示例《Kimi Slides 产品设计拆解》](https://github.com/JasonYZzz/ppt-master-dsh/releases/download/v0.2.1/first-deck.pptx) · [查看配套简报](https://github.com/JasonYZzz/ppt-master-dsh/blob/main/examples/first-deck.md)

## English

Turn a brief into an editable PowerPoint deck inside DeepSeek Harness. Choose from 18 slide styles, inspect the original presets and choose a production palette, request changes to individual slides, and save a draft to resume before exporting. Install `ppt-master-dsh` from **Plugins → Add plugin**, enable it, then run `/ppt-master-dsh` and ask it to initialize with Python 3.12.

[Installation and development](https://github.com/JasonYZzz/ppt-master-dsh/blob/main/docs/dsh/installation.md) · [Host protocol](https://github.com/JasonYZzz/ppt-master-dsh/blob/main/docs/dsh/host-contract.md)
