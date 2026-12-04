import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.mjs';
import { auditDirectory, REQUIRED_PARTS } from '../src/audit.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dirs = [];
function tempDir(prefix = 'cornerclamp-test-') { const d = mkdtempSync(join(tmpdir(), prefix)); dirs.push(d); return d; }
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

test('generator writes all required STLs, manifest, and byte-reproducible dimensions.json', () => {
  const dir = tempDir();
  const dims = generate(dir);
  assert.equal(dims.schema, 'cornerclamp90-dimensions/v2');
  for (const file of [...REQUIRED_PARTS, 'manifest.json', 'dimensions.json']) assert.ok(readFileSync(join(dir, file)).length > 0, file);
  assert.deepEqual(Object.keys(dims.parts).sort(), [...REQUIRED_PARTS].sort());
});

test('generator is byte-for-byte deterministic across two independent runs', () => {
  const a = tempDir(); const b = tempDir();
  generate(a); generate(b);
  for (const file of [...REQUIRED_PARTS, 'manifest.json', 'dimensions.json']) assert.deepEqual(readFileSync(join(b, file)), readFileSync(join(a, file)), file);
});

test('tracked dist artifacts match canonical generator output exactly', () => {
  const dir = tempDir(); generate(dir);
  for (const file of [...REQUIRED_PARTS, 'manifest.json', 'dimensions.json']) assert.deepEqual(readFileSync(join(root, 'dist', file)), readFileSync(join(dir, file)), file);
});

test('strict audit passes generated output with zero failures', () => {
  const dir = tempDir(); generate(dir);
  const report = auditDirectory(dir);
  assert.equal(report.pass, true, JSON.stringify(report.checks.filter((c) => !c.pass), null, 2));
  assert.equal(report.summary.failed, 0);
});
