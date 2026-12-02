# PPT Master DSH

在 DeepSeek Harness 对话里把简报做成可编辑的 PowerPoint。先选模板、预览整稿风格，再逐页检查内容、指定要改的页。审阅可以保存为草稿，回来继续；确认整稿后即可导出 `.pptx`。

自由设计提供 18 种整稿风格。第二步点击样张即可查看封面与正文示意，并将样张配色用于整稿。选择「保留方案配色」可以沿用当前方案的颜色，预览会同步更新。已安装模板或已明确指定配色的方案会保留各自的配色。启用 AI 配图时，配图默认跟随风格，也可单独选择渲染方式。

在 **插件 → 添加插件** 中输入 `ppt-master-dsh` 并启用。准备好 Python 3.12，然后在新会话中输入 `/ppt-master-dsh` 并请求初始化。插件随包提供技能、通用模板和导出引擎。

![五页产品评审稿在 DSH 中的逐页审阅卡片](https://raw.githubusercontent.com/JasonYZzz/ppt-master-dsh/v0.2.2/host/dsh/screenshots/slide-review.png)

[下载五页示例《Kimi Slides 产品设计拆解》](https://github.com/JasonYZzz/ppt-master-dsh/releases/download/v0.2.1/first-deck.pptx) · [查看配套简报](https://github.com/JasonYZzz/ppt-master-dsh/blob/main/examples/first-deck.md)

## English

Turn a brief into an editable PowerPoint deck inside DeepSeek Harness. Choose from 18 slide styles, preview the cover and content pages in sample or direction colors, request changes to individual slides, and save a draft to resume before exporting. Install `ppt-master-dsh` from **Plugins → Add plugin**, enable it, then run `/ppt-master-dsh` and ask it to initialize with Python 3.12.

[Installation and development](https://github.com/JasonYZzz/ppt-master-dsh/blob/main/docs/dsh/installation.md) · [Host protocol](https://github.com/JasonYZzz/ppt-master-dsh/blob/main/docs/dsh/host-contract.md)
