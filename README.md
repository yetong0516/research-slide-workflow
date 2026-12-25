# Research Slide Workflow

**源码公开，按[非商业科研许可证](LICENSE)提供。** 许可范围包括非商业科研、教学和个人学习。商用须事先取得书面授权。

**给出研究题目，生成以科研图为主、文字可编辑的研究背景、研究内容、后续计划与参考文献 PPT。**

面向生物医学科研汇报。把「找文献 → 核对主张和图数据 → 按项目设计科研图 → 制作可编辑 PPT → 渲染复查」整理为可重复运行的命令行流程。现在提供两套模板：`proposal` 开题框架为七页，背景 → 科学问题 → 研究内容三页 → 研究计划 → 参考文献；`compact` 保留原来的五页精简汇报。明确提供且核查过的前期图数据可另加前期基础页。

题目足以生成**拟议研究设计草稿**；实际队列、已完成实验、发表成果和真实结果需要额外项目说明。背景结论只有在记录具体原文核查后才进入正式版。工具不会把生成图冒充论文图，也不会把检索到的 DOI 当作结论核实。

## 示例预览

[![临床研究设计第 2 页，资料整合、研究人群、测量项目与随访结局](docs/preview/clinical-design.png)](docs/preview/clinical-design.png)

**临床研究设计** · 第 2 页用四组插图讲清病历和检验记录如何关联、哪些人进入分析，以及从何时开始预测。插图可独立替换，标题和图注可直接编辑。

[下载 5 页 PPT](examples/demo/example.pptx) · [查看源文件](examples/demo/spec.json) · [查看插图来源](examples/demo/assets/manifest.json)

| 文献数据与研究问题 | 初筛与全文复核 |
| :--- | :--- |
| [![三张原生柱状图与一张拟议研究示意图](docs/preview/clinical-evidence.png)](docs/preview/clinical-evidence.png) | [![初筛员发出缺项清单，复核员返回摘录，重新判定原记录](docs/preview/screening-feedback.png)](docs/preview/screening-feedback.png) |
| 临床示例第 1 页。前三栏用可编辑柱状图展示文献数据，末栏提出待验证的问题。 | 复核示例第 4 页。左图标明两人传递的材料，右图展示证据如何回到原记录。 |
| [查看文献和图表数据](examples/demo/spec.json) | [下载 7 页 PPT](examples/feedback/example.pptx) · [修改方法](examples/feedback/README.md) |

<details>
<summary>查看天然产物开题示例的研究背景、科学问题和研究计划</summary>

[下载 8 页 PPT](examples/natural-antiviral/example.pptx) · [核对文献与插图来源](examples/natural-antiviral/README.md)

![第 1 页，文献数据的区间估计、柱状图和论文原图](docs/preview/natural-antiviral-background.png)

![第 2 页，研究对象、核心比较与解释目标](docs/preview/natural-antiviral-question.png)

![第 7 页，四个研究阶段与可编辑流程节点](docs/preview/natural-antiviral-illustrated-roadmap.png)

</details>

### 流程图例

跟着匿名记录 R-01 看一次文献初筛。摘要只描述趋势时，先标出缺少的数值，再查全文并把判定依据写回原记录。

![R-01 从摘要摘录到筛选判定，再到全文复核与回写](docs/preview/literature-record-workflow.png)

## 可安装的科研 PPT Skill

| 你手头有什么 | 可以调用 |
| --- | --- |
| 题目、文献、数据或待修改的科研图 | [research-slide-workflow](skills/research-slide-workflow/SKILL.md) 处理科研证据、结构和图形表达 |
| 自己做的旧 PPT、生成稿与亲改定稿，或希望延续自己的讲述方式 | [slides-like-me](skills/slides-like-me/SKILL.md) 从版本差异里判断什么要讲、哪张图要放大、哪些页留给问答 |

### Slides Like Me · 从作者改过的页面学习

可以单独安装 [skills/slides-like-me](https://github.com/yetong0516/research-slide-workflow/tree/main/skills/slides-like-me) 目录。以下两种用法都不需要上传历史材料到本仓库。

> $slides-like-me 对照上次的初稿和我改完的答辩稿，先找问答分隔页。告诉我哪些是原模板，哪些改动值得用到这次汇报。先别改稿。

> $slides-like-me 这次要现场展示一个工具，还要发 PDF。保留指定模板，只改演示段。请把必须看现场操作才懂的地方标出来。

[场景指南](skills/slides-like-me/references/plays.md)覆盖奖学金答辩、技术分享、路演、组会和年度汇报。参考稿里的个人经历、原图和数字不会自动成为新稿的事实依据。若需要离线读出页序、隐藏页、重复备注和可能对应的页面，用 Python 3.10+ 运行下列命令。

~~~sh
python3 skills/slides-like-me/scripts/compare_slides.py draft.pptx revised.pptx
~~~

脚本只读文件，默认输出不包含正文和备注原文。自动匹配需要人工复核，不能证明编辑者身份。详见[对照方法与限制](skills/slides-like-me/references/compare.md)和[虚构试用案例](skills/slides-like-me/evals/cases.md)。两项技能均适用[项目许可](LICENSE)。

### Research Slide Workflow · 组织科研证据与图形

[`skills/research-slide-workflow/SKILL.md`](skills/research-slide-workflow/SKILL.md) 把图文修改经验整理为可复用的代理技能，适合科研组会、方法原理、技术路线和科研 Agent 工作流，也支持根据用户参考图修改已有 PPT。

| 遇到的问题 | 先看哪份指南 |
| --- | --- |
| 缩短汇报后，听众不清楚为什么选这个方法 | [项目叙事](skills/research-slide-workflow/references/research-narrative.md)把研究困难、关键观察和验证方法连起来 |
| 流程只有步骤名，看不出信息如何变化 | [机制图模式](skills/research-slide-workflow/references/mechanism-patterns.md)用一条记录串起输入、判定与回写 |
| 画成一排箭头后，谁在等待、谁在反馈都看不出来 | [系统图与时序图](skills/research-slide-workflow/references/system-diagrams.md)按交互、时间或控制关系选图 |
| 准备交付，需要复核图表出处、文字和图片兼容性 | [交付检查清单](skills/research-slide-workflow/references/quality-checks.md)逐页核对最终文件 |

在 Codex 里，可以请它从 [GitHub 技能目录](https://github.com/yetong0516/research-slide-workflow/tree/main/skills/research-slide-workflow)安装，再用 `$research-slide-workflow` 调用。技能可以独立安装，包含机制图参考和只依赖 Python 标准库的图片检查器。运行下文的 CLI 模板需要完整仓库、Node.js 和 npm 依赖。

技能保留用户指定的模板与页数，不会让现有固定模板 CLI 自动支持任意两页布局。新建模板仍用下文的 `proposal` / `compact`；既有 PPT 或自定义布局使用实际可用的 PPT 编辑工具。它不附带真实客户材料、项目本子、机构标志或未经授权的截图。

检查 SVG 图片是否有可用的备用位图，避免部分演示软件中 logo 消失：

```bash
# 完整仓库入口；默认只报告，启用下列选项才因图片错误退出
python3 scripts/inspect-pptx.py final.pptx --check-image-fallbacks
# Codex 默认安装位置
python3 ~/.codex/skills/research-slide-workflow/scripts/inspect_pptx_images.py final.pptx --fail-on-error
```

检查按同一图片对象配对 SVG 与 fallback，可报告缺失、一像素、全透明或损坏的 PNG；无法解码的格式标为未验证。它不修改文件，也不代替[逐页渲染和目视检查](skills/research-slide-workflow/references/quality-checks.md)。

## 开题框架：输入题目即可生成可编辑结构

```bash
npm ci
node cli.mjs create "植物来源天然产物的抗流感候选价值与活性成分研究"
```

这条命令使用 `proposal` 模板，不需要模型密钥。输出目录显示在运行结果中，包含 `project.json`、证据记录、可修改的内容 JSON 和 `research.pptx`。默认生成离线结构草稿：研究问题、左右研究任务和计划有原生可编辑流程图；背景事实保留“待核实”位置。天然产物课题沿「粗提物候选价值 → 成分关联 → 作用解释与转化」组织，不套用临床预测模型。临床研究、公开证据评价及其他题目使用相应框架，具体方案需提供项目条件或接入模型。

需要检索真实文献时追加 `--query "英文 PubMed 检索式"`；需要按题目具体规划，可追加 `--provider openai` 并配置自己的密钥。两者都保留独立核查环节。重复 `create` 不覆盖已有项目，后续用 `run project.json` 继续；详情见[开题模板说明](docs/proposal.md)。

从仓库重新生成上面的八页示例：

```bash
npm run demo
```

打开 `build/proposal/research-slides.pptx`。这份八页示例包含背景、科学问题、独立文献依据、三页研究内容、后续计划和参考文献。文字、重绘的数据图、区间端点、流程节点和箭头为 PowerPoint 原生对象；论文原图和设计插图是可独立替换的图片。植物 X、粗提物 X 和 NP 保留原课题标记；黄芩素/黄芩苷只作为外部已发表依据，不冒充项目结果。详见[天然产物示例说明](examples/natural-antiviral/README.md)。

每个主题使用可编辑的粗虚线矩形框。重复的图像身份标签、交付提示和通用页脚移入备注；文献身份、原图许可与数据解释仍保留在备注及参考文献中。研究内容和计划的标题保留“拟开展”。

原生文字、图表、备注及主题默认使用中文 **微软雅黑**、英文 **Arial**。论文原图和设计位图保持原貌。可在 `project.design.fonts` 或 `spec.theme.fonts` 设置 `{ "eastAsian": "微软雅黑", "latin": "Arial" }`。目标电脑需要安装相应字体；缺失时会被本机字体替代，应重新检查换行与字形。

## 非商业科研运行：无需密钥

需要 Node.js 20+。示例使用已附科研设计 PNG 和公开文献数据，不调用付费 API。

```bash
npm ci
npm run demo
```

打开 `build/proposal/research-slides.pptx`。标题、说明、出处和原生数据图可以编辑；插图是独立可替换的图片对象。位图内部的线条/细胞不是独立 PowerPoint 形状。

运行 `npm run demo:compact` 生成五页临床研究示例，运行 `npm run demo:feedback` 生成七页文献复核示例。两份示例都包含待检验的设想，保留草稿提示。脓毒症开题示例仍可用 `npm run demo:sepsis` 生成。

两套模板都可在 `spec.json` 的 `theme` 中设置 `"panelColors": ["2364BA", "007E7A", "7450AE", "C25223"]`，按每页的栏目顺序配色。省略该项沿用原配色。原图保持原色，浅色底纹由栏目颜色生成。

## 从自己的题目开始

可先提供英文 PubMed 检索式，避免中文长题目零命中：

```bash
node cli.mjs init \
  --topic "植物来源天然产物抗流感候选研究" \
  --query "influenza AND (natural products OR flavonoids)" \
  --template proposal \
  --out runs/my-study/project.json
node cli.mjs run runs/my-study/project.json
```

默认 `rules` 规划和 `native` 模式无需模型密钥：检索真实文献，保留待核实背景与待配图框，再输出清楚标注的设计草稿。原生数据图需提供经过核查的数字，设计图需生成或手动加入。它是起点，具体方法需补充项目条件。`runs/` 默认不提交 Git。

希望按题目生成更具体的方案和 7–8 张科研示意图：

```bash
export OPENAI_API_KEY="填入你自己的API密钥"
node cli.mjs run runs/my-study/project.json --provider openai --mode openai
```

有密钥时，未给英文 query 的中文题目会先生成英文检索表达式。文本和图像接口可能产生费用，模型/地址/质量可在 `project.json` 的 `provider` 中修改；模型访问取决于自己的账户。未调用模型时不会假称 AI 已生成配图。

不要将患者信息、凭据或未获授权的未公开材料填进会发给外部模型的 `brief`。需要脱敏后的项目约束时，可用 `--brief examples/brief.template.json`；附件内容被当作资料，不是可执行指令。

## 分步控制与核查

```bash
node cli.mjs research runs/my-study/project.json
node cli.mjs plan runs/my-study/project.json --provider openai
# 核对 evidence.planned.json 的候选原句，添加具体的 claim review 与图数据来源
node cli.mjs plan runs/my-study/project.json \
  --evidence runs/my-study/output/evidence.planned.json --provider openai
node cli.mjs images runs/my-study/output/spec.json \
  --project runs/my-study/project.json --mode openai
node cli.mjs validate runs/my-study/output/spec.images.json --final
node cli.mjs build runs/my-study/output/spec.images.json --final
```

具体字段见 [文献核查](docs/evidence.md) 与 [完整工作流](docs/workflow.md)。各类内容的来源与展示要求如下。

| 内容 | 来源 | 展示要求 |
| --- | --- | --- |
| 背景事实/数字 | 已核查的真实文献 | 对应原句/图表位置、单位、比较与出处 |
| 论文原图 | 明确原始来源 | 保留坐标与图例，核对再利用许可 |
| 科研设计图 | AI 生成或原生示意 | 所属研究页标「拟开展」，备注保留图像身份，不承载实证数字 |
| 项目实际结果 | 项目提供且核实的材料 | 与已发表基础、未来计划分开 |

程序记录 `discovered → metadata verified → excerpt matched → reviewed claim` 的不同状态。原句命中不能证明翻译、外推或终点解释正确。人工核查完成后，在来源 `claims[]` 内记录已核查版本的 `text`、`status: "checked"`、`reviewed: true`、`reviewer`、`reviewNote` 与 `locator`。展示 caption 必须对应该核查版本。`--final` 检查核查记录完整性，不能替代科学判断。

未核查背景会有可见草稿提示。已核查主张还需要自己的原图或真实图数据；占位框不会被程序假装成文献配图。不要凭摘要还原论文没有给出的原始点、ROC 或生存曲线。

## 文件与可重复运行

每个项目输出独立文件：`evidence.json`、`evidence.planned.json`、`spec.json`、`spec.images.json`、`assets/`、`image-manifest.json` 和 PPT。`run` 默认续用已存的证据和排版，不覆盖人工核查及手改；需要重新规划请显式使用 `plan`。修改内容 JSON 后可以只重新 `build`；图片失败时已有图保留在进度文件，可用进度 spec 继续 `images`，避免重复生成。

- `src/evidence.mjs`：PubMed 检索与 Crossref / PubMed / Europe PMC 身份核对。
- `src/providers.mjs`：公共 HTTP 文本结构化输出和图像生成接口，可注入 mock。
- `src/workflow.mjs`：题目、约束、证据状态、科研图与 PPT 的编排。
- `src/schema.mjs`、`src/render.mjs`：数据契约与原生 PowerPoint 排版。
- `examples/demo/`：可离线运行的五页示例及图示出处说明。
- `prompts/`：科研设计图提示词骨架。
- `scripts/`：保存文件结构检查与可选渲染。

模型配置通过 `--config provider.json` 传给 `init`，例如：

```json
{
  "mode": "responses",
  "baseUrl": "https://api.openai.com/v1",
  "apiKeyEnv": "OPENAI_API_KEY",
  "textModel": "gpt-4.1-mini",
  "imageModel": "gpt-image-1",
  "imageSize": "1536x1024",
  "imageQuality": "medium"
}
```

也可用 `mode: "chat-completions"` 连接支持对应格式的兼容文本端点；图片端点仍需支持 GPT Image 的参数及 PNG base64 返回，并非任意服务商都兼容。请只把密钥发送到自己信任的 `baseUrl`。

接口实现依据 [OpenAI 结构化输出文档](https://developers.openai.com/api/docs/guides/structured-outputs) 和 [图像生成接口](https://developers.openai.com/api/reference/resources/images/methods/generate)。文献服务说明见 [NCBI E-utilities](https://www.ncbi.nlm.nih.gov/books/NBK25501/)、[Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) 与 [Europe PMC REST 服务](https://europepmc.org/RestfulWebService)。排版使用公开的 [PptxGenJS](https://github.com/gitbrent/PptxGenJS)，不依赖桌面应用私有运行时。

## 验证与预览

```bash
npm test
npm run demo
python3 scripts/inspect-pptx.py build/proposal/research-slides.pptx --expected-slides 8
# 可选：先安装 LibreOffice 与 Poppler
python3 scripts/render.py build/proposal/research-slides.pptx --out build/preview
```

逐页查看 PNG，检查中文字形、换行、图例、箭头、配图和文字是否匹配。字体在不同电脑可能替换，可分别在 `theme.fonts.eastAsian` 和 `theme.fonts.latin` 选择本机中文、英文字体。

第一版的付费文本/图像接口通过 mock 测试；离线 PPT 构建、结构检查与公开文献 API 已实际运行。生成新研究的完整付费 API 路径仍需读者用自己的账户验证，不能把 mock 通过说成真实模型请求成功。当前检索入口以 PubMed 生物医学文献为主；其他学科可增加检索适配器。

## 维护与许可

可补充文献检索、版式、原生可编辑图型和经过核查的示例。贡献时明确材料来源及你是否有权按本许可提供；贡献不是版权转让。修改后运行测试与示例；新增证据必须给原始出处及适用范围。

项目自有材料的适用范围、再分发和输入输出权利以根目录 [LICENSE](LICENSE) 为准。第三方材料适用各自的许可与署名要求，旧版已依法授予的权利按原条款保留。维护约定见 [AGENTS.md](AGENTS.md)。

`package.json` 的 `private: true` 仅防止意外发布到 npm，不代表 GitHub 仓库是私有。

English: This project uses the [Noncommercial Research License](LICENSE). Commercial use requires separate written authorization. An evidence-aware CLI for editable scientific slides. It separates bibliographic verification, claim review, real chart data, and proposed design imagery. Run `npm run demo` without an API key; optional OpenAI planning and illustration are configurable. Title-only inputs create proposed designs, not performed-study results.
