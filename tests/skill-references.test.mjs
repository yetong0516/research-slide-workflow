import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

test('the standalone skill links to all its guides without relying on files outside the installation', async () => {
  const root = fileURLToPath(new URL('../skills/research-slide-workflow/', import.meta.url));
  const visited = new Set();
  async function visit(file) {
    if (visited.has(file)) return;
    visited.add(file);
    const markdown = await fs.readFile(file, 'utf8');
    for (const [, href] of markdown.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:https?:|#)/.test(href)) continue;
      const target = path.resolve(path.dirname(file), decodeURIComponent(href.split('#')[0]));
      assert.ok(target.startsWith(root), `Link outside standalone skill: ${href}`);
      assert.ok((await fs.stat(target)).isFile(), href);
      if (target.endsWith('.md')) await visit(target);
    }
  }
  await visit(path.join(root, 'SKILL.md'));
  for (const file of await fs.readdir(path.join(root, 'references'))) {
    if (file.endsWith('.md')) assert.ok(visited.has(path.join(root, 'references', file)), `Unlinked guide: ${file}`);
  }
});
