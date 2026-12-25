import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import JSZip from 'jszip';

const tool = fileURLToPath(new URL('../skills/slides-like-me/scripts/compare_slides.py', import.meta.url));
const o = 'http://schemas.openxmlformats.org/';
const p = o + 'presentationml/2006/main', a = o + 'drawingml/2006/main';
const r = o + 'officeDocument/2006/relationships';
const ns = `xmlns:p="${p}" xmlns:a="${a}" xmlns:r="${r}"`;
const links = body => `<Relationships xmlns="${o}package/2006/relationships">${body}</Relationships>`;
const txt = s => `<p:sp><p:txBody><a:p><a:r><a:rPr sz="1800"/><a:t>${s}</a:t></a:r></a:p></p:txBody></p:sp>`;
const pic = id => `<p:pic><p:blipFill><a:blip r:embed="${id}"/></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="300" cy="200"/></a:xfrm></p:spPr></p:pic>`;

// Only parts read by the inspector are needed. Physical numbering runs backwards.
async function fixture(items) {
  const z = new JSZip();
  z.file('ppt/presentation.xml', `<p:presentation ${ns}><p:sldIdLst>${items.map((_,i) =>
    `<p:sldId id="${256+i}" r:id="id${i}"/>`).join('')}</p:sldIdLst><p:sldSz cx="1200" cy="600"/></p:presentation>`);
  z.file('ppt/_rels/presentation.xml.rels', links(items.map((_,i) =>
    `<Relationship Id="id${i}" Type="${r}/slide" Target="/ppt/slides/slide${items.length-i}.xml"/>`).join('')));
  items.forEach(({body, hidden, media, extraImage, note},i) => {
    const n = items.length-i;
    z.file(`ppt/slides/slide${n}.xml`, `<p:sld ${ns} show="${hidden ? 0 : 1}"><p:cSld><p:spTree>${body}</p:spTree></p:cSld></p:sld>`);
    const rel = `<Relationship Id="ext" Type="${r}/image" TargetMode="External" Target="https://example.invalid/never"/>`;
    z.file(`ppt/slides/_rels/slide${n}.xml.rels`, links(rel +
      (extraImage ? `<Relationship Id="extra" Type="${r}/image" Target="../media/extra${n}.png"/>` : '') +
      (media ? `<Relationship Id="im" Type="${r}/image" Target="../media/item${n}.png"/>` : '') +
      (note ? `<Relationship Id="nt" Type="${r}/notesSlide" Target="../notesSlides/notesSlide${n}.xml"/>` : '')));
    if (media) z.file(`ppt/media/item${n}.png`, media);
    if (extraImage) z.file(`ppt/media/extra${n}.png`, extraImage);
    if (note) z.file(`ppt/notesSlides/notesSlide${n}.xml`, `<p:notes ${ns}>${txt(note)}</p:notes>`);
  });
  return z.generateAsync({type: 'nodebuffer'});
}

async function setup(t, a, b) {
  const dir = await mkdtemp(join(tmpdir(), 'slide samples '));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const files = ['旧稿 A.pptx', '选用稿 B.pptx'];
  const decks = await Promise.all([fixture(a),fixture(b)]);
  for (const [i,f] of files.entries()) await writeFile(join(dir,f), decks[i]);
  const run = (...args) => spawnSync(process.env.PYTHON || 'python3', [tool, ...args], {cwd:dir,encoding:'utf8'});
  const compare = (...args) => {
    const result = run(...files,...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  return {dir,run,compare,files,decks};
}

const A = {body:txt('雨量记录缺失，需要复核')};
const B = {body:txt('展示地图上的三个村落')};
const C = {body:txt('读者来信与答复')};

test('use presentation order, separate reordering from index shifts, and keep inputs intact', async t => {
  const {compare,dir,files,decks} = await setup(t,[A,B,C],[B,A]);
  const x = compare();
  assert.deepEqual(x.pairs.map(p => [p.before,p.after,p.relative_order_changed]),[[1,2,true],[2,1,true]]);
  assert.deepEqual(x.unmatched_before,[3]);
  for (const [i,f] of files.entries()) assert.deepEqual(await readFile(join(dir,f)),decks[i]);
  const shifted = (await setup(t,[A,B],[C,A,B])).compare();
  assert.deepEqual(shifted.unmatched_after,[1]);
  assert.ok(shifted.pairs.every(p=>!p.relative_order_changed));
});

test('an ambiguous repeated slide needs a manual pair, never an automatic deletion', async t => {
  const {compare,run,files} = await setup(t,[A,A],[A]);
  assert.equal(compare().pairs.length,0);
  assert.equal(compare('--pair','2:1').pairs[0].via,'manual');
  for (const args of [['2:2'],['-1:1'],['1:1','2:1'],['x:y'],['1:1:3']]) {
    assert.notEqual(run(...files,...args.flatMap(v=>['--pair',v])).status,0);
  }
});

test('default output omits private text, notes, paths and media even when repeated', async t => {
  const note = 'private cue '.repeat(8);
  const source = {body:txt('private title')+pic('im'),note,media:'secret screenshot'};
  const {run,files,compare} = await setup(t,[source,{...B,note}],[{...source,hidden:true}]);
  assert.doesNotMatch(JSON.stringify(compare()),/private|secret|旧稿|\.pptx/);
  assert.equal(compare().pairs[0].hidden_changed,true);
  const single = JSON.parse(run(files[0],'--include-text').stdout);
  assert.deepEqual(single.repeated_notes,[[1,2]]);
  assert.match(JSON.stringify(single),/private title/);
  assert.doesNotMatch(JSON.stringify(single),/private cue|secret screenshot/);
});

test('media-only matches follow embedded bytes, not the resource filename or external targets', async t => {
  const image = {body:pic('im'),media:'pixel-a'};
  const link = {body:pic('ext')};
  const x = (await setup(t,[image,link],[link,image])).compare();
  assert.deepEqual(x.pairs.map(row=>[row.before,row.after,row.via]),[[1,2,'media']]);
  assert.equal(x.before[0].chars,0);
  assert.equal(x.before[0].pictures,1);
  assert.deepEqual(x.unmatched_after,[1]);
});

test('nested group geometry is normalized to the slide, not the group canvas', async t => {
  const g = '<p:grpSp><p:grpSpPr><a:xfrm><a:off x="600" y="60"/><a:ext cx="600" cy="300"/>' +
    '<a:chOff x="0" y="0"/><a:chExt cx="600" cy="400"/></a:xfrm></p:grpSpPr>'+pic('im')+'</p:grpSp>';
  const x = (await setup(t,[{body:g}],[A])).compare('--include-text');
  assert.deepEqual(x.before[0].objects[0].box,[.5,.1,.25,.25]);
  assert.equal(x.before[0].largest_picture_fraction,.0625);
});

test('a shared background is insufficient evidence for two unrelated topics', async t => {
  const page = s => ({body:txt(s)+pic('im'),media:'shared template'});
  const x = (await setup(t,[page('回顾本月新增订单与上次交付的数据')],[page('城市绿化范围和各区域树种特征分析')])).compare();
  assert.equal(x.pairs.length,0);
});

test('report creation refuses existing files and invalid inputs', async t => {
  const {dir,run,files} = await setup(t,[A],[A]);
  const out = 'local summary.json';
  assert.equal(run(...files,'--out',out).status,0);
  assert.equal(JSON.parse(await readFile(join(dir,out))).pairs.length,1);
  await writeFile(join(dir,out),'keep');
  assert.notEqual(run(...files,'--out',out).status,0);
  assert.equal(await readFile(join(dir,out),'utf8'),'keep');
  assert.notEqual(run(out).status,0);
  assert.notEqual(run(files[0],'--pair','1:1').status,0);
});

test('text box reordering stays distinct from a change in wording', async t => {
  const forward = {body:A.body+B.body};
  const reverse = {body:B.body+A.body};
  const x = (await setup(t,[forward],[reverse])).compare();
  assert.equal(x.pairs.length,1);
  assert.equal(x.pairs[0].text_changed,true);
  assert.equal(x.pairs[0].same_text_objects,true);
  assert.equal(x.pairs[0].chars_delta,0);
});

const mc = o + 'markup-compatibility/2006';
const alternatives = (choices, fallback) =>
  `<mc:AlternateContent xmlns:mc="${mc}">${choices}<mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`;

test('choose the first supported namespace branch, without reading the fallback twice', async t => {
  const body = alternatives(
    `<mc:Choice xmlns:newer="urn:unsupported" Requires="a newer">${B.body}</mc:Choice>` +
    `<mc:Choice xmlns:alias="${p}" Requires="alias a">${A.body}${pic('im')}</mc:Choice>` +
    `<mc:Choice Requires="p">${C.body}</mc:Choice>`, txt('unused fallback'));
  const after = {body:A.body+pic('im'),media:'photo'};
  const result = (await setup(t,[{body,media:'photo'}],[after])).compare('--include-text');
  assert.equal(result.before[0].text_objects,1);
  assert.equal(result.before[0].pictures,1);
  assert.equal(result.pairs[0].text_changed,false);
  assert.equal(result.pairs[0].media_changed,false);
  assert.doesNotMatch(JSON.stringify(result),/unused fallback/);
});

test('unsupported choices fall back once, even inside groups and nested markup', async t => {
  const nested = alternatives(`<mc:Choice Requires="p">${A.body}</mc:Choice>`, C.body);
  const body = '<p:grpSp>'+alternatives(
    `<mc:Choice xmlns:p="urn:future" Requires="p">${B.body}</mc:Choice>`,nested)+'</p:grpSp>';
  const result = (await setup(t,[{body}],[A])).compare();
  assert.equal(result.before[0].text_objects,1);
  assert.equal(result.pairs[0].text_changed,false);
});

const table = rows => '<p:graphicFrame><a:graphic><a:graphicData><a:tbl>' +
  rows.map(cells=>'<a:tr>'+cells.map(value=>
    `<a:tc><a:txBody><a:p><a:r><a:t>${value}</a:t></a:r></a:p></a:txBody></a:tc>`).join('')+
    '</a:tr>').join('')+'</a:tbl></a:graphicData></a:graphic></p:graphicFrame>';

test('changed table cells remain detectable when concatenated digits and character counts agree', async t => {
  const {compare} = await setup(t,[{body:table([['1','23']])}],[{body:table([['12','3']])}]);
  const [pair] = compare('--pair','1:1').pairs;
  assert.equal(pair.text_changed,true);
  assert.equal(pair.same_text_objects,false);
  assert.equal(pair.chars_delta,0);
});

test('table comparison keeps empty cells and row breaks but normalizes whitespace inside a cell', async t => {
  const pages = rows => rows.map(cells=>({body:table(cells)}));
  const before = pages([[['1','','2']], [['1','2']], [['1','2 3']]]);
  const after = pages([[['1','2','']], [['1'],['2']], [[' 1 ','23']]]);
  const output = (await setup(t,before,after)).compare('--pair','1:1','--pair','2:2','--pair','3:3');
  assert.deepEqual(output.pairs.map(p=>p.text_changed),[true,true,false]);
});

test('swapping existing pictures at fixed positions changes their assignment, not the layout', async t => {
  const page = (left,right) => ({body:pic(left)+pic(right).replace('x="0"','x="600"'),
    media:'first-pixel-data', extraImage:'second-pixel-data'});
  const {compare} = await setup(t,[page('im','extra')],[page('extra','im')]);
  const report = compare();
  assert.equal(report.pairs[0].layout_changed,false);
  assert.equal(report.pairs[0].media_changed,true);
  assert.equal(report.pairs[0].media_set_changed,false);
  assert.doesNotMatch(JSON.stringify(report),/pixel-data/);
});
