import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { inflateRawSync } from 'node:zlib';
import { renderPresentation } from '../src/render.mjs';

// Read the saved OOXML using Node's ZIP primitives, without an Office installation.
function zipEntries(buffer) {
  let end = buffer.length-22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end--;
  assert.ok(end >= 0, 'PPTX has a ZIP directory');
  const result = new Map();
  let cursor = buffer.readUInt32LE(end+16);
  for (let i = 0; i < buffer.readUInt16LE(end+10); i++) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50);
    const method = buffer.readUInt16LE(cursor+10), size = buffer.readUInt32LE(cursor+20);
    const nameLength = buffer.readUInt16LE(cursor+28);
    const name = buffer.subarray(cursor+46, cursor+46+nameLength).toString();
    const local = buffer.readUInt32LE(cursor+42);
    const start = local+30+buffer.readUInt16LE(local+26)+buffer.readUInt16LE(local+28);
    const data = buffer.subarray(start, start+size);
    result.set(name, method === 8 ? inflateRawSync(data).toString() : data.toString());
    cursor += 46+nameLength+buffer.readUInt16LE(cursor+30)+buffer.readUInt16LE(cursor+32);
  }
  return result;
}

const visibleText = xml => [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map(match => match[1]).join('\n');
const topicFrames = xml => [...xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)]
  .map(match => match[0]).filter(shape => /name="topic-frame-/.test(shape));
const redundantLabels = ['AI设计示意', '拟议研究设计示意', '据文献数据重绘', '交付：',
  'Research and plans are proposed', '研究与计划为拟议设计', 'Design schematic'];

function assertCleanVisibleText(xml) {
  const text = visibleText(xml);
  for (const label of redundantLabels) assert.ok(!text.includes(label), `unnecessary label is absent: ${label}`);
}

function card(id, direction = 'horizontal', count = 3) {
  const nodes = Array.from({length: count}, (_, i) => ({id: `${id}-node-${i}`, label: `拟议节点${i+1}`}));
  return {id, heading: `任务${id}`, caption: '拟比较预先定义的信息与结局',
    statementType: 'proposed', deliverable: '预先定义的分析方案',
    visual: {type: 'diagram', role: 'design', direction, nodes,
      edges: nodes.slice(1).map((node, i) => ({from: nodes[i].id, to: node.id}))}};
}

function proposal() {
  return {schemaVersion: 1, template: 'proposal', title: '完整研究题目保留在备注中',
    topic: '公开资料与预先定义结局的拟议关联评价', language: 'zh', references: [], slides: [
      {id: 'background', kind: 'background', layout: 'chain', title: '较长背景内容标题',
        cards: Array.from({length: 4}, (_, i) => card(`b${i}`, 'vertical'))},
      {id: 'question', kind: 'question', layout: 'question', title: '较长科学问题标题',
        mainQuestion: '候选信息能否回答预先定义的研究问题？',
        cards: Array.from({length: 3}, (_, i) => card(`q${i}`))},
      ...Array.from({length: 3}, (_, i) => ({id: `research-${i}`, kind: 'research', layout: 'split',
        title: `较长研究内容标题${i}`, cards: [card(`r${i}a`), card(`r${i}b`, 'vertical', 5)]})),
      {id: 'plan', kind: 'plan', layout: 'roadmap', title: '较长研究计划标题',
        cards: Array.from({length: 4}, (_, i) => card(`p${i}`, 'vertical'))},
      {id: 'references', kind: 'references', title: '参考文献'},
    ]};
}

test('proposal deck saves separate native topic frames, readable diagrams and detailed notes without redundant labels', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'proposal-render-'));
  try {
    const spec = proposal();
    // Exercise a nonadjacent route as well as the ordinary chain connectors.
    const visual = spec.slides[2].cards[0].visual;
    visual.edges.push({from: visual.nodes[0].id, to: visual.nodes[2].id});
    const output = await renderPresentation(spec, {baseDir: dir, outputPath: path.join(dir, 'deck.pptx')});
    assert.equal(output.slideCount, 7);
    assert.deepEqual(output.warnings, []);
    const entries = zipEntries(await fs.readFile(output.outputPath));
    const slides = [...entries].filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    assert.equal(slides.length, 7);
    assert.equal([...entries.keys()].filter(name => /^ppt\/media\/.+[^/]$/.test(name)).length, 0);
    const background = entries.get('ppt/slides/slide1.xml');
    for (const stage of ['研究背景', '问题', '现状', '对策', '目标']) assert.ok(background.includes(stage));
    assert.ok(!background.includes('较长背景内容标题'));
    const question = entries.get('ppt/slides/slide2.xml');
    assert.ok(question.includes(spec.slides[1].mainQuestion));
    assert.ok(question.includes('科学问题'));
    for (let i = 1; i <= 6; i++) {
      const xml = entries.get(`ppt/slides/slide${i}.xml`);
      const frames = topicFrames(xml);
      assert.equal(frames.length, [4, 3, 2, 2, 2, 4][i-1], `slide ${i} has one frame per topic`);
      for (const frame of frames) {
        assert.match(frame, /<a:prstGeom prst="rect">/, 'frame is an editable rectangle');
        assert.match(frame, /<a:prstDash val="dash"\/>/, 'the outline uses native dashes');
        assert.match(frame, /<a:ln w="40640"/, 'frame has a 3.2 pt stroke');
      }
      assertCleanVisibleText(xml);
      assert.match(xml, /prst="roundRect"/, `slide ${i} contains editable node shapes`);
      assert.match(xml, /End type="triangle"/, `slide ${i} contains native arrowheads`);
      assert.match(xml, /<a:t>拟议节点1<\/a:t>/, `slide ${i} contains editable node text`);
      assert.ok(!xml.includes('<p:pic>'), `slide ${i} is not flattened to a picture`);
      const notes = entries.get(`ppt/notesSlides/notesSlide${i}.xml`);
      assert.ok(notes.includes(spec.topic));
      assert.ok(notes.includes(spec.slides[i-1].title));
    }
    const research = entries.get('ppt/slides/slide3.xml');
    assert.ok(visibleText(research).includes('拟开展'));
    assert.ok(visibleText(entries.get('ppt/slides/slide6.xml')).includes('拟开展'));
    assert.ok(entries.get('ppt/notesSlides/notesSlide3.xml').includes('Proposed deliverable: 预先定义的分析方案'));
    // Diagram labels are explicitly 12–16 pt rather than rasterized annotations.
    assert.match(research, /sz="(?:1200|1400|1600)"/);
    assert.match(research, /sz="1800"/);
  } finally { await fs.rm(dir, {recursive: true, force: true}); }
});

test('compact demo keeps its five pages, charts and separate images while moving annotations to notes', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'compact-render-'));
  try {
    const baseDir = path.resolve('examples/demo');
    const spec = JSON.parse(await fs.readFile(path.join(baseDir, 'spec.json'), 'utf8'));
    spec.slides[0].cards[0].visual.footnote = '原始数据的解释条件';
    spec.references[0].claims[0].visual.footnote = '原始数据的解释条件';
    const output = await renderPresentation(spec, {baseDir, outputPath: path.join(dir, 'deck.pptx')});
    assert.equal(output.slideCount, 5);
    const entries = zipEntries(await fs.readFile(output.outputPath));
    const background = entries.get('ppt/slides/slide1.xml');
    assert.ok(background.includes(spec.slides[0].title));
    assert.ok(visibleText(background).includes('疾病负担 [1]'));
    assert.ok(visibleText(background).includes('识别局限 [2]'));
    const saved = zipEntries(await fs.readFile('examples/demo/example.pptx'));
    const preview = 'ppt/slides/slide2.xml';
    assert.equal(visibleText(saved.get(preview)), visibleText(entries.get(preview)));
    for (const color of spec.theme.panelColors) {
      assert.ok(entries.get(preview).includes(`<a:srgbClr val="${color}"`));
      assert.ok(saved.get(preview).includes(`<a:srgbClr val="${color}"`));
    }
    assert.ok(!visibleText(entries.get('ppt/slides/slide1.xml')).includes('原始数据的解释条件'));
    assert.ok(entries.get('ppt/notesSlides/notesSlide1.xml').includes('原始数据的解释条件'));
    assert.ok([...entries.keys()].some(name => /^ppt\/charts\/chart\d+\.xml$/.test(name)));
    assert.ok([...entries.keys()].some(name => /^ppt\/media\/.+[^/]$/.test(name)));
    assert.match(entries.get('ppt/slides/slide2.xml'), /<p:pic>/);
    for (let i = 1; i <= 5; i++) assertCleanVisibleText(entries.get(`ppt/slides/slide${i}.xml`));
  } finally { await fs.rm(dir, {recursive: true, force: true}); }
});

test('reviewed literature basis uses one complete frame and retains chart data, source identity and references', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'literature-basis-render-'));
  try {
    const baseDir = path.resolve('examples/demo');
    const demo = JSON.parse(await fs.readFile(path.join(baseDir, 'spec.json'), 'utf8'));
    const spec = proposal();
    spec.references = demo.references;
    spec.slides.splice(2, 0, {id: 'literature-basis', kind: 'preliminary', layout: 'split',
      title: '外部已发表文献依据', displayTitle: '文献依据',
      cards: [{...structuredClone(demo.slides[0].cards[0]), id: 'literature-basis-card'}]});
    const output = await renderPresentation(spec, {baseDir, outputPath: path.join(dir, 'deck.pptx')});
    const entries = zipEntries(await fs.readFile(output.outputPath));
    const basis = entries.get('ppt/slides/slide3.xml');
    assert.equal(topicFrames(basis).length, 1);
    assert.ok(visibleText(basis).includes('文献依据'));
    assert.ok(visibleText(basis).includes(demo.slides[0].cards[0].caption));
    assertCleanVisibleText(basis);
    assert.ok(entries.get('ppt/notesSlides/notesSlide3.xml').includes('rudd2020'));
    assert.ok(visibleText(entries.get('ppt/slides/slide8.xml')).includes(demo.references[0].title));
    const chart = [...entries].find(([name]) => /^ppt\/charts\/chart\d+\.xml$/.test(name))[1];
    for (const value of demo.slides[0].cards[0].visual.series[0].values) assert.ok(chart.includes(`<c:v>${value}</c:v>`));
  } finally { await fs.rm(dir, {recursive: true, force: true}); }
});

function diagramLines(xml) {
  const lines = [...xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)]
    .map(([shape]) => shape).filter(shape => shape.includes('prst="line"'));
  return lines.map(shape => {
    const [, x, y] = shape.match(/<a:off x="(\d+)" y="(\d+)"/);
    const [, w, h] = shape.match(/<a:ext cx="(\d+)" cy="(\d+)"/);
    return {x: +x, y: +y, w: +w, h: +h, flipH: shape.includes('flipH="1"'),
      flipV: shape.includes('flipV="1"'), arrow: shape.includes('End type="triangle"')};
  });
}

test('reciprocal arrows and overlapping feedback paths have distinct editable lines on both axes', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'feedback-'));
  try {
    const spec = proposal();
    for (const [i, direction] of ['horizontal', 'vertical'].entries()) {
      const pair = card('pair', direction, 2), loop = card('loop', direction, 5);
      const edges = (visual, pairs) => pairs.map(([a, b]) => ({from: visual.nodes[a].id, to: visual.nodes[b].id}));
      pair.visual.edges = edges(pair.visual, [[1, 0], [0, 1]]);
      loop.visual.edges = edges(loop.visual, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 0], [2, 0], [0, 4]]);
      spec.slides[2+i].cards = [pair, loop].map(c => ({...c, id: c.id+i}));
    }
    const output = await renderPresentation(spec, {baseDir: dir, outputPath: path.join(dir, 'feedback.pptx')});
    const entries = zipEntries(await fs.readFile(output.outputPath));
    for (const [i, vertical] of [false, true].entries()) {
      const lines = diagramLines(entries.get(`ppt/slides/slide${3+i}.xml`));
      const pair = lines.slice(0, 2);
      assert.equal(lines.filter(l => l.arrow).length, 10, 'one arrowhead for each directed edge');
      assert.ok(pair.every(l => l.arrow && (vertical ? l.h > 0 : l.w > 0)));
      assert.deepEqual(pair.map(l => vertical ? l.flipV : l.flipH).sort(), [false, true]);
      assert.notEqual(vertical ? pair[0].x : pair[0].y, vertical ? pair[1].x : pair[1].y);
      for (const [j, a] of lines.entries()) {
        assert.ok((a.h > 0) !== (a.w > 0), 'each segment is nonempty and orthogonal');
        for (const b of lines.slice(j+1)) {
          if (!a.h && !b.h && a.y === b.y) assert.ok(a.x+a.w <= b.x || b.x+b.w <= a.x, 'horizontal overlap');
          if (!a.w && !b.w && a.x === b.x) assert.ok(a.y+a.h <= b.y || b.y+b.h <= a.y, 'vertical overlap');
        }
      }
    }
  } finally { await fs.rm(dir, {recursive: true, force: true}); }
});

test('screening example keeps both messages editable and the return path in the saved slide', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'screening-'));
  try {
    const spec = JSON.parse(await fs.readFile('examples/feedback/spec.json', 'utf8'));
    const output = await renderPresentation(spec, {outputPath: path.join(dir, 'deck.pptx')});
    const entries = zipEntries(await fs.readFile(output.outputPath));
    assert.equal(output.slideCount, 7);
    const saved = zipEntries(await fs.readFile('examples/feedback/example.pptx'));
    for (let page = 1; page <= output.slideCount; page++) {
      const part = `ppt/slides/slide${page}.xml`;
      assert.equal(visibleText(saved.get(part)), visibleText(entries.get(part)), `sample slide ${page} matches spec`);
    }
    const slide = entries.get('ppt/slides/slide4.xml');
    assert.doesNotMatch(slide, /<p:pic>/);
    const arrows = diagramLines(slide).filter(line => line.arrow);
    assert.equal(arrows.length, 6);
    for (const [i, label] of ['缺项清单', '原文摘录'].entries()) {
      const shape = [...slide.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].find(([s]) => s.includes(`<a:t>${label}</a:t>`));
      assert.ok(shape, `editable message: ${label}`);
      const [, y] = shape[0].match(/<a:off x="\d+" y="(\d+)"/);
      const [, h] = shape[0].match(/<a:ext cx="\d+" cy="(\d+)"/);
      assert.ok(i === 0 ? Number(y)+Number(h) < arrows[0].y : Number(y) > arrows[1].y, 'label clears its arrow');
    }
    assert.match(entries.get('ppt/notesSlides/notesSlide4.xml'), /保留原判/);
  } finally { await fs.rm(dir, {recursive: true, force: true}); }
});

test('panel accents stay local and invalid or absent colors keep the theme defaults', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'panel-colors-'));
  try {
    const spec = proposal();
    spec.theme = {panelColors: ['#215783', 'invalid', '73419D']};
    const output = await renderPresentation(spec, {baseDir: dir, outputPath: path.join(dir, 'palette.pptx')});
    const entries = zipEntries(await fs.readFile(output.outputPath));
    for (const i of [1, 2, 3, 6]) {
      const frames = topicFrames(entries.get(`ppt/slides/slide${i}.xml`));
      for (const [index, frame] of frames.entries()) {
        const color = ['215783', '075238', '73419D', '075238'][index];
        assert.ok(frame.includes(`<a:srgbClr val="${color}"`), `page ${i}, frame ${index}`);
      }
    }
    const refs = entries.get('ppt/slides/slide7.xml');
    assert.doesNotMatch(refs, /215783|73419D/);
    assert.match(refs, /075238/);
  } finally { await fs.rm(dir, {recursive: true, force: true}); }
});
