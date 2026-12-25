# 摘要缺少数值时，查全文能减少误排吗？

本例沿用[文献筛选图](../../docs/preview/literature-record-workflow.png)中的匿名记录 R-01。筛选条件要求模型和基线有可比较的数值，摘要却只描述变化趋势。全文的结果表可能包含遗漏的数值，这是需要检验的假设。

[下载可编辑 PPT](example.pptx) · [查看生成文件所用的 JSON](spec.json)

## 在仓库根目录运行

```bash
npm ci
npm run demo:feedback
```

打开 `build/feedback/research-slides.pptx`。七页示例使用现有的 `proposal` 模板，全程离线。前三个背景栏是示例设定，没有经过文献核查，因此会显示三条警告和 `publishable: false`。`--final` 会阻止把这份草稿当成已核实的汇报。

第 1–2 页提出问题。第 3–4 页展示如何区分“全文未报告”和“尚未取得全文”。第 5 页比较误排和额外工作量。第 6–7 页列出拟开展的工作及示例来源。

## 把请求和返回画清楚

![文献初筛与全文复核的双向交接和重新判定](../../docs/preview/screening-feedback.png)

在 [spec.json](spec.json) 的第 4 页，左图有两个角色，右图跟踪同一条记录。要改成自己的场景，先找 `slides[3].cards[0].visual`，把节点名换成真实角色，再改两条箭头上的短标签。

```json
{
  "type": "diagram",
  "role": "design",
  "direction": "horizontal",
  "nodes": [
    {"id": "1", "label": "初筛员"},
    {"id": "2", "label": "复核员"}
  ],
  "edges": [
    {"from": "1", "to": "2", "label": "缺项清单"},
    {"from": "2", "to": "1", "label": "原文摘录"}
  ]
}
```

- 用 `from` 和 `to` 指定方向。两个横排节点之间，每个方向可以加一条带 `label` 的箭头。标签限单行 1–6 个字符，长说明放在图注里。
- 纵排或多节点图省略箭头标签。右图中，节点 3 回到节点 1 重新判断，已有充分依据的记录可从节点 1 直接到达节点 4。全文不可得时保持待复核。
- 线长表示布局，不代表等待时间。要比较响应延迟，请参考[系统图与时序图](../../skills/research-slide-workflow/references/system-diagrams.md)。

将改过的完整文件另存为 `runs/screening/spec.json`，然后重新构建。

```bash
node cli.mjs validate runs/screening/spec.json
node cli.mjs build runs/screening/spec.json --out runs/screening/research.pptx
```

## 回到原问题检查方案

甲在摘要缺少数值时直接排除，乙补查全文。两者使用同一批记录、相同的纳入条件，独立评审者不看甲乙的决定。统计各自误排的合格文献数、额外查阅的全文数和未决数。若乙只把被排除的记录转为待复核，就不能据此声称找回了合格文献。

示例只说明[如何组织项目叙事](../../skills/research-slide-workflow/references/research-narrative.md)。第 7 页列出示例与制图依据，不含效果数据。使用与再分发遵循仓库的[非商业科研许可证](../../LICENSE)。
