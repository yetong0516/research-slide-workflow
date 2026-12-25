#!/usr/bin/env python3
"""Profile a local PPTX or compare two editions without rewriting either file."""
import argparse
from collections import Counter
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import posixpath
import re
import sys
import unicodedata
from urllib.parse import unquote
from xml.etree import ElementTree as ET
from zipfile import ZipFile, BadZipFile

P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
MC = '{http://schemas.openxmlformats.org/markup-compatibility/2006}'
SUPPORTED = {ns[1:-1] for ns in (A, P, R)}


def resolve_alternatives(raw):
    """Splice one branch into its parent before scanning slides, objects or notes."""
    # Requires lists prefixes whose meaning may be local to the Choice itself.
    scopes = [{}]
    elements = []
    pending = {}
    supported = set()
    parser = ET.iterparse(BytesIO(raw), events=('start-ns', 'start', 'end'))
    for event, node in parser:
        if event == 'start-ns':
            prefix, uri = node
            pending[prefix] = uri
        elif event == 'start':
            scopes.append({**scopes[-1], **pending} if pending else scopes[-1])
            pending.clear()
            elements.append(node)
            if node.tag == MC+'Choice':
                required = node.get('Requires', '').split()
                if required and all(scopes[-1].get(key) in SUPPORTED for key in required):
                    supported.add(node)
        else:
            elements.pop()
            scopes.pop()
            if node.tag == MC+'AlternateContent' and elements:
                branch = next((c for c in node if c in supported), node.find(MC+'Fallback'))
                parent = elements[-1]
                index = list(parent).index(node)
                parent[index:index+1] = list(branch) if branch is not None else []
    return parser.root


def xml(z, part):
    if z.getinfo(part).file_size > 32 * 1024**2:
        raise ValueError('XML part larger than 32 MiB')
    raw = z.read(part)
    if b'AlternateContent' in raw or b'\x00' in raw:
        return resolve_alternatives(raw)
    return ET.fromstring(raw)


def rels(z, part):
    folder, name = posixpath.split(part)
    path = posixpath.join(folder, '_rels', name + '.rels')
    if path not in z.NameToInfo:
        return {}
    result = {}
    for item in xml(z, path):
        if item.get('TargetMode') == 'External':
            continue
        target = posixpath.normpath(posixpath.join(folder, unquote(item.get('Target', '')))).lstrip('/')
        if target.startswith('ppt/'):
            result[item.get('Id')] = target
    return result


def plain(node):
    return ''.join(t.text or '' for t in node.iter(A+'t')).strip()


def compact(text):
    return ''.join(unicodedata.normalize('NFKC', text).split())


def bounds(shape, transform):
    """Axis-aligned layout estimate. Unspecified inherited positions stay unknown."""
    xf = shape.find(P+'spPr/'+A+'xfrm')
    if xf is None:
        xf = shape.find(P+'xfrm')
    if xf is None:
        xf = shape.find(P+'grpSpPr/'+A+'xfrm')
    if xf is None:
        return None, transform
    off, ext = xf.find(A+'off'), xf.find(A+'ext')
    if off is None or ext is None:
        return None, transform
    dx, dy, sx, sy = transform
    x = dx + sx * int(off.get('x'))
    y = dy + sy * int(off.get('y'))
    w, h = sx * int(ext.get('cx')), sy * int(ext.get('cy'))
    co, ce = xf.find(A+'chOff'), xf.find(A+'chExt')
    if co is not None and ce is not None and int(ce.get('cx')) and int(ce.get('cy')):
        u, v = w / int(ce.get('cx')), h / int(ce.get('cy'))
        transform = (x - u * int(co.get('x')), y - v * int(co.get('y')), u, v)
    return [round(n, 4) for n in (x, y, w, h)], transform


def read_deck(path):
    slides = []
    cache = {}
    with ZipFile(path) as z:
        root = xml(z, 'ppt/presentation.xml')
        refs = rels(z, 'ppt/presentation.xml')
        size = root.find(P+'sldSz')
        width, height = int(size.get('cx')), int(size.get('cy'))
        for index, item in enumerate(root.findall(P+'sldIdLst/'+P+'sldId'), 1):
            file = refs[item.get(R+'id')]
            slide = xml(z, file)
            links = rels(z, file)
            parts = []
            fonts = Counter()
            pts = Counter()

            def visit(group, transform):
                for sh in group:
                    box, child = bounds(sh, transform)
                    if sh.tag == P+'grpSp':
                        visit(sh, child)
                        continue
                    if sh.tag not in (P+'sp', P+'pic', P+'graphicFrame', P+'cxnSp'):
                        continue
                    ph = sh.find('.//'+P+'ph')
                    if ph is not None and ph.get('type') in ('dt', 'sldNum', 'ftr', 'hdr'):
                        continue
                    kind = sh.tag.split('}')[-1]
                    table = sh.find('.//'+A+'tbl')
                    cells = None
                    if table is not None:
                        kind = 'table'
                        # Retain empty cells, column breaks and row boundaries.
                        cells = tuple(tuple(compact(plain(cell)) for cell in row.findall(A+'tc'))
                                      for row in table.findall(A+'tr'))
                    elif sh.find('.//{*}chart') is not None:
                        kind = 'chart'
                    blip = sh.find('.//'+A+'blip')
                    media = None
                    if blip is not None:
                        src = links.get(blip.get(R+'embed'))
                        if src and src in z.NameToInfo:
                            if src not in cache:
                                if z.getinfo(src).file_size > 256 * 1024**2:
                                    raise ValueError('Media part larger than 256 MiB')
                                with z.open(src) as stream:
                                    digest = hashlib.sha256()
                                    for block in iter(lambda: stream.read(1024**2), b''):
                                        digest.update(block)
                                    cache[src] = digest.hexdigest()
                            media = cache[src]
                    content = '\n'.join(filter(None, (plain(p) for p in sh.iter(A+'p'))))
                    for run in sh.iter(A+'r'):
                        fmt = run.find(A+'rPr')
                        if fmt is None:
                            continue
                        weight = len(compact(plain(run)))
                        if fmt.get('sz'):
                            pts[int(fmt.get('sz'))/100] += weight
                        for font in fmt:
                            if font.tag in (A+'ea', A+'latin') and font.get('typeface'):
                                fonts[font.get('typeface')] += weight
                    parts.append(dict(kind=kind, text=content, box=box, media=media, cells=cells))

            tree = slide.find(P+'cSld/'+P+'spTree')
            if tree is not None:
                visit(tree, (0, 0, 1/width, 1/height))
            notes = []
            for n in links.values():
                if n.startswith('ppt/notesSlides/') and n in z.NameToInfo:
                    for sp in xml(z, n).iter(P+'sp'):
                        ph = sp.find('.//'+P+'ph')
                        if ph is None or ph.get('type') == 'body':
                            notes.append(plain(sp))
            slides.append(dict(n=index, hidden=slide.get('show','1') in ('0','false'),
                               parts=parts, notes='\n'.join(notes), fonts=dict(fonts), sizes=dict(pts),
                               aspect=round(width/height, 4)))
    if not slides:
        raise ValueError('No slides in presentation order')
    return slides


def content(slide):
    return '\n'.join(p['text'] for p in slide['parts'] if p['text'])


def tokens(slide):
    # Break at shape boundaries so moving text boxes does not destroy the match.
    result = set()
    for shape in slide['parts']:
        t = compact(shape['text']).casefold()
        if t:
            result.update(t[i:i+3] for i in range(max(len(t)-2, 1)))
    return result


def media(slide):
    return {p['media'] for p in slide['parts'] if p['media']}


def text_objects(slide):
    return [p['cells'] if p['cells'] is not None else compact(p['text'])
            for p in slide['parts'] if p['text'] or p['cells'] is not None]


def image_assignments(slide):
    # The image set matches pages even after a swap. Compare placement separately.
    return [(p['kind'], p['box'], p['media']) for p in slide['parts'] if p['media']]


def features(slides, extract):
    parts = [extract(s) for s in slides]
    counts = Counter(x for row in parts for x in row)
    # Ignore repeating logos, master-like artwork and running section headers.
    return [{x for x in row if counts[x] <= max(1, len(slides) // 3)} for row in parts]


def match(before, after, pins=()):
    """Conservative one-to-one proposals. Near ties and split pages need a reader."""
    left, right = features(before, tokens), features(after, tokens)
    li, ri = features(before, media), features(after, media)
    paired, used = {}, set()
    for i, j in pins:
        if not 1 <= i <= len(before) or not 1 <= j <= len(after) or i in paired or j in used:
            raise ValueError('Manual pairs must be unique and within the decks')
        paired[i] = (j, None, 'manual')
        used.add(j)
    candidates = {}
    for i, x in enumerate(left, 1):
        if i in paired:
            continue
        for j, y in enumerate(right, 1):
            if j in used:
                continue
            shared = len(x & y)
            a, b = li[i-1], ri[j-1]
            same = len(a & b)
            if not same and shared < 4 and (x != y or not shared):
                continue
            text_score = 2 * shared / max(1, len(x) + len(y))
            image_score = 2 * same / max(1, len(a) + len(b))
            # A reused cover background alone cannot establish that two
            # different text-heavy pages correspond.
            if min(len(x), len(y)) >= 12 and text_score < .18:
                continue
            score = text_score + (1 - text_score)*image_score*.78
            if score >= .38:
                kind = 'text+media' if shared and same else 'media' if same else 'text'
                candidates[i, j] = (score, kind)
    # Require both pages to prefer one another. A low score is an invitation to
    # inspect possible splits, not proof that a page was added or discarded.
    by_left, by_right = {}, {}
    for (i, j), (score, _) in candidates.items():
        by_left.setdefault(i, []).append(score)
        by_right.setdefault(j, []).append(score)

    def preferred(scores):
        if len(scores) == 1:
            return scores[0]
        top, runner_up = sorted(scores, reverse=True)[:2]
        return top if top - runner_up >= .05 else None

    best_left = {i: preferred(values) for i, values in by_left.items()}
    best_right = {j: preferred(values) for j, values in by_right.items()}
    for (i, j), (score, kind) in candidates.items():
        if score == best_left.get(i) == best_right.get(j):
            paired[i] = (j, round(score, 3), kind)
    return paired


def metrics(slide, include_text=False):
    objs = slide['parts']
    pictures = [p for p in objs if p['kind'] == 'pic']
    areas = [p['box'][2]*p['box'][3] for p in pictures if p['box']]
    result = dict(page=slide['n'], hidden=slide['hidden'], aspect=slide['aspect'],
                  chars=len(compact(content(slide))), notes_chars=len(compact(slide['notes'])),
                  text_objects=sum(bool(p['text']) for p in objs),
                  pictures=len(pictures), tables=sum(p['kind']=='table' for p in objs),
                  charts=sum(p['kind']=='chart' for p in objs),
                  largest_picture_fraction=round(max(areas), 4) if areas else None,
                  explicit_sizes=slide['sizes'])
    if include_text:
        result['objects'] = [{k:p[k] for k in ('kind', 'text', 'box')} for p in objs
                             if p['text'] or p['kind'] in ('pic', 'chart', 'table')]
        result['explicit_fonts'] = slide['fonts']
    return result


def repeated_notes(slides):
    groups = {}
    for slide in slides:
        text = compact(slide['notes'])
        if len(text) >= 40:
            groups.setdefault(text, []).append(slide['n'])
    return [pages for pages in groups.values() if len(pages) > 1]


def compare(before, after, pins=(), include_text=False):
    matched = match(before, after, pins)
    rows = []
    for i, (j, score, via) in sorted(matched.items()):
        a, b = before[i-1], after[j-1]
        crossed = any((i-x)*(j-y) < 0 for x, (y, _, _) in matched.items())
        ta, tb = text_objects(a), text_objects(b)
        rows.append(dict(before=i, after=j, via=via, similarity=score, relative_order_changed=crossed,
                         text_changed=ta != tb,
                         same_text_objects=Counter(ta) == Counter(tb),
                         hidden_changed=a['hidden'] != b['hidden'],
                         media_changed=image_assignments(a) != image_assignments(b),
                         media_set_changed=media(a) != media(b),
                         notes_changed=compact(a['notes']) != compact(b['notes']),
                         chars_delta=len(compact(content(b))) - len(compact(content(a))),
                         layout_changed=[(p['kind'],p['box']) for p in a['parts']] !=
                                        [(p['kind'],p['box']) for p in b['parts']]))
    targets = {row['after'] for row in rows}
    return dict(before=[metrics(s, include_text) for s in before],
                after=[metrics(s, include_text) for s in after], pairs=rows,
                repeated_notes_before=repeated_notes(before), repeated_notes_after=repeated_notes(after),
                unmatched_before=[s['n'] for s in before if s['n'] not in matched],
                unmatched_after=[s['n'] for s in after if s['n'] not in targets])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('draft', type=Path)
    parser.add_argument('revision', nargs='?', type=Path, help='Omit to inspect one deck only')
    parser.add_argument('--pair', action='append', default=[], metavar='OLD:NEW',
                        help='Pin a visually verified one-to-one pair, e.g. --pair 3:5')
    parser.add_argument('--include-text', action='store_true',
                        help='Include PRIVATE slide text, fonts and object positions, never note bodies')
    parser.add_argument('--out', type=Path, help='New local JSON file (default stdout)')
    args = parser.parse_args()
    try:
        pins = [tuple(int(v) for v in item.split(':')) for item in args.pair]
        if args.pair and not args.revision:
            parser.error('--pair requires two decks')
        if args.out and args.out.suffix.lower() != '.json':
            parser.error('--out must point to a new .json file')
        draft = read_deck(args.draft)
        if args.revision:
            report = compare(draft, read_deck(args.revision), pins, args.include_text)
        else:
            report = dict(slides=[metrics(s, args.include_text) for s in draft],
                          repeated_notes=repeated_notes(draft))
        text = json.dumps(report, ensure_ascii=False, indent=2)
        if args.out:
            # Reports can contain private slide text even in a shared folder.
            fd = os.open(args.out, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            with os.fdopen(fd, 'w', encoding='utf-8') as handle:
                handle.write(text + '\n')
        else:
            print(text)
    except (OSError, BadZipFile, KeyError, ValueError, ET.ParseError, TypeError,
            RuntimeError, ZeroDivisionError) as exc:
        parser.error(f'Check the PPTX inputs, manual pairs and output path ({exc})')


if __name__ == '__main__':
    main()
