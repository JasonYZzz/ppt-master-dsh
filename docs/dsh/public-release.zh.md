# PPT Master DSH 个人开源与发布方案

建议继续维护个人 GitHub 仓库 `JasonYZzz/ppt-master-dsh`，由个人 npm 账号发布公共包 `ppt-master-dsh`。首个面向公众的完整版本建议为 `0.2.1`。GitHub 保存源代码、版本说明和下载附件，npm 提供 DSH 的包名安装入口，社区索引负责让用户在 DSH 的「发现」里找到它。这条路径无需成立公司或 GitHub Organization，也无需 `@dongbi-ai` 的 npm 发布权限。 [项目仓库](https://github.com/JasonYZzz/ppt-master-dsh) · [npm 无 scope 公共包发布指南](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/)

首发应做到 **用户从 DSH 插件页安装后，按提示完成 Python 初始化，输入 `/ppt-master-dsh`，可以选模板、逐页审阅并导出可编辑的 PowerPoint**。

## 0.2.1 发布记录

GitHub Release 已公开，插件安装包和五页示例《Kimi Slides 产品设计拆解》均可直接下载。首页封面来自发布附件的第一页。快速开始包含配套简报和提示词。社区索引已部署，插件名为 `ppt-master-dsh`。下文保留首发方案和验收步骤。 [安装包与样稿](https://github.com/JasonYZzz/ppt-master-dsh/releases/tag/v0.2.1) · [配套简报](../../examples/first-deck.md) · [在线插件索引](https://jasonyzzz.github.io/ppt-master-dsh/index.json)

## 1. 个人账号的发布选择

| 路径 | 用户怎么安装 | 项目怎么用 |
| --- | --- | --- |
| 个人 GitHub 仓库 | DSH 从 Git 地址安装，或从 Release 下载已构建的插件 `.tgz` | 适合现在试用和保留固定版本的备用入口 |
| 个人 npm 账号发布 `ppt-master-dsh` | 在 DSH「添加插件」输入 `ppt-master-dsh` | **推荐作为公开首发入口**，包名与仓库一致 |
| 个人 npm 账号发布 `@你的npm用户名/ppt-master-dsh` | 在 DSH「添加插件」输入完整包名 | 首选包名被占用，或希望公开标明个人命名空间时采用 |

npm 带 `@` 的 scope 既可以属于个人，也可以属于组织。个人 scope 由你的 **npm 用户名**决定，GitHub 用户名可以不同。如果个人 npm 用户名是 `jasonyzzz`，才使用 `@jasonyzzz/ppt-master-dsh`。截至 2026 年 12 月 1 日，`ppt-master-dsh` 和 `@jasonyzzz/ppt-master-dsh` 在公开 npm 注册表中均未查到可见条目。发布当天再查一次，实际能否注册由 npm 确认。 [npm scope 说明](https://docs.npmjs.com/about-scopes/) · [npm 包名指南](https://docs.npmjs.com/package-name-guidelines/)

### 其他个人开源项目怎么做

- `sugarforever/dsh-lark` 用个人 GitHub 仓库维护源码，由个人 scope 发布 `@sugarforever/dsh-lark`。其仓库记录了从本地首发到 GitHub Actions 自动发布的步骤。 [DSH 飞书插件](https://github.com/sugarforever/dsh-lark#版本与发布)
- `Nagi-ovo/dsh-visualize` 提供公开 GitHub 源码和 `@nagi-ovo/dsh-visualize` npm 安装方式，功能也是在 DSH 对话内展示互动卡片。 [DSH Visualize](https://github.com/Nagi-ovo/dsh-visualize)
- `sindresorhus/ora` 由个人 GitHub 账号维护，用户通过无 scope 的 `ora` 包名安装。PPT Master DSH 可以沿用这种仓库名与安装名一致的方式。 [ora](https://github.com/sindresorhus/ora#install)

## 2. 当前可用的 GitHub 安装方式

项目已经公开。本机用 DSH `0.2.2-rc.5` 在隔离的 Web profile 验证了以下提交的 GitHub 插件安装和启用。当前版本仍需从同一提交安装技能和 Python 依赖。测试中的 `.tgz` 约 58 KB，只包含插件层。 [当前包清单](../../host/dsh/package.json) · [旧版安装说明](installation.md#install)

以下命令供 macOS 上的 Web profile 试用。先准备 DSH CLI 和 Python 3.12，并确认 `~/.dsh/skills/ppt-master-dsh` 没有现有安装。如果已有旧技能，先参照第 6 节迁移。

```bash
PPT_DSH_REV=3d64d8f77bebba5c20b0cff61198be8fc2dc2334
PPT_DSH_SKILL="$HOME/.dsh/skills/ppt-master-dsh"
mkdir -p "$HOME/.dsh/skills"
git clone https://github.com/JasonYZzz/ppt-master-dsh.git "$PPT_DSH_SKILL"
git -C "$PPT_DSH_SKILL" checkout --detach "$PPT_DSH_REV"
python3.12 -m venv "$PPT_DSH_SKILL/.venv"
"$PPT_DSH_SKILL/.venv/bin/python" -m pip install -r "$PPT_DSH_SKILL/requirements.txt"
dsh plugin --profile web add "github:JasonYZzz/ppt-master-dsh#${PPT_DSH_REV}&path:/host/dsh"
```

启动或重启 `dsh web`，并按安装文档检查当前 preset 的工具权限。Desktop 使用自己的 profile，现有版本的安装方式见 [Desktop 步骤](installation.md#install)。市场上可以使用指向固定 Git commit 和 `host/dsh` 子目录的来源。发行后也可以给用户一个 GitHub Release 的插件 `.tgz` 下载链接。Release 自动生成的 **Source code** 压缩包用于下载源码，插件 `.tgz` 是单独构建并上传的安装附件。 [DSH 插件安装来源](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-plugin-manager/README.zh.md) · [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)

## 3. 首个公共包怎么做

### 统一公开包名

- 将 `host/dsh/package.json` 的 `name`、锁文件中的根包名、`cordis.patch.yml` 的 `name`、`build.mjs` 浏览器注册 ID 和测试夹具统一为选定的公开 npm 包名。更新面向用户的安装说明与现行运行文档，保留历史记录中的旧名。重建并提交 `host/dsh/client.js`。 [插件清单](../../host/dsh/package.json) · [客户端构建](../../host/dsh/build.mjs) · [Cordis 补丁](../../host/dsh/cordis.patch.yml)
- Cordis 插件 ID 和技能名继续用 `ppt-master-dsh`，保留 `ppt_master_dsh_confirm`、`ppt_master_dsh_preview`、`ppt_master_dsh_surface_status` 工具名以及项目和回执格式。这样已有技能调用和项目能按原入口迁移。 [宿主协议](host-contract.md)
- 在 npm 清单加入 `license: MIT`、`repository`（包含 `directory: host/dsh`）、`homepage`、`bugs`、`keywords`，保留 `dsh.bundle`、客户端声明、`exports` 和经实测的 `engines.dsh`。把 `0.2.1`、Git tag `v0.2.1` 和索引版本对齐。

### 用同一提交打包插件和技能

延续现有仓库结构，在打包时从选定提交生成临时发布目录。包内放入构建好的宿主和客户端文件，以及 `SKILL.md`、工作流、引用文档、Python 脚本、模板、封面和依赖清单。从实际 `.tgz` 检查技能入口、桥接脚本、版权文件和模板索引引用的文件都存在。

插件启用后通过 DSH 的技能提供机制公开 `/ppt-master-dsh`，由桥接层定位同版本脚本。首次使用时检查 Python 和核心依赖。缺失时给出可重试的初始化入口，经用户触发在可写的用户目录创建虚拟环境和安装依赖。技能里的命令和插件桥接需要选到同一个解释器。更新时优先复用经检查可用的环境，初始化失败时报告缺少的解释器、依赖或网络来源。首发使用已测过的 Python 3.12 路径，其他版本和平台以验证结果为准。 [DSH 技能机制](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/skills.md) · [当前运行时定位](../../host/dsh/lib/locate.js)

基础体验使用已有 DSH 模型，示例关闭可选 AI 配图。PDF 转换、旁白和各生图提供方各自写明所需依赖与配置。首版以 macOS Desktop 和本地 Web 为目标，Windows 以及远程部署完成实测后再扩充支持矩阵。 [Python 依赖表](../../requirements.txt) · [现有平台说明](installation.md#install)

### 核对分发内容

- 保留 Hugo He 的上游署名、原始 `LICENSE`、`SPONSORS.md`、`SPONSORS_CN.md` 和第三方声明。上述文件属于技能完整性检查的输入。README 说明本项目基于 PPT Master 并由独立维护者提供 DSH 集成。 [上游项目](https://github.com/hugohe3/ppt-master) · [完整性检查](../../scripts/attribution_guard.py)
- 发布前确认 DSH 增量代码及其素材有权公开分发。尤其检查可能来自内部项目的内容、品牌模板、Logo、字体和样稿。对来源未确认的素材，先用原创通用模板和虚构数据做首发演示。 [图标声明](../../templates/icons/THIRD_PARTY_NOTICES.md) · [音效声明](../../templates/sounds/THIRD_PARTY_NOTICES.md)
- 对 Git 历史和实际发布包做凭据与私有内容扫描。构建清单排除真实 `.env`、项目文件、运行缓存、模型日志和私有模板，保留需要的 `.env.example`。Python 依赖由用户环境安装。若后续把第三方依赖二进制一起分发，再核对各自的许可。 [忽略规则](../../.gitignore) · [Python 依赖许可说明](../../requirements.txt)

## 4. GitHub 和 npm 怎么发

1. 在个人 GitHub 账号启用双因素认证，确认有现有仓库的维护权限。注册或登录个人 npm 账号，验证邮箱并启用双因素认证。用 `npm whoami` 确认当前发布身份。 [npm 双因素认证](https://docs.npmjs.com/configuring-two-factor-authentication/)
2. 在发布分支完成第 3 节的包名和打包改动，运行 `tools/regression.sh` 及浏览器检查。对打包目录运行 `npm pack --dry-run`，再生成实际 `.tgz`。第 7 节的安装、导出和迁移验证均使用这个待发布包。
3. 把验证通过的提交推送到 GitHub，创建 `v0.2.1` tag 和 Release 草稿，上传同一份 `.tgz` 与示例 `.pptx`。版本说明写清用户能做什么、运行环境、安装、旧版迁移和已知限制。 [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)
4. 用个人 npm 账号交互式首发。以下命令适用于选用 `ppt-master-dsh` 且已经生成并验收该路径下安装包的情况。使用个人 scope 时，发行物文件名和最后一条查询命令按实际包名调整，仍使用 `--access public`。 [无 scope 发布](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/) · [个人 scope 发布](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/)

   ```bash
   npm login --registry=https://registry.npmjs.org
   npm whoami --registry=https://registry.npmjs.org
   npm view ppt-master-dsh version --registry=https://registry.npmjs.org
   npm publish ./dist/ppt-master-dsh-0.2.1.tgz --access public --registry=https://registry.npmjs.org
   npm view ppt-master-dsh@0.2.1 version dist.integrity --registry=https://registry.npmjs.org
   ```

   首发前的查询如果是 `404`，表示公开注册表没有可见版本。若已有其他维护者的同名包，选自己的个人 scope 并重新执行打包与验证。`npm publish` 由维护者在通过发布前验收后执行。

5. 确认通过公开 npm 地址安装成功，再公开 Release 和 README 的安装入口。默认 npm 源已经可用时可以直接安装，镜像仍在同步时在 DSH 安装对话框选择官方 npm 源。 [DSH 添加插件说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-plugin-manager/README.zh.md)

发布后的用户入口为 **DSH → 插件 → 添加插件**，填写 `ppt-master-dsh`。用于复现问题的 Web 安装命令可以固定版本。

```bash
dsh plugin --profile web add ppt-master-dsh@0.2.1
```

首发后在 npm 包的 Settings 中绑定 GitHub Actions Trusted Publishing，填写 `JasonYZzz`、`ppt-master-dsh` 和实际工作流文件名。在发布工作流中配置 `id-token: write`。如果流程直接运行 `npm publish`，在可信发布配置中明确启用这个操作。CI 检查 tag 与包版本一致，将同一个已测试的 `.tgz` 发布到 npm 并作为 GitHub Release 附件。 [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)

## 5. 怎么进入 DSH 插件市场

### 进入官网链接的社区目录

在 GitHub 仓库首页打开 **About → Topics**，加入 `dsh-plugin`，再按项目内容补充 `deepseek-harness`、`powerpoint`、`pptx` 和 `presentations`。DeepSeek Harness 官网的「社区插件」链接指向 `dsh-plugin` Topic。首发通过后，还可以在社区目录提交仓库 URL，把安装截图、源码和 npm 版本一并提供给维护者。 [DeepSeek Harness 官网](https://deepseek.com/harness/) · [官方贡献说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/CONTRIBUTING.zh.md) · [社区目录提交入口](https://dshmarketplace.dev/submit)

### 在 DSH 的「发现」里一键安装

按 DSH 当前文档，「发现」由实验性「自定义插件索引」提供，默认索引源为空。用户启用后，可在「插件 → 发现 → 添加索引源」添加已收录本项目的社区索引。需要自己控制展示和更新时间时，用个人账号的 GitHub Pages 托管 `index.json`，地址可以是 `https://jasonyzzz.github.io/ppt-master-dsh/index.json`。这个地址在 Pages 配置完成且部署成功后才可用。 [DSH 索引规范](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.zh.md) · [个人 GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

下面是 npm 发布后的索引示例，`publishTimestamp` 以实际发布日期的 Unix 秒替换，`engines.dsh` 与发布包保持一致。GitHub-only 试用期也可把 `source` 改为 Git 来源，填写公开仓库 URL、完整 40 位 commit 和 `host/dsh` 目录。

```json
{
  "format": 1,
  "title": { "en": "PPT Master DSH", "zh": "PPT Master DSH" },
  "plugins": [
    {
      "name": "ppt-master-dsh",
      "title": "PPT Master DSH",
      "description": {
        "en": "Create, review, and export editable PowerPoint decks inside DeepSeek Harness.",
        "zh": "在 DeepSeek Harness 对话里制作、审阅和导出可编辑的 PowerPoint。"
      },
      "author": "JasonYZzz",
      "homepage": "https://github.com/JasonYZzz/ppt-master-dsh",
      "repository": {
        "url": "https://github.com/JasonYZzz/ppt-master-dsh",
        "directory": "host/dsh"
      },
      "versions": [
        {
          "version": "0.2.1",
          "publishTimestamp": 1796083200,
          "source": { "type": "npm" },
          "engines": { "dsh": ">=0.2.2-rc.0 <0.3.0" }
        }
      ]
    }
  ]
}
```

部署后，用干净 profile 添加索引，搜索插件，检查推荐版本和安装来源，再从卡片确认安装。DSH 的「官方」插件区域由宿主提供。公开 npm 包和社区索引共同满足社区插件的发现与安装需求。 [DSH 发现与安装流程](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.zh.md#browse-and-install)

## 6. 迁移已有安装和版本维护

旧版 `@dongbi-ai/ppt-master-dsh` 和公开包共用 Cordis ID 与工具名，同一 profile 只启用一个。先记录旧包版本、技能位置和 profile 配置。通过 DSH 插件管理页停用或移除旧包，核对手工 patch 的包名，再安装新版并验证能打开已有项目。版本回退时成套恢复旧插件和技能，保留项目、草稿、回执以及已经导出的 PPTX。若旧项目的模板回执使用迁移前的技能目录，按 README 中的方式配置 `.runtime/previous-template-root.txt`。 [项目迁移说明](../../README.md#迁移已有项目)

后续版本保持 npm 包名固定。每次新版本保留对应的 Git tag、`.tgz` 和变更说明。发现首发问题时优先发修复版本并更新索引推荐版本，同时在说明中标明可回退的版本。打算引入第二位维护者时，可以在 GitHub 添加协作者，再按 npm 的包所有者管理授予发布权限。 [npm 包所有者管理](https://docs.npmjs.com/cli/v11/commands/npm-owner/)

## 7. 发布验收清单

- [ ] 确认真实 npm 账号和最终包名。GitHub 标签、npm 包版本、安装命令和索引一致。
- [ ] CI 运行现有 Python、Node 和浏览器回归，生成的 `client.js` 与仓库提交一致，已核过发布包与素材来源。 [回归入口](../../tools/regression.sh)
- [ ] 在全新 macOS Desktop 与本地 Web profile 安装实际 `.tgz`，无预先克隆技能库。测试 Python 已就绪和缺少依赖两种情况，能按提示完成初始化。
- [ ] `/ppt-master-dsh` 可被发现，确认卡、模板封面和逐页审阅可用。保存并恢复一次草稿，批准后导出 `.pptx`，再用 Microsoft PowerPoint 编辑标题和一个原生形状。
- [ ] 用一个已有项目验证旧包迁移，能恢复旧版本，未完成项目和已交付文件保留。
- [ ] 从公网安装 npm 精确版本，从 DSH「发现」按索引安装，再核对 README、Release 资产与下载链接。

已有基线是 **1,368 项 Python 测试、64 项 Node 测试、250 项浏览器检查通过**，以及旧包从 GitHub 和本地 `.tgz` 安装到干净 Web profile 成功。上面清单用于验证新的公开包，尤其是新装 Desktop、独立技能初始化和 PowerPoint 手动编辑。 [桌面验收记录](../design/DSH桌面第二期升级实施计划.md)

## 8. 开源首页和首发传播

首页先讲产品能做什么，建议用「在 DeepSeek Harness 对话里选模板、逐页改稿，最后导出可编辑的 PowerPoint。」随后放 30 秒实机演示、一个可下载的可编辑样稿、安装入口和兼容版本。演示用公开素材或虚构数据，给读者提供可复用的输入文档与示例提示。中文快速开始优先，英文版本覆盖简介、安装、示例和故障反馈。

首发至少保留一个安装失败的反馈入口。Issue 模板让用户填 DSH 版本、操作系统、插件版本、安装来源、最短复现步骤和已脱敏的错误。项目概览写清上游署名和独立维护身份。Release 稳定后带演示与样稿到 DSH Discussions，邀请第一批用户试用。首轮优先跟踪实际收到的安装失败和首次导出问题，后续再用 npm 下载量与 GitHub Stars 观察传播。 [PPT Master 示例项目](https://hugohe3.github.io/ppt-master-examples/) · [DSH Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions)
