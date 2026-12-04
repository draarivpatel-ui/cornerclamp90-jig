import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const source = readFileSync(join(root, 'cad/generate_cornerclamp.py'), 'utf8');

test('canonical generator uses boolean union and subtraction rather than append-only mesh concatenation', () => {
  assert.match(source, /Manifold\.batch_boolean/);
  assert.match(source, /OpType\.Add/);
  assert.match(source, /OpType\.Subtract/);
  assert.doesNotMatch(source, /combineMeshes\(/);
});

test('generator validates one shell, zmin zero, overhangs, unsupported undersides, and first-layer islands', () => {
  for (const pattern of [/shellCount != 1/, /zmin is not zero/, /unsupported over-45-degree overhang area/, /unsupported horizontal underside/, /first layer is not one connected island/]) assert.match(source, pattern);
});

test('generator probes five stock thicknesses at three wedge travel positions', () => {
  assert.match(source, /REQUIRED_STOCK_PROBES = \[10\.0, 12\.0, 18\.0, 24\.0, 30\.0\]/);
  assert.match(source, /WEDGE_X_PROBES = \[58\.0, 63\.0, 68\.0\]/);
  assert.match(source, /padFrameIntersectionVolumeMm3/);
});
